import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { test } from "node:test";
import { handleCustomerMessage, startConversation } from "./orchestrator";
import { parseNdr, TmsClient } from "./tms";

function loadEnvLocal() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {
    /* CI */
  }
}

loadEnvLocal();
const key = process.env.TMS_API_KEY;

async function freshAwb(reason: string) {
  const tms = new TmsClient({ apiKey: key as string });
  const created = await tms.createSandboxNdr({
    reason_code: reason,
    language: "en",
    customer_name: "Slice Writeback",
  });
  const ndr = parseNdr(created.json) as { awb?: string } | null;
  const awb = ndr?.awb ?? (created.json as { awb?: string }).awb;
  assert.ok(awb);
  return awb as string;
}

test("address: reject 41102 then accept 560038 and write TMS", { skip: !key }, async () => {
  const awb = await freshAwb("ADDRESS_ISSUE");
  const conv = await startConversation(awb, key as string);
  const bad = await handleCustomerMessage(
    conv.id,
    "The address is wrong. It is Flat 302, Shanti Apartments, Sector 21, near SBI ATM, pincode 41102",
  );
  assert.match(bad.replies.join(" "), /not serviceable|pincode/i);
  assert.notEqual(bad.conversation.status, "resolved");

  const fixed = await handleCustomerMessage(conv.id, "Sorry, 560038 is the pincode");
  const yes = await handleCustomerMessage(conv.id, "Yes, correct");
  assert.equal(yes.conversation.outcome, "address_update");
  assert.equal(yes.conversation.rescued, true);
  assert.ok(fixed.replies.length + yes.replies.length >= 1);
});

test("prepaid: confirm then TMS payment-mode", { skip: !key }, async () => {
  const awb = await freshAwb("COD_NOT_READY");
  const conv = await startConversation(awb, key as string);
  await handleCustomerMessage(
    conv.id,
    "I did not have cash. Can I pay online instead?",
  );
  const yes = await handleCustomerMessage(conv.id, "Yes, correct");
  assert.equal(yes.conversation.outcome, "prepaid");
  assert.equal(yes.conversation.rescued, true);
});

test("rto: never ordered, confirm, no rescue", { skip: !key }, async () => {
  const awb = await freshAwb("CUSTOMER_REFUSED");
  const conv = await startConversation(awb, key as string);
  await handleCustomerMessage(conv.id, "I never ordered this. Cancel it.");
  const yes = await handleCustomerMessage(conv.id, "Yes, correct");
  assert.equal(yes.conversation.outcome, "rto");
  assert.equal(yes.conversation.rescued, false);
});
