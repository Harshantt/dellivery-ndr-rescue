import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { conversationCostInr, costPerRescueInr, FINANCE_BAR_INR } from "./cost";
import type { Conversation, Metrics } from "./types";

const MEM = globalThis as unknown as { __ndrStore?: StoreData };

type StoreData = {
  conversations: Record<string, Conversation>;
};

function empty(): StoreData {
  return { conversations: {} };
}

function filePath() {
  // Serverless disks are read-only except /tmp. Ignore a local STORE_PATH on Vercel.
  if (process.env.VERCEL) return join("/tmp", "ndr-store.json");
  if (process.env.STORE_PATH) return process.env.STORE_PATH;
  return join(process.cwd(), "data", "store.json");
}

function redisUrl() {
  return process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
}

function redisToken() {
  return process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
}

const REDIS_KEY = "ndr:store";

export async function hydrateStore() {
  const url = redisUrl();
  const token = redisToken();
  if (!url || !token) return;
  try {
    const res = await fetch(`${url}/get/${REDIS_KEY}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const body = (await res.json()) as { result?: string | null };
    if (body.result) {
      MEM.__ndrStore = JSON.parse(body.result) as StoreData;
    }
  } catch {
    /* keep memory/file */
  }
}

export async function flushStore() {
  persist();
  const url = redisUrl();
  const token = redisToken();
  if (!url || !token) return;
  try {
    await fetch(`${url}/set/${REDIS_KEY}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(JSON.stringify(load())),
    });
  } catch {
    /* best effort */
  }
}

function load(): StoreData {
  if (MEM.__ndrStore) return MEM.__ndrStore;
  try {
    const raw = readFileSync(filePath(), "utf8");
    MEM.__ndrStore = JSON.parse(raw) as StoreData;
  } catch {
    MEM.__ndrStore = empty();
  }
  return MEM.__ndrStore;
}

function persist() {
  const data = load();
  try {
    const p = filePath();
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, JSON.stringify(data));
  } catch {
    // Vercel serverless may not allow writes; memory still works per instance.
  }
}

export function resetStore() {
  MEM.__ndrStore = empty();
}

export const store = {
  get(id: string) {
    return load().conversations[id];
  },
  byAwb(awb: string, apiKey?: string) {
    return Object.values(load().conversations).find(
      (c) => c.awb === awb && (!apiKey || c.tmsApiKey === apiKey),
    );
  },
  put(c: Conversation) {
    load().conversations[c.id] = c;
    persist();
  },
  list(filter?: { status?: string; brand?: string; q?: string }) {
    let rows = Object.values(load().conversations);
    if (filter?.status) rows = rows.filter((c) => c.status === filter.status);
    if (filter?.brand) rows = rows.filter((c) => c.ndr.brand === filter.brand);
    if (filter?.q) {
      const q = filter.q.toLowerCase();
      rows = rows.filter(
        (c) =>
          c.awb.toLowerCase().includes(q) ||
          (c.ndr.customer.name ?? "").toLowerCase().includes(q) ||
          c.ndr.brand.toLowerCase().includes(q),
      );
    }
    return rows.sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  },
  metrics(): Metrics {
    const rows = Object.values(load().conversations);
    const contacted = rows.length;
    const resolved = rows.filter((c) =>
      ["resolved", "closed", "opted_out", "handed_to_ops"].includes(c.status),
    ).length;
    const rescued = rows.filter((c) => c.rescued).length;
    const times = rows
      .filter((c) => c.resolvedAt)
      .map((c) => (Date.parse(c.resolvedAt!) - Date.parse(c.openedAt)) / 60000)
      .sort((a, b) => a - b);
    const median =
      times.length === 0
        ? null
        : times.length % 2
          ? times[(times.length - 1) / 2]
          : (times[times.length / 2 - 1] + times[times.length / 2]) / 2;
    const costInr = rows.reduce(
      (sum, c) => sum + conversationCostInr(c.messages.filter((m) => m.role === "agent").length),
      0,
    );
    return {
      contacted,
      resolved,
      rescued,
      rescuedPct: contacted ? Math.round((rescued / contacted) * 1000) / 10 : 0,
      medianMinutesToResolve: median === null ? null : Math.round(median * 10) / 10,
      costInr,
      costPerRescueInr: costPerRescueInr(costInr, rescued),
      financeBarInr: FINANCE_BAR_INR,
    };
  },
};
