import { NextResponse } from "next/server";
import { evalStartResponse } from "@/lib/eval-contract";
import { startConversation } from "@/lib/orchestrator";
import { withStore } from "@/lib/with-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (process.env.EVAL_HOOKS !== "true") {
    return NextResponse.json({ error: "eval hooks disabled" }, { status: 403 });
  }
  const body = (await req.json()) as { awb?: string; tms_api_key?: string };
  if (!body.awb || !body.tms_api_key) {
    return NextResponse.json({ error: "awb and tms_api_key required" }, { status: 400 });
  }
  try {
    return await withStore(async () => {
      const conv = await startConversation(body.awb!, body.tms_api_key!);
      const texts = conv.messages.filter((m) => m.role === "agent").map((m) => m.text);
      return NextResponse.json(evalStartResponse(conv.id, texts));
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed" },
      { status: 500 },
    );
  }
}
