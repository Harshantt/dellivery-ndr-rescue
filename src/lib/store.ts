import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import type { Conversation, Metrics } from "./types";

const MEM = globalThis as unknown as { __ndrStore?: StoreData };

type StoreData = {
  conversations: Record<string, Conversation>;
};

function empty(): StoreData {
  return { conversations: {} };
}

function filePath() {
  return process.env.STORE_PATH || join(process.cwd(), "data", "store.json");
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
    return {
      contacted,
      resolved,
      rescued,
      rescuedPct: contacted ? Math.round((rescued / contacted) * 1000) / 10 : 0,
      medianMinutesToResolve: median === null ? null : Math.round(median * 10) / 10,
    };
  },
};
