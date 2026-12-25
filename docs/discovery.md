# Discovery: Dellivery NDR rescue

**Placement:** 5-day FDE at Dellivery last-mile ops  
**Sources:** client brief, kick-off transcript, 2,000 NDR events, 300 sample conversations, TMS sandbox docs

## Users

| User | Need |
|---|---|
| Customer | Get the parcel on a day they can receive it, in their language, without spam |
| NDR desk (Fatima) | Stop calling from a spreadsheet; see every chat; jump in when the agent stalls |
| Ops head (Ritu) | Lower RTO, prove cost per rescue, avoid brand-damaging promises |
| Courier | One clean next attempt on the app, never a double-booked AWB |
| Brands | Fewer ₹150–200 returns on COD |

Today a 40-person Gurugram desk calls after the courier has already marked the shipment. They reach about 35% of customers. Pilot goal in 4 weeks: RTO on pilot brands from 31% to below 24%; re-attempt success above 70%; median time to resolve under 2 hours. Contact target: every NDR within 30 minutes of the failed attempt.

## Today’s process

1. Courier marks NDR (unreachable, address, later date, COD not ready, refused).
2. Event lands in TMS. Desk works a spreadsheet.
3. If they reach the customer, they try a slot, address, prepaid, or RTO.
4. Outcome is typed into TMS, often after the return has started.

Failure modes from the kick-off: webhook drops events; TMS 500s; a retry without `Idempotency-Key` booked the same AWB twice; desk once offered 10% off and the brand billed Dellivery; legal forbids phones/addresses in third-party AI logs; `STOP` must never be messaged again.

## Scope (this 5-day pilot)

- Poll TMS open NDRs (50 per page) and accept `ndr.created` webhooks.
- WhatsApp-style web chat (Telegram/Twilio optional; not required).
- Reason-specific first message; reply in en / hi / hinglish / ta.
- Outcomes: reattempt (today–+3 days IST, not Sunday, morning/afternoon/evening); address with landmark + pincode serviceability; prepaid switch; RTO on confirmed refusal; one reminder; polite close on abuse; opt-out on STOP.
- Idempotent TMS write-back and per-AWB timeline.
- Ops console: filters, conversation view, human takeover, metrics (contacted, resolved, rescued %, time to resolve).
- Eval routes exactly as specified, gated by env flag.
- PII masking in prompts and logs.

## Non-scope

- Real Meta WhatsApp Business approval in 5 days.
- Refunds, discounts, free delivery, or brand-specific promo codes.
- Changing courier routing or SLA beyond what TMS write-backs allow.
- Voice outbound, unless the live chat path is already scoring.
- Fighting a customer who insists they never ordered (mark RTO).

## Risks

| Risk | Mitigation |
|---|---|
| TMS 500 / lost success response | Retry 5xx; store one intent + one Idempotency-Key; confirm via GET shipment timeline |
| 30 req/min | Client-side token bucket; honour 429 Retry-After |
| Double reattempt | Never generate a new key for the same intent |
| Pincode TMS rejects | `GET /v1/pincodes/{pincode}` before address write |
| LLM leaks PII or promises discount | Mask PII; deterministic safety layer before send; no write on abuse |
| Webhook drop | Poll anyway |
| Eval tests play multilingual + hidden cases | Same orchestrator as UI; wait for write-back before returning |

## Week-1 measures (if this were a real rollout)

Contact rate within 30 min, reply rate, rescue %, RTO %, re-attempt success, median time to resolve, duplicate write count, opt-out rate, ₹ LLM cost per rescued shipment (Ritu’s bar: under ₹10 needs a finance story).
