import { NextResponse } from "next/server";
import { handleCustomerMessage } from "@/lib/orchestrator";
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
    return NextResponse.json({
      id: conv.id,
      status: conv.status,
      messages: conv.messages,
      brand: conv.ndr.brand,
      language: conv.language,
    });
  });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await req.json()) as { text?: string };
  if (!body.text) return NextResponse.json({ error: "text required" }, { status: 400 });
  return withStore(async () => {
    const { conversation, replies } = await handleCustomerMessage(id, body.text!);
    return NextResponse.json({
      id: conversation.id,
      status: conversation.status,
      replies,
      messages: conversation.messages,
    });
  });
}
