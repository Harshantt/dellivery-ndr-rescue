import Link from "next/link";

export default function Home() {
  return (
    <main className="home">
      <h1>Dellivery NDR Rescue</h1>
      <p>
        WhatsApp-style agent for failed COD deliveries. Ops see every chat and
        can take over.
      </p>
      <div className="cards">
        <Link className="card" href="/ops">
          <b>Ops console</b>
          <p>Live queue, filters, takeover, metrics.</p>
        </Link>
        <div className="card">
          <b>Customer chat</b>
          <p>
            Opened from an NDR. Eval tests use POST /api/eval/conversations.
          </p>
        </div>
      </div>
    </main>
  );
}
