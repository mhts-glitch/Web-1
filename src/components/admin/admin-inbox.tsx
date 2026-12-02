"use client";

import { useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import type { ChatMessage, ChatThread } from "@/lib/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";

export function AdminInbox({
  initialThreads,
  initialThreadId,
  initialMessages
}: {
  initialThreads: ChatThread[];
  initialThreadId: string | null;
  initialMessages: ChatMessage[];
}) {
  const [threads] = useState(initialThreads);
  const [threadId, setThreadId] = useState(initialThreadId);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!threadId) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`admin-thread-${threadId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `thread_id=eq.${threadId}` },
        (payload: { new: Record<string, unknown> }) => {
          const row = payload.new as unknown as ChatMessage;
          setMessages((prev) => (prev.some((message) => message.id === row.id) ? prev : [...prev, row]));
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [threadId]);

  async function selectThread(id: string) {
    setThreadId(id);
    setLoading(true);
    try {
      const response = await fetch(`/api/messages/${id}`);
      const data = (await response.json()) as { messages?: ChatMessage[] };
      setMessages(data.messages ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function reply(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim() || !threadId) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/messages/${threadId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body })
      });
      const data = (await response.json()) as { ok?: boolean; message?: ChatMessage; error?: string };
      if (!response.ok || !data.ok) throw new Error(data.error ?? "Failed");
      if (data.message) setMessages((prev) => [...prev, data.message!]);
      setBody("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Reply failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 grid gap-3 lg:grid-cols-[260px_1fr]">
      <div className="space-y-1.5">
        {threads.length === 0 ? (
          <div className="surface p-6 text-center text-[12px] text-ivory/35">No conversations yet.</div>
        ) : (
          threads.map((thread) => (
            <button
              key={thread.id}
              type="button"
              onClick={() => selectThread(thread.id)}
              className={cn(
                "w-full rounded-xl border px-3.5 py-3 text-left transition-colors",
                threadId === thread.id ? "border-champagne/40 bg-champagne/[0.07]" : "border-white/8 bg-white/[0.02] hover:border-white/20"
              )}
            >
              <p className="truncate text-[12.5px] text-ivory">{thread.visitorName ?? thread.subject}</p>
              <p className="mt-0.5 text-[10.5px] text-ivory/35">{formatDate(thread.lastMessageAt)} · {thread.status}</p>
            </button>
          ))
        )}
      </div>

      <div className="surface flex h-[520px] flex-col overflow-hidden">
        {threadId ? (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {loading ? (
                <div className="grid h-full place-items-center"><Loader2 className="size-5 animate-spin text-ivory/30" /></div>
              ) : (
                messages.map((message) => (
                  <div key={message.id} className={cn("flex", message.senderType === "admin" ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[76%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed",
                        message.senderType === "admin"
                          ? "rounded-br-md bg-champagne text-ink"
                          : "rounded-bl-md border border-white/8 bg-white/[0.04] text-ivory/85"
                      )}
                    >
                      <p className="mb-1 text-[9.5px] uppercase tracking-[0.14em] opacity-50">{message.senderType}</p>
                      {message.body}
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={reply} className="flex items-center gap-2 border-t border-white/8 p-3">
              <input
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="Reply to client…"
                className="h-10 flex-1 rounded-xl border border-white/12 bg-white/[0.03] px-3.5 text-[12.5px] text-ivory placeholder:text-ivory/30 focus:border-champagne/50 focus:outline-none"
              />
              <Button type="submit" size="icon" variant="gold" disabled={busy || !body.trim()} aria-label="Send reply">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              </Button>
            </form>
          </>
        ) : (
          <div className="grid h-full place-items-center text-[12.5px] text-ivory/30">Select a conversation</div>
        )}
      </div>
    </div>
  );
}