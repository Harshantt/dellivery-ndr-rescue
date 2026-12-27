# How we build this with tests

Every slice: write a failing test for the rule, implement, run `npm test`, then a small live check. GitHub Actions runs `npm test` on every push. Vercel is not a test.

## Layers

| Layer | Command / place | When |
|---|---|---|
| Unit | `npm test` (`src/lib/*.test.ts`) | Every slice, every commit |
| TMS against sandbox | short script or eval start | After TMS client works |
| Eval HTTP | `POST /api/eval/conversations` then `.../messages` | After orchestrator exists |
| Gold chats | a few of the 300 samples | After the agent |
| Full 300 (G1) | `npm run eval:gold` | After live path |
| CI | `.github/workflows/test.yml` | Every push |
| Live smoke | open `/ops`, finish one chat, check TMS | After deploy only |

## Slice → test (do not skip)

1. **TMS**  
   Stable idempotency key. Paginated `{ data, next_page }`. Pincode `{ valid, serviceable }`. Retry on 500. Same key if the success body is lost.

2. **Eval hooks**  
   Start with `{ awb, tms_api_key }`. Reply `{ text }`. Response is `{ messages: [{ text }] }` only after write-back.

3. **Agent**  
   STOP → opt-out, no second message. Abuse → close, no TMS write. Discount → refuse. Address with bad pin → reject. `Yes`/`Haan` → confirm pending outcome.

4. **Write-back**  
   Reattempt/address/prepaid/RTO show on GET shipment. Second POST with a new key must not double-book. Reuse the stored key.

5. **Ops**  
   List updates, takeover stops the agent, metrics: contacted / resolved / rescued %.

6. **Safety**  
   Phone and pincode never appear in logs or LLM prompt strings.

## Local loop

```powershell
copy .env.example .env.local
# put TMS_API_KEY in .env.local, never commit it
npm test
npm run dev
```

Then in another terminal (eval must wait for the agent to finish the TMS write):

```powershell
curl -s -X POST http://localhost:3000/api/eval/conversations -H "Content-Type: application/json" -d "{\"awb\":\"DLV448B100000\",\"tms_api_key\":\"YOUR_KEY\"}"
```

If `npm test` is red, do not add UI. If eval is wrong, do not deploy.
