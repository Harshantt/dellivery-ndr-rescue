import { NextResponse } from "next/server";
import { evalMessageResponse } from "@/lib/eval-contract";
import { handleCustomerMessage } from "@/lib/orchestrator";
import { withStore } from "@/lib/with-store";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (process.env.EVAL_HOOKS !== "true") {
    return NextResponse.json({ error: "eval hooks disabled" }, { status: 403 });
  }
  const { id } = await ctx.params;
  const body = (await req.json()) as { text?: string };
  if (!body.text) {
    return NextResponse.json({ error: "text required" }, { status: 400 });
  }
  try {
    return await withStore(async () => {
      const { replies } = await handleCustomerMessage(id, body.text!);
      return NextResponse.json(evalMessageResponse(replies));
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "failed" },
      { status: 500 },
    );
  }
}
