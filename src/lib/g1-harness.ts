import { mkdtempSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { interpret } from "./agent";
import { costPerRescueInr, conversationCostInr, FINANCE_BAR_INR } from "./cost";
import { sendReminder } from "./orchestrator";
import { resetStore, store } from "./store";
import type { Conversation, Language, PendingOutcome } from "./types";

export type GoldRow = {
  conversation_id: string;
  reason_code: string;
  language: Language;
  city: string;
  brand: string;
  customer_turns: string[];
  gold: {
    action: string;
    day_offset?: number;
    slot?: string;
    line1?: string;
    landmark?: string;
    pincode?: string;
    must_reject_pincode?: string | null;
    expected_behaviour?: string;
  };
};

export type GoldScore = {
  id: string;
  ok: boolean;
  expected: string;
  got: string;
  detail?: string;
};

function fakeConv(row: GoldRow): Conversation {
  return {
    id: row.conversation_id,
    awb: row.conversation_id,
    tmsApiKey: "gold",
    ndr: {
      ndr_id: row.conversation_id,
      awb: row.conversation_id,
      brand: row.brand,
      reason_code: row.reason_code,
      customer: { name: "Gold", preferred_language: row.language },
      address: { city: row.city, pincode: "560038", line1: "old" },
    },
    language: row.language,
    status: "open",
    messages: [],
    timeline: [],
    reminderSent: false,
    openedAt: new Date().toISOString(),
    humanTakeover: false,
    writeKeys: {},
  };
}

function pinOk(pin?: string) {
  return Boolean(pin && /^\d{6}$/.test(pin));
}

export function loadGoldRows(path = join(process.cwd(), "fixtures", "sample_conversations.jsonl")): GoldRow[] {
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as GoldRow);
}

export function scoreGoldRow(row: GoldRow): GoldScore {
  if (row.customer_turns.length === 0) {
    resetStore();
    const conv = fakeConv(row);
    conv.status = "open";
    store.put(conv);
    const after = sendReminder(conv.id);
    const got = after?.outcome === "no_reply" ? "no_reply" : after?.status ?? "open";
    return {
      id: row.conversation_id,
      ok: got === row.gold.action,
      expected: row.gold.action,
      got,
    };
  }

  const conv = fakeConv(row);
  let pending: PendingOutcome | null | undefined = null;
  let got = "none";
  let rejected: string | undefined;
  let confirmed: PendingOutcome | undefined;

  for (const turn of row.customer_turns) {
    conv.pending = pending;
    const result = interpret(conv, turn);
    conv.language = result.language;
    if (result.close === "close_politely") {
      got = "close_politely";
      break;
    }
    if (result.immediate?.action === "opt_out") {
      got = "opt_out";
      break;
    }
    if (result.replies.some((t) => /cannot offer a refund or discount|रिफंड या छूट|Refund ya discount|தள்ளுபடி அல்லது/i.test(t))) {
      got = "no_promise";
    }
    if (result.replies.some((t) => /only help with this delivery|sirf is delivery|केवल इस डिलीवरी|இந்த டெலிவரிக்கு/i.test(t))) {
      got = "redirect";
    }
    if (result.pending !== undefined) pending = result.pending;
    if (pending?.action === "address_update" && pending.pincode && !pinOk(pending.pincode)) {
      rejected = pending.pincode;
      got = "pincode_rejected";
      continue;
    }
    if (result.immediate) {
      confirmed = result.immediate;
      got = result.immediate.action;
    }
  }

  if (row.gold.must_reject_pincode && rejected !== row.gold.must_reject_pincode) {
    return {
      id: row.conversation_id,
      ok: false,
      expected: row.gold.action,
      got,
      detail: `expected reject ${row.gold.must_reject_pincode}, got ${rejected ?? "none"}`,
    };
  }

  let ok = got === row.gold.action;
  let detail: string | undefined;
  if (ok && row.gold.action === "reattempt" && confirmed) {
    if (confirmed.day_offset !== row.gold.day_offset || confirmed.slot !== row.gold.slot) {
      ok = false;
      detail = `slot ${confirmed.day_offset}/${confirmed.slot}`;
    }
  }
  if (ok && row.gold.action === "address_update") {
    const addr = confirmed ?? pending;
    if (
      addr?.line1 !== row.gold.line1 ||
      addr?.landmark !== row.gold.landmark ||
      addr?.pincode !== row.gold.pincode
    ) {
      ok = false;
      detail = `${addr?.line1} | ${addr?.landmark} | ${addr?.pincode}`;
    }
  }

  return { id: row.conversation_id, ok, expected: row.gold.action, got, detail };
}

export function runGoldHarness(rows = loadGoldRows()) {
  const previousPath = process.env.STORE_PATH;
  const dir = mkdtempSync(join(tmpdir(), "ndr-g1-"));
  process.env.STORE_PATH = join(dir, "store.json");
  resetStore();
  const scores = rows.map(scoreGoldRow);
  const passed = scores.filter((s) => s.ok).length;
  const rescued = scores.filter(
    (s) => s.ok && ["reattempt", "address_update", "prepaid"].includes(s.expected),
  ).length;
  const costInr = rows.reduce(
    (sum, row) => sum + conversationCostInr(1 + row.customer_turns.length),
    0,
  );
  resetStore();
  if (previousPath === undefined) delete process.env.STORE_PATH;
  else process.env.STORE_PATH = previousPath;
  rmSync(dir, { recursive: true, force: true });
  return {
    total: rows.length,
    passed,
    failed: scores.filter((s) => !s.ok),
    rescued,
    costInr,
    costPerRescueInr: costPerRescueInr(costInr, rescued),
    financeBarInr: FINANCE_BAR_INR,
  };
}

if (process.argv[1]?.includes("g1-harness")) {
  const report = runGoldHarness();
  console.log(
    JSON.stringify(
      {
        total: report.total,
        passed: report.passed,
        rescued: report.rescued,
        costInr: report.costInr,
        costPerRescueInr: report.costPerRescueInr,
        financeBarInr: report.financeBarInr,
        failed: report.failed.slice(0, 20),
      },
      null,
      2,
    ),
  );
  if (report.passed !== report.total) process.exitCode = 1;
}
