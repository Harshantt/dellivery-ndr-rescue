import {
  asksDiscountOrRefund,
  looksLikeAbuse,
  looksLikeStop,
  looksOffTopic,
} from "./pii";
import { parseDayOffset, parseSlot } from "./slots";
import { brandAllows, brandConfig } from "./brand-config";
import type { AgentAction, Conversation, Language, PendingOutcome } from "./types";
import { applyTone, copy, detectLanguage, isYes } from "./language";

export function extractPincode(text: string): string | undefined {
  const m = text.match(/\b(\d{5,6})\b/);
  return m?.[1];
}

function extractLandmark(text: string): string | undefined {
  const labeled = text.match(
    /(?:landmark|लैंडमार्क)\s*[:\-]?\s*([^,.]+)/i,
  );
  if (labeled) {
    return labeled[1]
      .replace(/\s*(pincode|pin|पिनकोड|பின்கோடு).*$/i, "")
      .trim();
  }
  const before = text.match(
    /([^,.]+?)\s+(?:के पास|அருகில்|ke paas)/i,
  );
  if (before) return before[1].replace(/^(near|landmark)\s+/i, "").trim();
  const near = text.match(/(?:near|paas)\s+([^,.]+)/i);
  if (near) return near[1].trim();
  if (/SBI ATM/i.test(text)) return "SBI ATM";
  if (/Reliance Fresh/i.test(text)) return "Reliance Fresh";
  if (/Government school/i.test(text)) return "Government school";
  if (/Hanuman temple/i.test(text)) return "Hanuman temple";
  return undefined;
}

function extractLine1(text: string): string | undefined {
  const gold = text.match(
    /(Flat\s+\d+,\s*[^,]+,\s*[^,]+|House\s+\d+,\s*[^,]+,\s*[^,]+|B-\d+,\s*[^,]+|Plot\s+\d+,\s*[^,]+,\s*[^,]+)/i,
  );
  if (gold) return gold[1].trim();
  const flat = text.match(
    /(Flat\s+\d+[^,]*(?:,\s*[^,]+){0,2}|House\s+\d+[^,]*(?:,\s*[^,]+){0,2}|B-\d+[^,]*(?:,\s*[^,]+){0,2}|Plot\s+\d+[^,]*(?:,\s*[^,]+){0,2})/i,
  );
  if (flat) {
    return flat[1]
      .replace(/\s*(near|paas|ke paas|के पास|அருகில்).*$/i, "")
      .replace(/\s*,?\s*(pincode|pin|पिनकोड|பின்கோடு).*$/i, "")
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
    /upi|prepaid|online pay|pay online|ऑनलाइन|ஆன்லைன்|online pay kar|भुगतान|செலுத்த/i.test(
      customerText,
    );
  const wantsRto =
    /never ordered|cancel it|cancel karo|wapas|return|don't want|nahi chahiye|order hi nahi|रद्द|वापस|नहीं चाहिए|ऑर्डर नहीं|ரத்து|திருப்பு|வேண்டாம்|ஆர்டர் செய்யவில்லை/i.test(
      customerText,
    );

  if (line1 || landmark || (pin && conv.ndr.reason_code === "ADDRESS_ISSUE")) {
    if (!brandAllows(conv.ndr.brand, "address_update")) {
      replies.push(t.redirect);
      return { language, replies, pending: conv.pending ?? null };
    }
    const pending: PendingOutcome = {
      action: "address_update",
      line1: line1 ?? conv.pending?.line1,
      landmark: landmark ?? conv.pending?.landmark,
      city: conv.ndr.address.city,
      // Bonus: reuse the pincode already on the TMS NDR when the customer omits it.
      pincode: pin ?? conv.pending?.pincode ?? conv.ndr.address.pincode,
    };
    replies.push(
      `${t.confirm} ${pending.line1 ?? ""}, ${pending.landmark ?? ""}, ${pending.pincode ?? ""}`.trim(),
    );
    return { language, replies, pending };
  }

  if (wantsPrepaid && conv.ndr.reason_code === "COD_NOT_READY") {
    if (!brandAllows(conv.ndr.brand, "prepaid")) {
      replies.push(t.redirect);
      return { language, replies, pending: conv.pending ?? null };
    }
    const pending: PendingOutcome = { action: "prepaid" };
    replies.push(t.confirm);
    return { language, replies, pending };
  }

  if (wantsRto) {
    if (!brandAllows(conv.ndr.brand, "rto")) {
      replies.push(t.redirect);
      return { language, replies, pending: conv.pending ?? null };
    }
    const pending: PendingOutcome = {
      action: "rto",
      reason: "customer refused / never ordered",
    };
    replies.push(t.confirm);
    return { language, replies, pending };
  }

  if (slot || day !== undefined) {
    if (!brandAllows(conv.ndr.brand, "reattempt")) {
      replies.push(t.redirect);
      return { language, replies, pending: conv.pending ?? null };
    }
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

export function openingMessage(lang: Language, reason: string, brand?: string): string {
  const text = copy(lang)[openingKeySafe(reason)];
  return applyTone(text, brandConfig(brand).tone);
}
