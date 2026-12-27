import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { withStore } from "@/lib/with-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return withStore(() => {
  const url = new URL(req.url);
  const list = store.list({
    status: url.searchParams.get("status") ?? undefined,
    brand: url.searchParams.get("brand") ?? undefined,
    q: url.searchParams.get("q") ?? undefined,
  });
  return NextResponse.json({
    conversations: list.map((c) => ({
      id: c.id,
      awb: c.awb,
      brand: c.ndr.brand,
      reason: c.ndr.reason_code,
      status: c.status,
      language: c.language,
      rescued: c.rescued ?? false,
      openedAt: c.openedAt,
      customer: c.ndr.customer.name,
    })),
    metrics: store.metrics(),
  });
  });
}
