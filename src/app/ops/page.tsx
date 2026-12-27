"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = {
  id: string;
  awb: string;
  brand: string;
  reason: string;
  status: string;
  language: string;
  rescued: boolean;
  openedAt: string;
  customer?: string;
};

type Metrics = {
  contacted: number;
  resolved: number;
  rescued: number;
  rescuedPct: number;
  medianMinutesToResolve: number | null;
  costInr: number;
  costPerRescueInr: number | null;
  financeBarInr: number;
};

export default function OpsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [pollMsg, setPollMsg] = useState("");

  async function load() {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    const res = await fetch(`/api/ops?${p.toString()}`);
    const data = await res.json();
    setRows(data.conversations ?? []);
    setMetrics(data.metrics ?? null);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [q, status]);

  async function pollNdrs() {
    setPollMsg("Loading open NDRs…");
    const res = await fetch("/api/ingest/poll", { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setPollMsg(data.error ?? "Poll failed");
      return;
    }
    setPollMsg(`Opened ${data.started} chats from ${data.scanned} NDRs`);
    load();
  }

  return (
    <div className="shell">
      <aside className="side">
        <h2>NDR desk</h2>
        <p style={{ color: "var(--muted)" }}>Dellivery last-mile ops</p>
        <p>
          <Link href="/">Home</Link>
        </p>
      </aside>
      <main className="main">
        {metrics && (
          <div className="metrics">
            <div className="stat">
              <b>{metrics.contacted}</b>Contacted
            </div>
            <div className="stat">
              <b>{metrics.resolved}</b>Resolved
            </div>
            <div className="stat">
              <b>{metrics.rescuedPct}%</b>Rescued
            </div>
            <div className="stat">
              <b>{metrics.medianMinutesToResolve ?? "—"}</b>Median minutes
            </div>
            <div className="stat">
              <b>
                {metrics.costPerRescueInr === null
                  ? "—"
                  : `₹${metrics.costPerRescueInr}`}
              </b>
              Cost / rescue (bar ₹{metrics.financeBarInr})
            </div>
          </div>
        )}
        <div className="filters">
          <button className="primary" type="button" onClick={pollNdrs}>
            Load open NDRs
          </button>
          {pollMsg && <span style={{ color: "var(--muted)" }}>{pollMsg}</span>}
          <input placeholder="Search AWB, brand, name" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="open">open</option>
            <option value="resolved">resolved</option>
            <option value="handed_to_ops">handed_to_ops</option>
            <option value="human_takeover">human_takeover</option>
            <option value="opted_out">opted_out</option>
            <option value="closed">closed</option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th>AWB</th>
              <th>Brand</th>
              <th>Reason</th>
              <th>Status</th>
              <th>Lang</th>
              <th>Rescued</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link className="rowlink" href={`/ops/${r.id}`}>
                    {r.awb}
                  </Link>
                </td>
                <td>{r.brand}</td>
                <td>{r.reason}</td>
                <td>{r.status}</td>
                <td>{r.language}</td>
                <td>{r.rescued ? "yes" : "no"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
