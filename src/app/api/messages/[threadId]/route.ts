import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { listMessages, postMessage, setThreadStatus } from "@/lib/repository/engagement";
import { authorizeLiveThread } from "@/lib/live-chat";
import { trackRateLimit } from "@/lib/rate-limit";

export async function GET(_request: Request, { params }: { params: Promise<{ threadId: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ messages: [] }, { status: 401 });
  const { threadId } = await params;
  if (!z.string().uuid().safeParse(threadId).success) {
    return NextResponse.json({ messages: [] }, { status: 400 });
  }
  // Only the thread's owner or the team may read it.
  if (!(await authorizeLiveThread(threadId, { user }))) return NextResponse.json({ messages: [] }, { status: 404 });
  const messages = await listMessages(threadId);
  return NextResponse.json({ messages });
}

export async function POST(request: Request, { params }: { params: Promise<{ threadId: string }> }) {
  const limited = await trackRateLimit(request, "admin-messages", 60, 60);
  if (limited) return limited;

  const user = await getSessionUser();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { threadId } = await params;
  const parsed = z.object({ body: z.string().trim().min(1).max(2000) }).safeParse(await request.json());
  if (!parsed.success || !z.string().uuid().safeParse(threadId).success) {
    return NextResponse.json({ ok: false, error: "Invalid message" }, { status: 400 });
  }

  try {
    const message = await postMessage({
      threadId,
      senderType: "admin",
      senderId: user.id,
      body: parsed.data.body
    });
    return NextResponse.json({ ok: true, message });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Failed" }, { status: 500 });
  }
}
/** Team only: mark a conversation resolved or reopen it. */
export async function PATCH(request: Request, { params }: { params: Promise<{ threadId: string }> }) {
  const user = await getSessionUser();
  if (!user || (user.role !== "admin" && user.role !== "staff")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const { threadId } = await params;
  const parsed = z.object({ status: z.enum(["open", "pending", "resolved"]) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success || !z.string().uuid().safeParse(threadId).success) {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  await setThreadStatus(threadId, parsed.data.status);
  return NextResponse.json({ ok: true });
}
