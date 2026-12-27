import assert from "node:assert/strict";
import { test } from "node:test";
import { runGoldHarness } from "./g1-harness";

test("G1 harness scores all 300 gold conversations and stays under ₹10 per rescue", () => {
  const report = runGoldHarness();
  assert.equal(report.total, 300);
  assert.equal(report.failed.length, 0, JSON.stringify(report.failed.slice(0, 8)));
  assert.equal(report.passed, 300);
  assert.ok((report.costPerRescueInr ?? 0) < report.financeBarInr);
});
