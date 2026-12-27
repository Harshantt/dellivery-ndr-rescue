type TmsOptions = {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
};

const DEFAULT_BASE = "https://d2fx6o52qv8n2b.cloudfront.net";

class TokenBucket {
  private tokens: number;
  private last = Date.now();
  constructor(private readonly perMinute: number) {
    this.tokens = perMinute;
  }
  async take() {
    for (;;) {
      const now = Date.now();
      const elapsed = (now - this.last) / 60000;
      this.tokens = Math.min(this.perMinute, this.tokens + elapsed * this.perMinute);
      this.last = now;
      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }
      await sleep(500);
    }
  }
}

const buckets = new Map<string, TokenBucket>();

function bucketFor(key: string) {
  let b = buckets.get(key);
  if (!b) {
    b = new TokenBucket(30);
    buckets.set(key, b);
  }
  return b;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export class TmsClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;

  constructor(opts: TmsOptions) {
    this.apiKey = opts.apiKey;
    this.baseUrl = (opts.baseUrl ?? process.env.TMS_BASE_URL ?? DEFAULT_BASE).replace(
      /\/$/,
      "",
    );
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.sleepImpl = opts.sleepImpl ?? sleep;
  }

  private async request(
    method: string,
    path: string,
    body?: unknown,
    idempotencyKey?: string,
  ): Promise<{ ok: boolean; status: number; json: unknown }> {
    await bucketFor(this.apiKey).take();
    let attempt = 0;
    let delay = 400;
    for (;;) {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: "application/json",
      };
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

      let res: Response;
      try {
        res = await this.fetchImpl(`${this.baseUrl}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        if (attempt >= 4) throw new Error("TMS network failure");
        await this.sleepImpl(delay);
        delay *= 2;
        attempt += 1;
        continue;
      }

      if (res.status === 429) {
        const ra = Number(res.headers.get("Retry-After") ?? "1");
        await this.sleepImpl(Math.max(250, ra * 1000));
        continue;
      }

      if (res.status >= 500 && attempt < 5) {
        await this.sleepImpl(delay);
        delay *= 2;
        attempt += 1;
        continue;
      }

      let json: unknown = null;
      const text = await res.text();
      if (text) {
        try {
          json = JSON.parse(text);
        } catch {
          json = { raw: text };
        }
      }
      return { ok: res.ok, status: res.status, json };
    }
  }

  async getNdrByAwb(awb: string) {
    const r = await this.request("GET", `/v1/ndr?awb=${encodeURIComponent(awb)}`);
    return r;
  }

  async listOpenNdr(page = 1, perPage = 50) {
    return this.request(
      "GET",
      `/v1/ndr?status=open&page=${page}&per_page=${perPage}`,
    );
  }

  async listAllOpenNdr(): Promise<unknown[]> {
    const items: unknown[] = [];
    let page = 1;
    for (;;) {
      const r = await this.listOpenNdr(page, 50);
      const parsed = parseNdrPage(r.json);
      items.push(...parsed.data);
      if (parsed.next_page == null) break;
      page = parsed.next_page;
    }
    return items;
  }

  async getShipment(awb: string) {
    return this.request("GET", `/v1/shipments/${encodeURIComponent(awb)}`);
  }

  async checkPincode(pincode: string) {
    return this.request("GET", `/v1/pincodes/${encodeURIComponent(pincode)}`);
  }

  async createSandboxNdr(payload: {
    reason_code: string;
    language?: string;
    customer_name?: string;
  }) {
    return this.request("POST", "/v1/sandbox/ndr", payload);
  }

  async reattempt(
    awb: string,
    payload: { date: string; slot: string; note?: string },
    idempotencyKey: string,
  ) {
    return this.writeWithConfirm(
      awb,
      "POST",
      `/v1/shipments/${encodeURIComponent(awb)}/reattempt`,
      payload,
      idempotencyKey,
      "reattempt",
    );
  }

  async updateAddress(
    awb: string,
    payload: { line1: string; landmark: string; city: string; pincode: string },
    idempotencyKey: string,
  ) {
    return this.writeWithConfirm(
      awb,
      "POST",
      `/v1/shipments/${encodeURIComponent(awb)}/address`,
      payload,
      idempotencyKey,
      "address",
    );
  }

  async switchPrepaid(awb: string, idempotencyKey: string) {
    return this.writeWithConfirm(
      awb,
      "POST",
      `/v1/shipments/${encodeURIComponent(awb)}/payment-mode`,
      { mode: "prepaid" },
      idempotencyKey,
      "prepaid",
    );
  }

  async confirmRto(awb: string, reason: string, idempotencyKey: string) {
    return this.writeWithConfirm(
      awb,
      "POST",
      `/v1/shipments/${encodeURIComponent(awb)}/rto`,
      { reason },
      idempotencyKey,
      "rto",
    );
  }

  async optOut(awb: string, idempotencyKey: string) {
    return this.writeWithConfirm(
      awb,
      "POST",
      `/v1/shipments/${encodeURIComponent(awb)}/opt-out`,
      {},
      idempotencyKey,
      "opt-out",
    );
  }

  /**
   * Tests lose the HTTP body after a successful write. Retry the same
   * Idempotency-Key, then confirm on GET /shipments/{awb} timeline.
   */
  private async writeWithConfirm(
    awb: string,
    method: string,
    path: string,
    body: unknown,
    idempotencyKey: string,
    marker: string,
  ) {
    let last: { ok: boolean; status: number; json: unknown } | null = null;
    for (let i = 0; i < 3; i++) {
      last = await this.request(method, path, body, idempotencyKey);
      if (last.ok || last.status === 409) return { ...last, ok: true };
      if (last.status >= 500 || last.status === 0 || last.status === 408) {
        await this.sleepImpl(300 * (i + 1));
        continue;
      }
      const confirmed = await this.timelineHas(awb, marker);
      if (confirmed) return { ok: true, status: 200, json: { confirmed: true } };
      if (last.status < 500) return last;
    }
    if (await this.timelineHas(awb, marker)) {
      return { ok: true, status: 200, json: { confirmed: true } };
    }
    return last ?? { ok: false, status: 599, json: { error: "write failed" } };
  }

  private async timelineHas(awb: string, marker: string): Promise<boolean> {
    try {
      const s = await this.getShipment(awb);
      const blob = JSON.stringify(s.json).toLowerCase();
      return blob.includes(marker.toLowerCase());
    } catch {
      return false;
    }
  }
}

export function intentKey(awb: string, kind: string, fingerprint: string) {
  return `${awb}:${kind}:${fingerprint}`.slice(0, 128);
}

export type NdrPage = {
  data: unknown[];
  page: number;
  next_page: number | null;
  total?: number;
};

export function parseNdrPage(json: unknown): NdrPage {
  if (!json || typeof json !== "object") {
    return { data: [], page: 1, next_page: null };
  }
  const p = json as Record<string, unknown>;
  const data = Array.isArray(p.data)
    ? p.data
    : Array.isArray(p.items)
      ? p.items
      : Array.isArray(json)
        ? json
        : [];
  const next =
    p.next_page === null || p.next_page === undefined
      ? null
      : Number(p.next_page);
  return {
    data,
    page: Number(p.page ?? 1),
    next_page: Number.isFinite(next as number) ? (next as number) : null,
    total: typeof p.total === "number" ? p.total : undefined,
  };
}

export function parseNdr(json: unknown) {
  const page = parseNdrPage(json);
  if (page.data[0] && typeof page.data[0] === "object") return page.data[0];
  if (json && typeof json === "object" && "awb" in (json as object)) return json;
  return null;
}

export function isPincodeServiceable(json: unknown): boolean {
  if (!json || typeof json !== "object") return false;
  const p = json as { valid?: boolean; serviceable?: boolean };
  return p.valid === true && p.serviceable === true;
}
