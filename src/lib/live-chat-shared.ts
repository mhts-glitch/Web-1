import { createHash, randomBytes } from "node:crypto";
import type { ChatMessage } from "@/lib/types";

/**
 * Live chat between a website visitor and the team, carried on the same
 * chat_threads / chat_messages tables as the account message centre, so it
 * shows up in Admin → Messages.
 *
 * Signed-in visitors own their thread through user_id. Guests get a random
 * token when the chat starts; only its SHA-256 hash is stored (in the opening
 * system message), so a leaked database row cannot be used to read the chat.
 */

export const LIVE_SUBJECT = "Live chat";

export function newGuestToken() {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** What the visitor sees: their own messages, the team's replies and notices, never internal metadata. */
export function toVisitorMessage(message: ChatMessage) {
  const kind = (message.metadata as { kind?: string } | null)?.kind;
  return {
    id: message.id,
    from: message.senderType === "admin" ? ("agent" as const) : message.senderType === "user" ? ("visitor" as const) : ("system" as const),
    body: kind === "live-start" ? null : message.body,
    createdAt: message.createdAt
  };
}

export function summarizeTranscript(transcript: { role: string; content: string }[]) {
  const lines = transcript
    .filter((line) => line.role === "user" || line.role === "assistant")
    .slice(-12)
    .map((line) => `${line.role === "user" ? "Visitor" : "Assistant"}: ${line.content.replace(/\s+/g, " ").trim().slice(0, 400)}`);
  return lines.length ? lines.join("\n") : "(no earlier messages)";
}
