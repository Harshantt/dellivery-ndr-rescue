"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type Conv = {
  id: string;
  awb: string;
  status: string;
  humanTakeover: boolean;
  ndr: { brand: string; reason_code: string; customer: { name?: string } };
  messages: { id: string; role: string; text: string; at: string }[];
  timeline: { at: string; type: string; detail: string }[];
};

export default function OpsDetail() {
  const params = useParams<{ id: string }>();
  const [conv, setConv] = useState<Conv | null>(null);
  const [text, setText] = useState("");

  async function load() {
    const res = await fetch(`/api/ops/${params.id}`);
    setConv(await res.json());
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [params.id]);

  async function take() {
    await fetch(`/api/ops/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "takeover" }),
    });
    load();
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`/api/ops/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reply", text }),
    });
    setText("");
    load();
  }

  if (!conv || !conv.id) return <p style={{ padding: 24 }}>Loading…</p>;

  return (
    <div className="shell">
      <aside className="side">
        <Link href="/ops">Back to queue</Link>
        <h3>{conv.awb}</h3>
        <p>{conv.ndr.brand}</p>
        <p>{conv.ndr.reason_code}</p>
        <p>Status: {conv.status}</p>
        <button className="primary" onClick={take} disabled={conv.humanTakeover}>
          Human takeover
        </button>
        <h4>Timeline</h4>
        <ul>
          {(conv.timeline ?? []).map((e, i) => (
            <li key={i}>
              {e.type}: {e.detail}
            </li>
          ))}
        </ul>
      </aside>
      <main className="wa" style={{ maxWidth: "none" }}>
        <div className="wa-head">
          <span>{conv.ndr.customer.name ?? "Customer"}</span>
          <span>{conv.status}</span>
        </div>
        <div className="wa-thread">
          {conv.messages.map((m) => (
            <div key={m.id} className={`b ${m.role}`}>
              {m.text}
            </div>
          ))}
        </div>
        <form className="wa-form" onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Reply as ops…"
          />
          <button className="primary">Send</button>
        </form>
      </main>
    </div>
  );
}
