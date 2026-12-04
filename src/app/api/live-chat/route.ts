import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { ensureThread, listMessages, postMessage, setThreadStatus } from "@/lib/repository/engagement";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { trackRateLimit } from "@/lib/rate-limit";
import { LIVE_SUBJECT, authorizeLiveThread, hashToken, newGuestToken, summarizeTranscript, toVisitorMessage } from "@/lib/live-chat";

export const dynamic = "force-dynamic";

const startSchema = z.object({
  action: z.literal("start"),
  name: z.string().trim().min(2).max(60).optional(),
  phone: z
    .string()
    .trim()
    .max(24)
    .regex(/^[+\d\s()-]*$/)
    .optional(),
  page: z.string().max(200).optional(),
  transcript: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .max(40)
    .default([])
});

const sendSchema = z.object({
  action: z.literal("send"),
  threadId: z.string().uuid(),
  token: z.string().max(100).nullable().optional(),
  body: z.string().trim().min(1).max(2000)
});

const endSchema = z.object({
  action: z.literal("end"),
  threadId: z.string().uuid(),
  token: z.string().max(100).nullable().optional()
});

const bodySchema = z.discriminatedUnion("action", [startSchema, sendSchema, endSchema]);

function unavailable() {
  return NextResponse.json({ ok: false, error: "Live chat is not available right now. Please use WhatsApp." }, { status: 503 });
}

/** Visitor polls this for new replies. */
export async function GET(request: Request) {
  const limited = await trackRateLimit(request, "live-chat-poll", 90, 60);
  if (limited) return limited;
  const url = new URL(request.url);
  const threadId = url.searchParams.get("threadId") ?? "";
  if (!z.string().uuid().safeParse(threadId).success) return NextResponse.json({ ok: false }, { status: 400 });
  const user = await getSessionUser();
  const access = await authorizeLiveThread(threadId, { user, token: request.headers.get("x-live-token") });
  if (!access) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  const messages = (await listMessages(threadId)).map(toVisitorMessage).filter((message) => message.body !== null);
  return NextResponse.json(
    { ok: true, status: access.status, messages },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "live-chat", 30, 60);
  if (limited) return limited;
  if (!getSupabaseAdminClient()) return unavailable();

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  const input = parsed.data;
  const user = await getSessionUser();

  try {
    if (input.action === "start") {
      const name = user?.fullName ?? input.name;
      if (!name) return NextResponse.json({ ok: false, error: "Please tell us your name." }, { status: 400 });
      const phone = input.phone || user?.phone || "";
      const thread = await ensureThread({
        userId: user?.id ?? null,
        visitorName: phone ? `${name} · ${phone}` : name,
        subject: LIVE_SUBJECT
      });
      const token = user ? null : newGuestToken();
      await postMessage({
        threadId: thread.id,
        senderType: "system",
        body: [
          `Live chat requested${input.page ? ` on ${input.page}` : ""} by ${name}${phone ? ` (${phone})` : ""}${user ? ` · ${user.email}` : " · guest"}.`,
          "",
          "Conversation with the assistant so far:",
          summarizeTranscript(input.transcript)
        ].join("\n"),
        metadata: { kind: "live-start", channel: "website", guestTokenHash: token ? hashToken(token) : null }
      });
      await postMessage({
        threadId: thread.id,
        senderType: "system",
        body: "You're connected. A specialist in Mombasa will reply here shortly (Mon–Sat, 08:00–19:00 EAT). You can keep browsing; this chat stays open.",
        metadata: { kind: "live-welcome" }
      });
      return NextResponse.json({ ok: true, threadId: thread.id, token });
    }

    const access = await authorizeLiveThread(input.threadId, { user, token: input.token });
    if (!access) return NextResponse.json({ ok: false, error: "This chat has ended. Start a new one." }, { status: 404 });

    if (input.action === "send") {
      const message = await postMessage({
        threadId: input.threadId,
        senderType: "user",
        senderId: user?.id ?? null,
        body: input.body
      });
      return NextResponse.json({ ok: true, message: toVisitorMessage(message) });
    }

    await postMessage({ threadId: input.threadId, senderType: "system", body: "The visitor ended the chat.", metadata: { kind: "live-end" } });
    await setThreadStatus(input.threadId, "resolved");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[mahandi] live chat failed", error);
    return NextResponse.json({ ok: false, error: "Could not reach the team. Please use WhatsApp." }, { status: 500 });
  }
}
