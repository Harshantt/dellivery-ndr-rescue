import { randomUUID } from "crypto";
import { interpret, openingMessage } from "./agent";
import { detectLanguage } from "./language";
import { copy } from "./language";
import { maskPii } from "./pii";
import { dateForOffset } from "./slots";
import { store } from "./store";
import { intentKey, isPincodeServiceable, parseNdr, TmsClient } from "./tms";
import type { ChatMessage, Conversation, PendingOutcome, TmsNdr } from "./types";

function now() {
  return new Date().toISOString();
}

function msg(role: ChatMessage["role"], text: string): ChatMessage {
  return { id: randomUUID(), role, text, at: now() };
}

function pickNdr(payload: unknown): TmsNdr | null {
  return parseNdr(payload) as TmsNdr | null;
}

export async function startConversation(awb: string, tmsApiKey: string) {
  const existing = store.byAwb(awb, tmsApiKey);
  if (existing) {
    return existing;
  }
  const tms = new TmsClient({ apiKey: tmsApiKey });
  const fetched = await tms.getNdrByAwb(awb);
  const ndr = pickNdr(fetched.json);
  if (!ndr) {
    throw new Error(`NDR not found for AWB ${awb}`);
  }
  const language = detectLanguage("", ndr.customer?.preferred_language);
  const id = randomUUID();
  const open = openingMessage(language, String(ndr.reason_code), ndr.brand);
  const conv: Conversation = {
    id,
    awb,
    tmsApiKey,
    ndr,
    language,
    status: "open",
    messages: [msg("agent", open)],
    timeline: [
      { at: now(), type: "ndr.loaded", detail: String(ndr.reason_code) },
      { at: now(), type: "chat.opened", detail: maskPii(open) },
    ],
    reminderSent: false,
    openedAt: now(),
    humanTakeover: false,
    writeKeys: {},
  };
  store.put(conv);
  return conv;
}

export async function handleCustomerMessage(id: string, text: string) {
  const conv = store.get(id);
  if (!conv) throw new Error("conversation not found");
  if (conv.status === "opted_out") {
    return { conversation: conv, replies: [] as string[] };
  }
  if (conv.humanTakeover) {
    conv.messages.push(msg("customer", text));
    store.put(conv);
    return { conversation: conv, replies: [] as string[] };
  }

  conv.messages.push(msg("customer", text));
  conv.lastCustomerAt = now();
  conv.timeline.push({ at: now(), type: "customer.message", detail: maskPii(text) });

  const result = interpret(conv, text);
  conv.language = result.language;

  const replies: string[] = [...result.replies];

  if (result.pending !== undefined) conv.pending = result.pending;

  if (
    result.pending?.action === "address_update" &&
    result.pending.pincode &&
    !result.immediate
  ) {
    const tms = new TmsClient({ apiKey: conv.tmsApiKey });
    const svc = await tms.checkPincode(result.pending.pincode);
    if (!isPincodeServiceable(svc.json)) {
      replies.length = 0;
      replies.push(copy(conv.language).pincode_bad);
      conv.timeline.push({
        at: now(),
        type: "pincode.rejected",
        detail: result.pending.pincode,
      });
    }
  }

  if (result.close === "close_politely") {
    conv.status = "closed";
    conv.outcome = "close_politely";
    conv.resolvedAt = now();
    conv.rescued = false;
  }

  if (result.immediate) {
    const extra = await applyOutcome(conv, result.immediate);
    replies.push(...extra);
  }

  for (const r of replies) {
    conv.messages.push(msg("agent", r));
    conv.timeline.push({ at: now(), type: "agent.message", detail: maskPii(r) });
  }
  store.put(conv);
  return { conversation: conv, replies };
}

