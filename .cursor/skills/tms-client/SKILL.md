---
name: tms-client
description: Dellivery TMS sandbox client rules. Use when changing TMS integration, retries, pagination, pincode, or idempotent write-backs.
---

# TMS client

Sandbox: `https://d2fx6o52qv8n2b.cloudfront.net`

- Auth: `Authorization: Bearer`
- 30 requests per minute. Honour `429` + `Retry-After`. Retry `5xx`.
- List: `GET /v1/ndr?status=open&page=1&per_page=50` → `{ data, page, next_page, total }`. Stop when `next_page` is null.
- One NDR: `GET /v1/ndr?awb=` → same envelope, `data[0]`.
- Pincode: `GET /v1/pincodes/{pincode}` → `{ valid, serviceable }`. Write address only if both true.
- Writes: `Idempotency-Key`. 409 means the write already applied. Lost 200: retry the same key, then GET shipment timeline.

Do not generate a new key for a retry of the same intent.
