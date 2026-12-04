import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { listThreads } from "@/lib/repository/engagement";

export const dynamic = "force-dynamic";

/** Team only: the inbox list, polled by Admin → Messages so new live chats appear by themselves. */
export async function GET() {
  const user = await getSessionUser();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return NextResponse.json({ threads: [] }, { status: 403 });
  }
  return NextResponse.json({ threads: await listThreads() }, { headers: { "Cache-Control": "no-store" } });
}
