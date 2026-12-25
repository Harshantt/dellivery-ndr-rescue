import assert from "node:assert/strict";
import { test } from "node:test";
import { TmsClient } from "./tms";

function jsonRes(status: number, body: unknown, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

test("retries 500 then succeeds, sending the same Idempotency-Key", async () => {
  const keys: (string | null)[] = [];
  const statuses: number[] = [];
  const fetchImpl: typeof fetch = async (_url, init) => {
    const key = new Headers(init?.headers).get("Idempotency-Key");
    keys.push(key);
    if (statuses.length === 0) {
      statuses.push(500);
      return jsonRes(500, { error: "flaky" });
    }
    statuses.push(200);
    return jsonRes(200, { ok: true });
  };
  const client = new TmsClient({
    apiKey: "k-retry",
    fetchImpl,
    sleepImpl: async () => {},
  });
  const out = await client.reattempt(
    "DLV1",
    { date: "2026-12-26", slot: "morning" },
    "DLV1:reattempt:2026-12-26|morning",
  );
  assert.equal(out.ok, true);
  assert.ok(statuses.includes(500));
  assert.ok(statuses.includes(200));
  assert.equal(keys[0], keys[1]);
  assert.equal(keys[0], "DLV1:reattempt:2026-12-26|morning");
});

test("honours 429 Retry-After then continues", async () => {
  let n = 0;
  const fetchImpl: typeof fetch = async () => {
    n += 1;
    if (n === 1) return jsonRes(429, { error: "slow" }, { "Retry-After": "0" });
    return jsonRes(200, {
      data: [{ awb: "DLV1" }],
      page: 1,
      next_page: null,
    });
  };
  const client = new TmsClient({
    apiKey: "k-429",
    fetchImpl,
    sleepImpl: async () => {},
  });
  const r = await client.listOpenNdr(1, 50);
  assert.equal(r.ok, true);
  assert.equal(n, 2);
});

test("lost write success is recovered from shipment timeline", async () => {
  const fetchImpl: typeof fetch = async (url, init) => {
    const u = String(url);
    if (u.includes("/reattempt") && init?.method === "POST") {
      return jsonRes(500, { error: "body lost" });
    }
    if (u.includes("/shipments/DLV1")) {
      return jsonRes(200, { timeline: [{ type: "reattempt", date: "2026-12-26" }] });
    }
    return jsonRes(404, {});
  };
  const client = new TmsClient({
    apiKey: "k-lost",
    fetchImpl,
    sleepImpl: async () => {},
  });
  const out = await client.reattempt(
    "DLV1",
    { date: "2026-12-26", slot: "morning" },
    "same-key",
  );
  assert.equal(out.ok, true);
});
