/** G2: per-brand tone and allowed actions. */
export type BrandAction = "reattempt" | "address_update" | "prepaid" | "rto";

export type BrandConfig = {
  tone: "plain" | "warm";
  languages: Array<"en" | "hi" | "hinglish" | "ta">;
  allowed: BrandAction[];
};

const DEFAULT: BrandConfig = {
  tone: "warm",
  languages: ["en", "hi", "hinglish", "ta"],
  allowed: ["reattempt", "address_update", "prepaid", "rto"],
};

const BY_BRAND: Record<string, BrandConfig> = {
  boAt: { ...DEFAULT, tone: "plain" },
  Wakefit: DEFAULT,
  Plum: DEFAULT,
  Bewakoof: DEFAULT,
  Mamaearth: DEFAULT,
  Snitch: DEFAULT,
};

export function brandConfig(brand?: string): BrandConfig {
  if (!brand) return DEFAULT;
  return BY_BRAND[brand] ?? DEFAULT;
}

export function brandAllows(brand: string | undefined, action: BrandAction): boolean {
  return brandConfig(brand).allowed.includes(action);
}
