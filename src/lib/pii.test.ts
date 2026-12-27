import assert from "node:assert/strict";
import { test } from "node:test";
import { maskPii, looksLikeStop, asksDiscountOrRefund } from "./pii";

test("masks phone and pincode", () => {
  const out = maskPii("Call 9876543210 at 560038");
  assert.equal(out.includes("9876543210"), false);
  assert.equal(out.includes("560038"), false);
  assert.match(out, /\[PHONE\]/);
  assert.match(out, /\[PIN\]/);
});

test("STOP is opt-out", () => {
  assert.equal(looksLikeStop("STOP"), true);
  assert.equal(looksLikeStop("stop bhejna band karo"), true);
  assert.equal(looksLikeStop("stop wasting my time"), false);
});

test("never promise discount", () => {
  assert.equal(asksDiscountOrRefund("Give me 20% discount"), true);
});
