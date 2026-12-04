"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, CheckCircle2, Loader2, RotateCcw, Send } from "lucide-react";
import { toast } from "sonner";
import type { ChatMessage, ChatThread } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";

const LIVE_SUBJECT = "Live chat";

/** A short two-tone chime, generated in the browser (no audio file needed). */
function chime() {
  try {
    const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    [880, 1320].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      oscillator.type = "sine";
      const start = context.currentTime + index * 0.16;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.32);
    });
    window.setTimeout(() => void context.close(), 800);
  } catch {
    // Audio blocked until the admin interacts with the page: the title badge still shows.
  }
}

function isLive(thread: ChatThread) {
  return thread.subject === LIVE_SUBJECT && thread.status !== "resolved";
}

/**
 * Admin → Messages. Polls the thread list and the open conversation every few
 * seconds, so live chats from the website arrive without a refresh. A new live
 * chat or a new visitor message plays a chime and badges the tab title.
 */
export function AdminInbox({
  initialThreads,
  initialThreadId,
  initialMessages
}: {
  initialThreads: ChatThread[];
  initialThreadId: string | null;
  initialMessages: ChatMessage[];
}) {
  const [threads, setThreads] = useState(initialThreads);
  const [threadId, setThreadId] = useState(initialThreadId);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alerts, setAlerts] = useState(0);
  // Last activity time seen per thread, to spot new visitor messages.
  const seen = useRef(new Map(initialThreads.map((thread) => [thread.id, thread.lastMessageAt])));
  const threadRef = useRef(threadId);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    threadRef.current = threadId;
  }, [threadId]);

  const loadMessages = useCallback(async (id: string) => {
    const response = await fetch(`/api/messages/${id}`, { cache: "no-store" });
    const data = (await response.json()) as { messages?: ChatMessage[] };
    if (threadRef.current === id) setMessages(data.messages ?? []);
  }, []);

  // Poll the inbox list.
  useEffect(() => {
    let timer = 0;
    const poll = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch("/api/messages/threads", { cache: "no-store" });
          const data = (await response.json()) as { threads?: ChatThread[] };
          if (data.threads) {
            let fresh = 0;
            for (const thread of data.threads) {
              const previous = seen.current.get(thread.id);
              if (previous !== thread.lastMessageAt) {
                if (thread.status !== "resolved" && thread.id !== threadRef.current) fresh += 1;
                seen.current.set(thread.id, thread.lastMessageAt);
              }
            }
            setThreads(data.threads);
            if (fresh) {
              chime();
              setAlerts((value) => value + fresh);
            }
          }
        } catch {
          // Try again next tick.
        }
      }
      timer = window.setTimeout(poll, 5000);
    };
    timer = window.setTimeout(poll, 5000);
    return () => window.clearTimeout(timer);
  }, []);

  // Poll the open conversation.
  useEffect(() => {
    if (!threadId) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadMessages(threadId).catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [threadId, loadMessages]);

  // Badge the tab title while there are unseen chats.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = alerts ? `(${alerts}) ${base}` : base;
  }, [alerts]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length, threadId]);

  async function selectThread(id: string) {
    setThreadId(id);
    setAlerts(0);
    setLoading(true);
    try {
      await loadMessages(id);
    } finally {
      setLoading(false);
    }
  }

  async function setStatus(status: ChatThread["status"]) {
    if (!threadId) return;
    const response = await fetch(`/api/messages/${threadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    if (!response.ok) return toast.error("Could not update the conversation");
    setThreads((prev) => prev.map((thread) => (thread.id === threadId ? { ...thread, status } : thread)));
    toast.success(status === "resolved" ? "Conversation closed" : "Conversation reopened");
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

  const current = threads.find((thread) => thread.id === threadId);
  const sorted = [...threads].sort((a, b) => Number(isLive(b)) - Number(isLive(a)) || (a.lastMessageAt < b.lastMessageAt ? 1 : -1));

  return (
    <div className="mt-5 grid gap-3 lg:grid-cols-[280px_1fr]">
      <div className="space-y-1.5" onClick={() => setAlerts(0)}>
        {alerts ? (
          <p className="flex items-center gap-2 rounded-xl border border-champagne/30 bg-champagne/10 px-3 py-2 text-[11.5px] text-champagne-light">
            <BellRing className="size-3.5" /> {alerts} new {alerts === 1 ? "message" : "messages"}
          </p>
        ) : null}
        {sorted.length === 0 ? (
          <div className="surface p-6 text-center text-[12px] text-ivory/35">No conversations yet.</div>
        ) : (
          sorted.map((thread) => (
            <button
              key={thread.id}
              type="button"
              onClick={() => selectThread(thread.id)}
              className={cn(
                "w-full rounded-xl border px-3.5 py-3 text-left transition-colors",
                threadId === thread.id ? "border-champagne/40 bg-champagne/[0.07]" : "border-white/8 bg-white/[0.02] hover:border-white/20"
              )}
            >
              <p className="flex items-center gap-2 truncate text-[12.5px] text-ivory">
                {isLive(thread) ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                    <span className="size-1.5 rounded-full bg-emerald-400" /> Live
                  </span>
                ) : null}
                <span className="truncate">{thread.visitorName ?? thread.subject}</span>
              </p>
              <p className="mt-0.5 text-[10.5px] text-ivory/35">
                {thread.subject} · {formatDate(thread.lastMessageAt)} · {thread.status}
              </p>
            </button>
          ))
        )}
      </div>

      <div className="surface flex h-[560px] flex-col overflow-hidden">
        {threadId ? (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-white/8 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] text-ivory">{current?.visitorName ?? current?.subject ?? "Conversation"}</p>
                <p className="text-[10.5px] text-ivory/35">{current ? `${current.subject} · ${current.status}` : ""}</p>
              </div>
              {current?.status === "resolved" ? (
                <Button type="button" size="sm" variant="outline" onClick={() => void setStatus("open")}>
                  <RotateCcw className="size-3.5" /> Reopen
                </Button>
              ) : (
                <Button type="button" size="sm" variant="outline" onClick={() => void setStatus("resolved")}>
                  <CheckCircle2 className="size-3.5" /> Close chat
                </Button>
              )}
            </div>
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
              {loading ? (
                <div className="grid h-full place-items-center"><Loader2 className="size-5 animate-spin text-ivory/30" /></div>
              ) : (
                messages.map((message) =>
                  message.senderType === "system" ? (
                    <div key={message.id} className="mx-auto max-w-[90%] whitespace-pre-line rounded-xl border border-white/8 bg-white/[0.025] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-ivory/50">
                      {message.body}
                    </div>
                  ) : (
                    <div key={message.id} className={cn("flex", message.senderType === "admin" ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[76%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed",
                          message.senderType === "admin"
                            ? "rounded-br-md bg-champagne text-ink"
                            : "rounded-bl-md border border-white/8 bg-white/[0.04] text-ivory/85"
                        )}
                      >
                        <p className="mb-1 text-[9.5px] uppercase tracking-[0.14em] opacity-50">
                          {message.senderType === "admin" ? "You" : "Client"} · {formatDate(message.createdAt)}
                        </p>
                        {message.body}
                      </div>
                    </div>
                  )
                )
              )}
            </div>
            <form onSubmit={reply} className="flex items-center gap-2 border-t border-white/8 p-3">
              <input
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder={current?.status === "resolved" ? "Reply to reopen this conversation…" : "Reply to client…"}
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
