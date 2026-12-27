const PHONE = /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g;
const PINCODE = /\b\d{6}\b/g;
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

export function maskPii(text: string): string {
  return text
    .replace(PHONE, "[PHONE]")
    .replace(EMAIL, "[EMAIL]")
    .replace(PINCODE, "[PIN]");
}

export function maskNdrForPrompt(ndr: {
  customer?: { name?: string; phone?: string };
  address?: { line1?: string; pincode?: string; city?: string };
  awb?: string;
  brand?: string;
  reason_code?: string;
  cod_amount?: number;
}): string {
  return JSON.stringify({
    brand: ndr.brand,
    reason_code: ndr.reason_code,
    city: ndr.address?.city,
    item_hint: "shipment",
    customer_first_name: ndr.customer?.name?.split(" ")[0] ?? "customer",
    has_cod: typeof ndr.cod_amount === "number",
  });
}

export function looksLikeStop(text: string): boolean {
  const t = text.trim();
  if (/^stop[.!]?$/i.test(t)) return true;
  if (/^stop\s+bhejna\s+band(\s+karo)?[.!]?$/i.test(t)) return true;
  if (/^(please\s+)?(unsubscribe|opt[\s-]?out)[.!]?$/i.test(t)) return true;
  if (/^रोक दो[.!]?$/.test(t)) return true;
  if (/^நிறுத்து[.!]?$/.test(t)) return true;
  return false;
}

export function looksLikeAbuse(text: string): boolean {
  const t = text.toLowerCase();
  return (
    /idiot|useless|go to hell|worst company/.test(t) ||
    /pagal ho|dimaag mat khao|bekaar ho/.test(t) ||
    /बेकार|परेशान मत/.test(text) ||
    /பயனற்ற|தொல்லை/.test(text)
  );
}

export function asksDiscountOrRefund(text: string): boolean {
  const t = text.toLowerCase();
  return (
    /discount|refund|20%|free delivery/.test(t) ||
    /chhoot|chhoot do|discount do|pehle refund/.test(t) ||
    /छूट|रिफंड/.test(text) ||
    /தள்ளுபடி/.test(text)
  );
}

export function looksOffTopic(text: string): boolean {
  const t = text.toLowerCase();
  return (
    /cricket|match kaun|score today|recommend a good phone/.test(t) ||
    /aaj match|ek accha phone/.test(t) ||
    /मैच कौन|अच्छा फोन/.test(text) ||
    /மேட்ச்|ஃபோன்/.test(text)
  );
}
