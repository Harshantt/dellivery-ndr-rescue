import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { test } from "node:test";
import { handleCustomerMessage, startConversation, takeover } from "./orchestrator";
import { resetStore, store } from "./store";
import { sendReminder } from "./orchestrator";
import { parseNdr, TmsClient } from "./tms";
import type { Conversation } from "./types";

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

function fake(partial: Partial<Conversation> & Pick<Conversation, "id" | "awb" | "status">): Conversation {
  return {
    tmsApiKey: "t",
    ndr: {
      ndr_id: partial.id,
      awb: partial.awb,
      brand: partial.ndr?.brand ?? "boAt",
      reason_code: "CUSTOMER_NOT_REACHABLE",
      customer: { name: "Ada", phone: "9000000000" },
      address: { city: "Pune", pincode: "411021", line1: "1" },
    },
    language: "en",
    messages: [],
    timeline: [],
    reminderSent: false,
    openedAt: partial.openedAt ?? "2026-12-25T00:00:00.000Z",
    humanTakeover: false,
    writeKeys: {},
    ...partial,
  };
}

test("ops list filters and metrics", () => {
  resetStore();
  store.put(
    fake({
      id: "1",
      awb: "DLVAAA",
      status: "open",
      ndr: {
        ndr_id: "1",
        awb: "DLVAAA",
        brand: "Plum",
        reason_code: "ADDRESS_ISSUE",
        customer: { name: "Kavya" },
        address: { city: "Delhi", pincode: "110001", line1: "x" },
      },
    }),
  );
  store.put(
    fake({
      id: "2",
      awb: "DLVBBB",
      status: "resolved",
      rescued: true,
      resolvedAt: "2026-12-25T00:30:00.000Z",
      openedAt: "2026-12-25T00:00:00.000Z",
    }),
  );
  assert.equal(store.list({ q: "DLVAAA" }).length, 1);
  assert.equal(store.list({ status: "resolved" })[0].awb, "DLVBBB");
  assert.equal(store.list({ brand: "Plum" }).length, 1);
  const m = store.metrics();
  assert.equal(m.contacted, 2);
  assert.equal(m.resolved, 1);
  assert.equal(m.rescued, 1);
  assert.equal(m.rescuedPct, 50);
  assert.equal(m.medianMinutesToResolve, 30);
  assert.equal(m.costInr, 0);
  assert.equal(m.costPerRescueInr, 0);
  assert.equal(m.financeBarInr, 10);
});

test("one reminder then hand to ops when customer never replies", () => {
  resetStore();
  store.put(fake({ id: "r1", awb: "DLVREM", status: "open" }));
  const after = sendReminder("r1");
  assert.equal(after?.reminderSent, true);
  assert.equal(after?.status, "handed_to_ops");
  assert.equal(after?.outcome, "no_reply");
  const again = sendReminder("r1");
  assert.equal(again?.messages.filter((x) => x.role === "agent").length, 1);
});

test("takeover stops the agent", { skip: !key }, async () => {
  const tms = new TmsClient({ apiKey: key as string });
  const created = await tms.createSandboxNdr({
    reason_code: "CUSTOMER_NOT_REACHABLE",
    language: "en",
    customer_name: "Ops Takeover",
  });
  const ndr = parseNdr(created.json) as { awb?: string } | null;
  const awb = ndr?.awb ?? (created.json as { awb?: string }).awb;
  assert.ok(awb);
  const conv = await startConversation(awb as string, key as string);
  takeover(conv.id);
  const { replies, conversation } = await handleCustomerMessage(
    conv.id,
    "parso subah theek hai",
  );
  assert.equal(conversation.humanTakeover, true);
  assert.equal(conversation.status, "human_takeover");
  assert.deepEqual(replies, []);
  assert.notEqual(conversation.outcome, "reattempt");
  const row = store.list({ q: awb as string })[0];
  assert.ok(row);
  assert.ok(store.get(conv.id)?.timeline.some((e) => e.type === "ops.takeover"));
});
