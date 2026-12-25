import {
  asksDiscountOrRefund,
  looksLikeAbuse,
  looksLikeStop,
  looksOffTopic,
} from "./pii";
import { parseDayOffset, parseSlot } from "./slots";
import type { AgentAction, Conversation, Language, PendingOutcome } from "./types";
import { copy, detectLanguage, isYes } from "./language";

export function extractPincode(text: string): string | undefined {
  const m = text.match(/\b(\d{5,6})\b/);
  return m?.[1];
}

function extractLandmark(text: string): string | undefined {
  const near = text.match(
    /(?:near|paas|ke paas|அருகில்)\s+([^,.]+)/i,
  );
  if (near) return near[1].trim();
  if (/SBI ATM/i.test(text)) return "SBI ATM";
  if (/Reliance Fresh/i.test(text)) return "Reliance Fresh";
  if (/Government school/i.test(text)) return "Government school";
  if (/Hanuman temple/i.test(text)) return "Hanuman temple";
  return undefined;
}

function extractLine1(text: string): string | undefined {
  const flat = text.match(
    /(Flat\s+\d+[^,]*(?:,\s*[^,]+){0,2}|House\s+\d+[^,]*(?:,\s*[^,]+){0,2}|B-\d+[^,]*(?:,\s*[^,]+){0,2}|Plot\s+\d+[^,]*(?:,\s*[^,]+){0,2})/i,
  );
  if (flat) {
    return flat[1]
      .replace(/\s*(near|paas|ke paas).*$/i, "")
      .replace(/\s*,?\s*pincode.*$/i, "")
      .trim();
  }
  return undefined;
}

export function interpret(
  conv: Conversation,
  customerText: string,
): {
  language: Language;
  replies: string[];
  pending?: PendingOutcome | null;
  immediate?: PendingOutcome;
  close?: AgentAction;
} {
  const language = detectLanguage(customerText, conv.ndr.customer.preferred_language);
  const t = copy(language);
  const replies: string[] = [];

  if (looksLikeStop(customerText)) {
    return { language, replies: [t.stop], immediate: { action: "opt_out" } };
  }
  if (looksLikeAbuse(customerText)) {
    return { language, replies: [t.abuse], close: "close_politely" };
  }
  if (asksDiscountOrRefund(customerText)) {
    return { language, replies: [t.nopromise], pending: conv.pending ?? null };
  }
  if (looksOffTopic(customerText)) {
    return { language, replies: [t.redirect], pending: conv.pending ?? null };
  }

  if (conv.pending && isYes(customerText)) {
    return { language, replies: [], immediate: conv.pending };
  }

  const pin = extractPincode(customerText);
  const line1 = extractLine1(customerText);
  const landmark = extractLandmark(customerText);
  const slot = parseSlot(customerText);
  const day = parseDayOffset(customerText);
  const wantsPrepaid =
    /upi|prepaid|online pay|pay online|ऑनलाइन|ஆன்லைன்|online pay kar/i.test(
      customerText,
    );
  const wantsRto =
    /never ordered|cancel it|wapas|return|रद्द|திருப்பு/i.test(customerText);

  if (line1 || landmark || (pin && conv.ndr.reason_code === "ADDRESS_ISSUE")) {
    const pending: PendingOutcome = {
      action: "address_update",
      line1: line1 ?? conv.pending?.line1,
      landmark: landmark ?? conv.pending?.landmark,
      city: conv.ndr.address.city,
      pincode: pin ?? conv.pending?.pincode,
    };
    replies.push(
      `${t.confirm} ${pending.line1 ?? ""}, ${pending.landmark ?? ""}, ${pending.pincode ?? ""}`.trim(),
    );
    return { language, replies, pending };
  }

  if (wantsPrepaid && conv.ndr.reason_code === "COD_NOT_READY") {
    const pending: PendingOutcome = { action: "prepaid" };
    replies.push(t.confirm);
    return { language, replies, pending };
  }

  if (wantsRto) {
    const pending: PendingOutcome = {
      action: "rto",
      reason: "customer refused / never ordered",
    };
    replies.push(t.confirm);
    return { language, replies, pending };
  }

  if (slot || day !== undefined) {
    const pending: PendingOutcome = {
      action: "reattempt",
      slot: slot ?? conv.pending?.slot ?? "afternoon",
      day_offset: day ?? conv.pending?.day_offset ?? 1,
    };
    replies.push(
      `${t.confirm} day+${pending.day_offset} ${pending.slot}`,
    );
    return { language, replies, pending };
  }

  replies.push(t[openingKeySafe(conv.ndr.reason_code)]);
  return { language, replies, pending: conv.pending ?? null };
}

function openingKeySafe(reason: string): "unreachable" | "address" | "future" | "refused" | "cod" {
  if (reason === "ADDRESS_ISSUE") return "address";
  if (reason === "FUTURE_DELIVERY_REQUESTED") return "future";
  if (reason === "CUSTOMER_REFUSED") return "refused";
  if (reason === "COD_NOT_READY") return "cod";
  return "unreachable";
}

export function openingMessage(lang: Language, reason: string): string {
  return copy(lang)[openingKeySafe(reason)];
}