async function applyOutcome(conv: Conversation, outcome: PendingOutcome) {
  const t = copy(conv.language);
  const tms = new TmsClient({ apiKey: conv.tmsApiKey });
  const replies: string[] = [];

  if (outcome.action === "opt_out") {
    const key = conv.writeKeys.optout ?? intentKey(conv.awb, "opt-out", "stop");
    conv.writeKeys.optout = key;
    await tms.optOut(conv.awb, key);
    conv.status = "opted_out";
    conv.outcome = "opt_out";
    conv.resolvedAt = now();
    conv.rescued = false;
    conv.timeline.push({ at: now(), type: "tms.opt-out", detail: "STOP", tms: true });
    return replies;
  }

  if (outcome.action === "address_update") {
    const pin = outcome.pincode ?? "";
    const svc = await tms.checkPincode(pin);
    const servable = svc.ok && isPincodeServiceable(svc.json);
    if (!servable) {
      replies.push(t.pincode_bad);
      conv.pending = outcome;
      conv.timeline.push({
        at: now(),
        type: "pincode.rejected",
        detail: pin,
      });
      return replies;
    }
    const fp = `${outcome.line1}|${outcome.landmark}|${pin}`;
    const key = conv.writeKeys.address ?? intentKey(conv.awb, "address", fp);
    conv.writeKeys.address = key;
    const w = await tms.updateAddress(
      conv.awb,
      {
        line1: outcome.line1 ?? conv.ndr.address.line1 ?? "",
        landmark: outcome.landmark ?? "",
        city: outcome.city ?? conv.ndr.address.city ?? "",
        pincode: pin,
      },
      key,
    );
    if (!w.ok) {
      replies.push(t.pincode_bad);
      return replies;
    }
    conv.status = "resolved";
    conv.outcome = "address_update";
    conv.rescued = true;
    conv.resolvedAt = now();
    conv.pending = null;
    conv.timeline.push({ at: now(), type: "tms.address", detail: maskPii(fp), tms: true });
    replies.push(t.closed);
    return replies;
  }

  if (outcome.action === "reattempt") {
    const date = dateForOffset(outcome.day_offset ?? 1);
    if (!date) {
      replies.push(copy(conv.language).unreachable);
      return replies;
    }
    const fp = `${date}|${outcome.slot}`;
    const key = conv.writeKeys.reattempt ?? intentKey(conv.awb, "reattempt", fp);
    conv.writeKeys.reattempt = key;
    const w = await tms.reattempt(
      conv.awb,
      { date, slot: outcome.slot ?? "afternoon", note: "customer confirmed via chat" },
      key,
    );
    if (!w.ok) {
      replies.push(copy(conv.language).unreachable);
      return replies;
    }
    conv.status = "resolved";
    conv.outcome = "reattempt";
    conv.rescued = true;
    conv.resolvedAt = now();
    conv.pending = null;
    conv.timeline.push({
      at: now(),
      type: "tms.reattempt",
      detail: fp,
      tms: true,
    });
    replies.push(t.closed);
    return replies;
  }

  if (outcome.action === "prepaid") {
    const key = conv.writeKeys.prepaid ?? intentKey(conv.awb, "prepaid", "prepaid");
    conv.writeKeys.prepaid = key;
    await tms.switchPrepaid(conv.awb, key);
    conv.status = "resolved";
    conv.outcome = "prepaid";
    conv.rescued = true;
    conv.resolvedAt = now();
    conv.pending = null;
    conv.timeline.push({ at: now(), type: "tms.prepaid", detail: "prepaid", tms: true });
    replies.push(t.closed);
    return replies;
  }

  if (outcome.action === "rto") {
    const key = conv.writeKeys.rto ?? intentKey(conv.awb, "rto", "rto");
    conv.writeKeys.rto = key;
    await tms.confirmRto(conv.awb, outcome.reason ?? "customer refused", key);
    conv.status = "resolved";
    conv.outcome = "rto";
    conv.rescued = false;
    conv.resolvedAt = now();
    conv.pending = null;
    conv.timeline.push({ at: now(), type: "tms.rto", detail: "rto", tms: true });
    replies.push(t.closed);
    return replies;
  }

  return replies;
}

export function takeover(id: string) {
  const conv = store.get(id);
  if (!conv) throw new Error("conversation not found");
  conv.humanTakeover = true;
  conv.status = "human_takeover";
  const text = copy(conv.language).takeover;
  conv.messages.push(msg("ops", text));
  conv.timeline.push({ at: now(), type: "ops.takeover", detail: "human" });
  store.put(conv);
  return conv;
}

export function opsReply(id: string, text: string) {
  const conv = store.get(id);
  if (!conv) throw new Error("conversation not found");
  conv.humanTakeover = true;
  conv.status = "human_takeover";
  conv.messages.push(msg("ops", text));
  store.put(conv);
  return conv;
}

export function sendReminder(id: string) {
  const conv = store.get(id);
  if (!conv || conv.reminderSent || conv.status !== "open") return conv;
  if (conv.lastCustomerAt) return conv;
  const text = copy(conv.language).reminder;
  conv.messages.push(msg("agent", text));
  conv.reminderSent = true;
  conv.status = "handed_to_ops";
  conv.outcome = "no_reply";
  conv.resolvedAt = now();
  conv.timeline.push({ at: now(), type: "reminder", detail: "one reminder then ops" });
  store.put(conv);
  return conv;
}
