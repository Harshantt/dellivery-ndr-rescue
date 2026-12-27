import { NextResponse } from "next/server";
import { sendReminder } from "@/lib/orchestrator";
import { store } from "@/lib/store";
import { withStore } from "@/lib/with-store";

export const dynamic = "force-dynamic";

/** One reminder for open chats with no customer reply, then hand to ops. */
export async function POST() {
  return withStore(() => {
  const open = store.list({ status: "open" });
  const ids: string[] = [];
  for (const c of open) {
    if (c.lastCustomerAt || c.reminderSent) continue;
    sendReminder(c.id);
    ids.push(c.id);
  }
  return NextResponse.json({ reminded: ids.length, ids });
  });
}
