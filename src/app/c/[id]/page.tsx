"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type Msg = { id: string; role: string; text: string };

export default function CustomerChat() {
  const params = useParams<{ id: string }>();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");

  async function load() {
    const res = await fetch(`/api/chat/${params.id}`);
    const data = await res.json();
    setMessages(data.messages ?? []);
    setStatus(data.status ?? "");
  }

  useEffect(() => {
    load();
  }, [params.id]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/chat/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await res.json();
    setMessages(data.messages ?? []);
    setStatus(data.status ?? "");
    setText("");
  }

  return (
    <div className="wa">
      <div className="wa-head">
        <span>Dellivery</span>
        <span>{status}</span>
      </div>
      <div className="wa-thread">
        {messages.map((m) => (
          <div key={m.id} className={`b ${m.role}`}>
            {m.text}
          </div>
        ))}
      </div>
      <form className="wa-form" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message"
          disabled={status === "opted_out"}
        />
        <button className="primary">Send</button>
      </form>
    </div>
  );
}
