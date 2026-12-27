import { NextResponse } from "next/server";
import { startConversation } from "@/lib/orchestrator";
import { withStore } from "@/lib/with-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as { awb?: string; type?: string };
  const key = process.env.TMS_API_KEY;
  if (!body.awb || !key) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  return withStore(async () => {
    const conv = await startConversation(body.awb!, key);
    return NextResponse.json({ ok: true, conversation_id: conv.id });
  });
}
