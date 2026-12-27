# Dellivery NDR Rescue

WhatsApp-style AI agent that contacts customers after a failed COD delivery, collects a structured outcome, writes it back to the TMS, and gives the Gurugram NDR desk a live console.

This is a 5-day Forward Deployed Engineer pilot for Dellivery (India AI Open Round 2).

Docs: [discovery](docs/discovery.md) · [PRD](docs/prd.md) · [architecture](docs/architecture.md) · [build order](docs/build-order.md)

## Live link

https://dellivery-ndr-rescue-henna-six.vercel.app

Ops console: https://dellivery-ndr-rescue-henna-six.vercel.app/ops

Keep this URL up until 31 Jan. Production has `EVAL_HOOKS=true` and the TMS sandbox key.

## Bonus

- G1: `npm run eval:gold` replays the 300 gold chats and reports ₹ per rescue (finance bar ₹10).
- G2: per-brand tone and allowed actions in `src/lib/brand-config.ts`.
- Address write reuses the TMS pincode when the customer does not send a new one.
- Hindi and Tamil script replies.
- Customer chat can speak agent lines and accept a voice reply in the browser.

## What this product does

1. Pulls open NDR events from the TMS (poll + webhook).
2. Opens a chat in English, Hindi, Hinglish, or Tamil.
3. Collects one of: new slot, corrected address, prepaid switch, or RTO.
4. Writes the outcome to the TMS once, with an `Idempotency-Key`.
5. Lets ops filter, read the transcript, and take over.

## Eval hooks

Enabled with `EVAL_HOOKS=true`.

- `POST /api/eval/conversations` with `{ "awb", "tms_api_key" }`
- `POST /api/eval/conversations/{id}/messages` with `{ "text" }`

## Local setup

```bash
copy .env.example .env.local
npm install
npm test
npm run dev
```

Local ops console: http://localhost:3000/ops

Customer chat for a conversation id: http://localhost:3000/c/{id}

On the live ops console, click **Load open NDRs** to pull the TMS queue.

Create a TMS sandbox key with `POST /v1/sandbox/tenants`. Put it in `TMS_API_KEY`. Do not commit the key.

## Repo rules

- `.gitignore` is required so `node_modules` and `.env` never land on GitHub.
- Customer phones and addresses are masked before LLM prompts and logs.
- The agent never promises refunds or discounts. `STOP` opts the customer out.
