import { NextResponse } from "next/server";
import { startConversation } from "@/lib/orchestrator";
import { withStore } from "@/lib/with-store";
import { TmsClient } from "@/lib/tms";
import type { TmsNdr } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Poll open NDRs (webhook can drop). Cap so we stay under 30 req/min. */
export async function POST() {
  const key = process.env.TMS_API_KEY;
  if (!key) return NextResponse.json({ error: "TMS_API_KEY missing" }, { status: 400 });
  return withStore(async () => {
  const tms = new TmsClient({ apiKey: key });
  const page1 = await tms.listOpenNdr(1, 50);
  const json = page1.json as { data?: TmsNdr[]; next_page?: number | null };
  const rows = json.data ?? [];
  const started: string[] = [];
  for (const ndr of rows.slice(0, 20)) {
    if (!ndr.awb) continue;
    const conv = await startConversation(ndr.awb, key);
    started.push(conv.id);
  }
  return NextResponse.json({
    scanned: rows.length,
    started: started.length,
    next_page: json.next_page ?? null,
  });
  });
}
