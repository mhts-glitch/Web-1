import { timingSafeEqual } from "node:crypto";
import type { SessionUser } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/live-chat-shared";

export { LIVE_SUBJECT, hashToken, newGuestToken, summarizeTranscript, toVisitorMessage } from "@/lib/live-chat-shared";

/** Server-only half of the live chat (see live-chat-shared.ts): who may read or write a thread. */
function sameHash(a: string, b: string) {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export type LiveThreadAccess = { threadId: string; status: string };

/** Returns the thread if this visitor (session user or guest token) may use it. */
export async function authorizeLiveThread(
  threadId: string,
  { user, token }: { user: SessionUser | null; token?: string | null }
): Promise<LiveThreadAccess | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data: thread } = await admin.from("chat_threads").select("id, user_id, status").eq("id", threadId).maybeSingle();
  if (!thread) return null;
  const row = thread as { id: string; user_id: string | null; status: string };
  if (user && row.user_id && row.user_id === user.id) return { threadId: row.id, status: row.status };
  if (user && (user.role === "admin" || user.role === "staff")) return { threadId: row.id, status: row.status };
  if (!token) return null;
  const { data: opening } = await admin
    .from("chat_messages")
    .select("metadata")
    .eq("thread_id", threadId)
    .eq("sender_type", "system")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const stored = (opening?.metadata as { guestTokenHash?: string } | null)?.guestTokenHash;
  if (!stored || !sameHash(stored, hashToken(token))) return null;
  return { threadId: row.id, status: row.status };
}
