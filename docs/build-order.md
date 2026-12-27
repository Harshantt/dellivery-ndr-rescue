# Build order (do not skip ahead)

Work like an FDE: one slice, prove it, then the next. Vercel is last.

| Part | Slice | Done when |
|---|---|---|
| 0 | Discovery + PRD + architecture | `docs/discovery.md`, `docs/prd.md`, `docs/architecture.md` |
| 1 | TMS client | Retry, 30/min, pagination, idempotent writes, pincode check |
| 2 | Ingest | Poll open NDRs + webhook; one conversation per AWB |
| 3 | Agent + eval hooks | Exact eval routes; multilingual; STOP/abuse/no discount |
| 4 | Write-back + timeline | TMS updates after confirm; same Idempotency-Key |
| 5 | Ops console | List, filters, chat, takeover, metrics |
| 6 | Tests | Unit + a few gold fixtures |
| 7 | Deploy | Vercel live link, `EVAL_HOOKS=true` |

Current: **live.** https://dellivery-ndr-rescue-henna-six.vercel.app — eval hooks, TMS write-back, ops console, and bonus path are on the submission Vercel account.
