import { NextResponse } from "next/server";
import { opsReply, takeover } from "@/lib/orchestrator";
import { store } from "@/lib/store";
import { withStore } from "@/lib/with-store";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  return withStore(() => {
    const conv = store.get(id);
    if (!conv) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json(conv);
  });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await req.json()) as { action?: string; text?: string };
  return withStore(() => {
    if (body.action === "takeover") {
      return NextResponse.json(takeover(id));
    }
    if (body.action === "reply" && body.text) {
      return NextResponse.json(opsReply(id, body.text));
    }
    return NextResponse.json({ error: "bad action" }, { status: 400 });
  });
}
