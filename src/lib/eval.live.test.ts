import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { test } from "node:test";
import { evalMessageResponse, evalStartResponse } from "./eval-contract";
import { handleCustomerMessage, startConversation } from "./orchestrator";
import { parseNdr, TmsClient } from "./tms";

function loadEnvLocal() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {
    /* CI has no .env.local */
  }
}

loadEnvLocal();
const key = process.env.TMS_API_KEY;

test("eval path: start from TMS then STOP opts out and stays silent", { skip: !key }, async () => {
  const tms = new TmsClient({ apiKey: key as string });
  const created = await tms.createSandboxNdr({
    reason_code: "CUSTOMER_NOT_REACHABLE",
    language: "en",
    customer_name: "Eval Stop",
  });
  const ndr = parseNdr(created.json) as { awb?: string } | null;
  const awb =
    ndr?.awb ??
    (created.json as { awb?: string }).awb;
  assert.ok(awb, "sandbox NDR should include awb");

  const conv = await startConversation(awb as string, key as string);
  const start = evalStartResponse(
    conv.id,
    conv.messages.filter((m) => m.role === "agent").map((m) => m.text),
  );
  assert.ok(start.conversation_id);
  assert.equal(start.messages.length >= 1, true);
  assert.equal("text" in start.messages[0], true);

  const { replies, conversation } = await handleCustomerMessage(conv.id, "STOP");
  const msg = evalMessageResponse(replies);
  assert.equal(conversation.status, "opted_out");
  assert.equal(msg.messages.length >= 1, true);

  const second = await handleCustomerMessage(conv.id, "hello again");
  assert.deepEqual(second.replies, []);
});
