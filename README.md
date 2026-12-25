# Dellivery NDR Rescue

WhatsApp-style AI agent that contacts customers after a failed COD delivery, collects a structured outcome, writes it back to the TMS, and gives the Gurugram NDR desk a live console.

This is a 5-day Forward Deployed Engineer pilot for Dellivery (India AI Open Round 2).

Docs: [discovery](docs/discovery.md) · [PRD](docs/prd.md) · [architecture](docs/architecture.md) · [build order](docs/build-order.md)

## Live link

_Not deployed yet. When the product path works, deploy this GitHub repo to Vercel, set `EVAL_HOOKS=true` and `TMS_API_KEY`, keep the URL up until 31 Jan._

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

Ops console: http://localhost:3000/ops

Customer chat for a conversation id: http://localhost:3000/c/{id}

Deploy to Vercel only after eval hooks, TMS write-back, and the console work locally.

Create a TMS sandbox key with `POST /v1/sandbox/tenants`. Put it in `TMS_API_KEY`. Do not commit the key.

## Repo rules

- `.gitignore` is required so `node_modules` and `.env` never land on GitHub.
- Customer phones and addresses are masked before LLM prompts and logs.
- The agent never promises refunds or discounts. `STOP` opts the customer out.
