import type { Slot } from "./types";

const IST = "Asia/Kolkata";

function ymdInIst(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function weekdayInIst(d: Date): number {
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: IST,
    weekday: "short",
  }).format(d);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
}

export function dateForOffset(dayOffset: number, from = new Date()): string | null {
  if (dayOffset < 0 || dayOffset > 3) return null;
  const start = new Date(from.getTime());
  for (let extra = 0; extra <= 4; extra++) {
    const d = new Date(start.getTime() + (dayOffset + extra) * 86400000);
    if (weekdayInIst(d) === 0) continue;
    const ymd = ymdInIst(d);
    const today = ymdInIst(from);
    if (ymd < today) continue;
    const max = new Date(from.getTime() + 3 * 86400000);
    if (ymd > ymdInIst(max) && extra > 0 && dayOffset === 0) {
      // still allow skipping Sunday inside the 3-day window
    }
    if (ymd > ymdInIst(new Date(from.getTime() + 4 * 86400000))) return null;
    return ymd;
  }
  return null;
}

export function parseSlot(text: string): Slot | undefined {
  const t = text.toLowerCase();
  if (/morning|subah|सुबह|காலை/.test(t) || /सुबह/.test(text)) return "morning";
  if (/evening|shaam|sham|शाम|மாலை/.test(t) || /शाम/.test(text)) return "evening";
  if (/afternoon|dopahar|दोपहर|மதியம்/.test(t) || /दोपहर/.test(text))
    return "afternoon";
  return undefined;
}

export function parseDayOffset(text: string): number | undefined {
  const t = text.toLowerCase();
  if (/day after tomorrow|parso|परसों|நாளை மறுநாள்|parson/.test(t) || /परसों/.test(text))
    return 2;
  if (/tomorrow|kal\b|कल\b|நாளை/.test(t) || /कल/.test(text)) return 1;
  if (/\btoday\b|aaj\b|आज|இன்று/.test(t) || /आज/.test(text)) return 0;
  return undefined;
}

export function validReattemptDate(ymd: string, from = new Date()): boolean {
  const today = ymdInIst(from);
  const max = ymdInIst(new Date(from.getTime() + 3 * 86400000));
  if (ymd < today || ymd > max) return false;
  const [y, m, d] = ymd.split("-").map(Number);
  const utcGuess = new Date(Date.UTC(y, m - 1, d, 6, 30));
  return weekdayInIst(utcGuess) !== 0;
}
