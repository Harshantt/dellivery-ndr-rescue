import assert from "node:assert/strict";
import { test } from "node:test";
import { copy, detectLanguage, isYes } from "./language";
import { openingMessage } from "./agent";

test("Hindi script is detected and replied in Devanagari", () => {
  assert.equal(detectLanguage("हाँ चाहिए, परसों शाम में आ जाइए।", null), "hi");
  const open = openingMessage("hi", "CUSTOMER_NOT_REACHABLE");
  assert.match(open, /नमस्ते/);
  assert.equal(isYes("हाँ, सही है"), true);
});

test("Tamil script is detected and replied in Tamil", () => {
  assert.equal(detectLanguage("பணம் இல்லை. ஆன்லைனில் செலுத்தலாமா?", "ta"), "ta");
  const open = openingMessage("ta", "COD_NOT_READY");
  assert.match(open, /வணக்கம்/);
  assert.equal(isYes("ஆம், சரி"), true);
});

test("copy packs exist for all four languages", () => {
  for (const lang of ["en", "hi", "hinglish", "ta"] as const) {
    assert.ok(copy(lang).stop.length > 0);
  }
});
