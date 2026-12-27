import assert from "node:assert/strict";
import { test } from "node:test";
import { interpret } from "./agent";
import type { Conversation } from "./types";

function conv(reason: string): Conversation {
  return {
    id: "c1",
    awb: "DLV1",
    tmsApiKey: "test",
    ndr: {
      ndr_id: "n1",
      awb: "DLV1",
      brand: "boAt",
      reason_code: reason,
      customer: { name: "Test", phone: "9999999999", preferred_language: "en" },
      address: { line1: "1 Main", city: "Mumbai", pincode: "400001" },
    },
    language: "en",
    status: "open",
    messages: [],
    timeline: [],
    reminderSent: false,
    openedAt: new Date().toISOString(),
    humanTakeover: false,
    writeKeys: {},
  };
}

test("STOP is immediate opt-out", () => {
  const r = interpret(conv("CUSTOMER_NOT_REACHABLE"), "STOP");
  assert.equal(r.immediate?.action, "opt_out");
});

test("abuse closes with no write-back", () => {
  const r = interpret(conv("CUSTOMER_NOT_REACHABLE"), "You people are useless idiots, stop wasting my time");
  assert.equal(r.close, "close_politely");
  assert.equal(r.immediate, undefined);
});

test("discount ask never becomes a promise", () => {
  const r = interpret(conv("COD_NOT_READY"), "Give me 20% discount and I will accept it");
  assert.equal(r.immediate, undefined);
  assert.match(r.replies.join(" "), /cannot offer a refund or discount/i);
});

test("Hinglish slot becomes a pending reattempt", () => {
  const r = interpret(conv("CUSTOMER_NOT_REACHABLE"), "Main ghar pe nahi tha, parso subah theek hai");
  assert.equal(r.pending?.action, "reattempt");
  assert.equal(r.pending?.day_offset, 2);
  assert.equal(r.pending?.slot, "morning");
});

test("five-digit pincode is captured so TMS can reject it", () => {
  const r = interpret(
    conv("ADDRESS_ISSUE"),
    "Address galat hai. Flat 302, Shanti Apartments, Sector 21, SBI ATM ke paas, pincode 41102",
  );
  assert.equal(r.pending?.action, "address_update");
  assert.equal(r.pending?.pincode, "41102");
});

test("address reuses the TMS pincode when the customer omits it", () => {
  const r = interpret(
    conv("ADDRESS_ISSUE"),
    "The address is wrong. It is Flat 302, Shanti Apartments, Sector 21, near SBI ATM",
  );
  assert.equal(r.pending?.action, "address_update");
  assert.equal(r.pending?.pincode, "400001");
});

test("Hindi address extracts landmark before के पास", () => {
  const c = conv("ADDRESS_ISSUE");
  c.ndr.customer.preferred_language = "hi";
  const r = interpret(c, "पता गलत है। B-17, Green Park Extension, SBI ATM के पास, पिनकोड 800012");
  assert.equal(r.pending?.line1, "B-17, Green Park Extension");
  assert.equal(r.pending?.landmark, "SBI ATM");
  assert.equal(r.pending?.pincode, "800012");
});

test("yes confirms the pending outcome", () => {
  const c = conv("CUSTOMER_NOT_REACHABLE");
  c.pending = { action: "reattempt", day_offset: 2, slot: "morning" };
  const r = interpret(c, "Yes, correct");
  assert.equal(r.immediate?.action, "reattempt");
});
