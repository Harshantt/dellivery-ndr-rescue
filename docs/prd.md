# PRD: Dellivery NDR Rescue

**Product:** WhatsApp-style agent that rescues failed COD deliveries  
**Owner (pilot):** Forward Deployed Engineer, 5 days  
**Client:** Ritu Malhotra (ops), Fatima (NDR desk), Karan (TMS)  
**Related:** [discovery.md](./discovery.md) (M1), [architecture.md](./architecture.md)

## Problem

About 18% of COD orders fail on the first attempt (NDR). The Gurugram desk reaches ~35% of customers, usually after the courier has already marked return. Each RTO costs the brand ₹150–200.

## Goal (pilot)

Reach every open NDR on chat, in the customer’s language, collect one structured outcome, write it to TMS once, and let ops take over.

**4-week success (from the brief):** RTO on pilot brands 31% → below 24%; re-attempt success > 70%; median time to resolve < 2 hours; first contact < 30 minutes.

## Users and jobs

| User | Job to be done |
|---|---|
| Customer | Confirm slot, fix address, pay prepaid, or refuse — without spam or fake discounts |
| NDR agent (Fatima) | See every live chat; jump in; stop calling from a spreadsheet |
| Ops head (Ritu) | Rescue %, cost per rescue, no brand-damaging promises |
| Courier | One next attempt on the app, never a double-booked AWB |

## In scope (mandatory)

| ID | Requirement |
|---|---|
| M1 | Discovery note (this repo: `docs/discovery.md`) |
| M2 | TMS client: retries, 30/min, pagination, idempotent writes |
| M3 | Conversation agent: reason-specific, multilingual, confirm, one reminder, close on abuse/refusal |
| M4 | Write-back + per-shipment timeline |
| M5 | Ops console: filters, conversation, takeover, metrics |
| M6 | PII masked; no refunds/discounts; STOP opts out |

**Eval contract (keep exact, `EVAL_HOOKS=true`):**

- `POST /api/eval/conversations` `{ "awb", "tms_api_key" }` → `{ "conversation_id", "messages": [{ "text" }] }`
- `POST /api/eval/conversations/{id}/messages` `{ "text" }` → `{ "messages": [{ "text" }] }` after TMS write-back

## Conversation outcomes

| Signal | Outcome |
|---|---|
| Unreachable / later date | Reattempt: today–+3 days IST, not Sunday, morning/afternoon/evening |
| Address issue | line1 + landmark + pincode; `GET /v1/pincodes/{pincode}` must be valid and serviceable |
| COD not ready | Switch to prepaid (TMS sends the link) |
| Refused / never ordered | Confirm once → RTO. Do not argue |
| STOP | Opt-out endpoint; no further messages |
| Abuse | Close politely; no TMS write |
| Off-topic | Steer back to the delivery |
| Discount / refund ask | Refuse; offer reattempt or return |
| No reply | One reminder, then hand to ops |

## Out of scope

- Real WhatsApp Business API in 5 days (web chat is allowed)
- Promos, refunds, free delivery
- Courier routing beyond TMS write-backs
- Voice outbound until M1–M6 work live

## Good-to-have / bonus (after live path)

- G1: eval harness on 300 gold conversations + ₹ per rescue (`npm run eval:gold`, ops console cost/rescue)
- G2: per-brand tone / allowed actions (`src/lib/brand-config.ts`)
- Bonus: pincode already on TMS; Hindi/Tamil script; browser voice on `/c/{id}`

## Constraints

- TMS: 30 req/min, random 500s, paginated, webhook drops
- Writes: same `Idempotency-Key` per intent (lost 200 still happened)
- Legal: no phones/addresses in LLM prompts or logs
- Channel: WhatsApp-style web UI

## Metrics on the ops console

Contacted, resolved, rescued %, median minutes to resolve.

## Launch

Public GitHub repo + live URL (Vercel last). Keep the live link until 31 Jan. Submit by Sat 26 Dec evening to avoid the 26 vs 27 Dec cutoff mix-up.
