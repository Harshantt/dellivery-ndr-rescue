import assert from "node:assert/strict";
import { test } from "node:test";
import { intentKey, isPincodeServiceable, parseNdr, parseNdrPage } from "./tms";

test("idempotency key is stable for the same intent", () => {
  const a = intentKey("DLV1", "reattempt", "2026-12-26|morning");
  const b = intentKey("DLV1", "reattempt", "2026-12-26|morning");
  const c = intentKey("DLV1", "reattempt", "2026-12-27|morning");
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test("parses paginated NDR list from the sandbox", () => {
  const page = parseNdrPage({
    data: [{ awb: "DLV1", reason_code: "ADDRESS_ISSUE" }],
    page: 1,
    per_page: 50,
    total: 2000,
    next_page: 2,
  });
  assert.equal(page.data.length, 1);
  assert.equal(page.next_page, 2);
  const one = parseNdr({
    data: [{ awb: "DLV1", reason_code: "CUSTOMER_NOT_REACHABLE" }],
    next_page: null,
  }) as { awb: string };
  assert.equal(one.awb, "DLV1");
});

test("pincode serviceability uses valid and serviceable", () => {
  assert.equal(isPincodeServiceable({ pincode: "560038", valid: true, serviceable: true }), true);
  assert.equal(isPincodeServiceable({ pincode: "41102", valid: false, serviceable: false }), false);
});
