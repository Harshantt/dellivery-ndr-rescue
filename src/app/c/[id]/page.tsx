"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Msg = { id: string; role: string; text: string };

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

function speechLang(language: string) {
  if (language === "ta") return "ta-IN";
  if (language === "hi" || language === "hinglish") return "hi-IN";
  return "en-IN";
}

export default function CustomerChat() {
  const params = useParams<{ id: string }>();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [language, setLanguage] = useState("en");
  const [listening, setListening] = useState(false);
  const spoken = useRef<Set<string>>(new Set());

  async function load() {
    const res = await fetch(`/api/chat/${params.id}`);
    const data = await res.json();
    setMessages(data.messages ?? []);
    setStatus(data.status ?? "");
    if (data.language) setLanguage(data.language);
  }

  useEffect(() => {
    load();
  }, [params.id]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const last = [...messages].reverse().find((m) => m.role === "agent");
    if (!last || spoken.current.has(last.id)) return;
    spoken.current.add(last.id);
    const utter = new SpeechSynthesisUtterance(last.text);
    utter.lang = speechLang(language);
    window.speechSynthesis.speak(utter);
  }, [messages, language]);

  async function sendText(value: string) {
    const res = await fetch(`/api/chat/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: value }),
    });
    const data = await res.json();
    setMessages(data.messages ?? []);
    setStatus(data.status ?? "");
    setText("");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    await sendText(text);
  }

  function listen() {
    const Ctor =
      (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition; webkitSpeechRecognition?: new () => BrowserSpeechRecognition })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = speechLang(language);
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const said = ev.results[0]?.[0]?.transcript?.trim();
      if (said) void sendText(said);
    };
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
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
        <button
          type="button"
          className="ghost"
          onClick={listen}
          disabled={status === "opted_out" || listening}
        >
          {listening ? "Listening…" : "Speak"}
        </button>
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
