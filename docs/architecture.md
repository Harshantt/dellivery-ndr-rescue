# Architecture: Dellivery NDR Rescue

Data moves left to right. The LLM never calls the TMS. A write-back step does, with one stored intent and one `Idempotency-Key`.

```
TMS NDR  →  Ingest (poll + webhook)
                 →  Orchestrator (one chat per AWB)
                      →  Customer chat (WhatsApp-style web)
                      →  Agent (language + structured outcome)
                           →  Write-back (TMS POST)
                 →  Ops console (same store + timeline)
```

Eval tests skip the UI and call `/api/eval/...` on the **same** orchestrator. They return only after write-back finishes.

## Boxes

| Box | Responsibility | Talks to |
|---|---|---|
| 1. Ingest | Poll `GET /v1/ndr?status=open` (50/page). Accept `ndr.created` webhook. Webhook can drop, so poll anyway. | TMS |
| 2. Orchestrator | One conversation per AWB + API key. Opening script from `reason_code`. One reminder. STOP blocks send. Human takeover pauses the agent. | Store, agent, TMS client |
| 3. Customer channel | `/c/{id}` WhatsApp-style thread. Languages: en, hi, hinglish, ta. | Orchestrator |
| 4. Agent | Detect language. Collect slot / address / prepaid / RTO. Confirm. Safety layer before any model. | Masked prompt only |
| 5. Write-back | `reattempt`, `address`, `payment-mode`, `rto`, `opt-out`. Reuse key. Treat 409 as success. If POST body lost, GET shipment timeline. | TMS |
| 6. Ops console | `/ops` live list, filters, transcript, takeover, metrics, per-AWB timeline, **Load open NDRs**. | Same store |

## TMS (sandbox)

Base: `https://d2fx6o52qv8n2b.cloudfront.net`  
Auth: `Authorization: Bearer`  
Limit: 30/min; honour `429` + `Retry-After`; retry `5xx`.

| Method | Path |
|---|---|
| GET | `/v1/ndr?status=open\|closed&page=&per_page=50` → `{ data, page, next_page, total }` |
| GET | `/v1/ndr?awb=` → same envelope, `data[0]` |
| GET | `/v1/shipments/{awb}` timeline (can 500) |
| GET | `/v1/pincodes/{pincode}` → `{ valid, serviceable }` |
| POST | `/v1/shipments/{awb}/reattempt` `{ date, slot, note }` |
| POST | `/v1/shipments/{awb}/address` `{ line1, landmark, city, pincode }` |
| POST | `/v1/shipments/{awb}/payment-mode` `{ mode: "prepaid" }` |
| POST | `/v1/shipments/{awb}/rto` `{ reason }` |
| POST | `/v1/shipments/{awb}/opt-out` |
| POST | `/v1/webhooks` `{ url }` |

Idempotency: header `Idempotency-Key` = `awb:kind:fingerprint`. Never mint a new key for a retry of the same intent.

## App map (Next.js)

| Path | Role |
|---|---|
| `src/lib/tms.ts` | Client: bucket, backoff, parse page, pincode, writes |
| `src/lib/store.ts` | Conversations + timeline. Local file store; on Vercel `/tmp` plus optional KV/Upstash. |
| `src/lib/agent.ts` | Interpret customer text |
| `src/lib/orchestrator.ts` | Start chat, apply outcome, takeover |
| `src/app/api/eval/...` | Contest test hooks |
| `src/app/api/ingest/poll` | Poll open NDRs |
| `src/app/api/webhooks/tms` | `ndr.created` |
| `src/app/ops` | Desk UI |
| `src/app/c/[id]` | Customer UI, including browser voice |

## Safety

- Mask phones, pins, emails before logs and any LLM prompt.
- Deterministic checks first: STOP, abuse, discount/refund, off-topic.
- Agent proposes JSON; orchestrator writes TMS.

## Deploy (last)

Live: https://dellivery-ndr-rescue-henna-six.vercel.app  
Vercel hosts the Next.js app. Env: `EVAL_HOOKS=true`, `TMS_API_KEY`, `TMS_BASE_URL`. On Vercel the store writes `/tmp/ndr-store.json`. Optional `KV_REST_API_URL` / `KV_REST_API_TOKEN` keep chats across instances.

## Why this shape (walkthrough)

- Web chat over WhatsApp API: tests hit HTTP eval routes, not Meta.
- Poll + webhook: Karan said the webhook drops.
- Structured outcomes over free chat: courier app needs a slot or address, not a paragraph.
- Write-back service: last vendor double-booked a reattempt by retrying without a stable key.
