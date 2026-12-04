import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { ensureThread, listMessages, postMessage } from "@/lib/repository/engagement";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { trackRateLimit } from "@/lib/rate-limit";
import { authorizeLiveThread } from "@/lib/live-chat";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ threadId: null, messages: [] }, { status: 401 });

  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ threadId: null, messages: [] });

  const { data: thread } = await supabase
    .from("chat_threads")
    .select("id")
    .eq("user_id", user.id)
    .order("last_message_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!thread) return NextResponse.json({ threadId: null, messages: [] });
  const threadId = String((thread as { id: string }).id);
  const messages = await listMessages(threadId);
  return NextResponse.json({ threadId, messages });
}

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "messages", 30, 60);
  if (limited) return limited;

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in required" }, { status: 401 });

  const parsed = z
    .object({ body: z.string().trim().min(1).max(2000), threadId: z.string().uuid().nullable().optional() })
    .safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid message" }, { status: 400 });

  try {
    // A thread id from the browser is only used if this user owns it.
    const owned = parsed.data.threadId ? await authorizeLiveThread(parsed.data.threadId, { user }) : null;
    const thread = owned ? { id: owned.threadId } : await ensureThread({ userId: user.id, subject: "Client inquiry" });
    const message = await postMessage({
      threadId: thread.id,
      senderType: "user",
      senderId: user.id,
      body: parsed.data.body
    });
    return NextResponse.json({ ok: true, threadId: thread.id, message });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Could not send" },
      { status: 500 }
    );
  }
}