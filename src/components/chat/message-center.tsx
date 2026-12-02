"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { COMPANY } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Message = { id: string; senderType: string; body: string; createdAt: string };

export function MessageCenter({ user }: { user: { id: string; fullName: string } }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!threadId) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`thread-${threadId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `thread_id=eq.${threadId}` },
        (payload: { new: Record<string, unknown> }) => {
          const row = payload.new as { id: string; sender_type: string; body: string; created_at: string };
          setMessages((prev) =>
            prev.some((message) => message.id === row.id)
              ? prev
              : [...prev, { id: row.id, senderType: row.sender_type, body: row.body, createdAt: row.created_at }]
          );
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [threadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function load() {
    try {
      const response = await fetch("/api/messages");
      const data = (await response.json()) as { threadId?: string; messages?: Message[] };
      setThreadId(data.threadId ?? null);
      setMessages(data.messages ?? []);
    } catch {
      // A network hiccup should not block the ability to use WhatsApp.
    } finally {
      setLoading(false);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, threadId })
      });
      const data = (await response.json()) as { ok?: boolean; threadId?: string; message?: Message; error?: string };
      if (!response.ok || !data.ok) throw new Error(data.error ?? "Could not send");
      if (data.threadId) setThreadId(data.threadId);
      if (data.message) setMessages((prev) => [...prev, data.message!]);
      setBody("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Message failed. Please use WhatsApp.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="surface mt-6 flex h-[520px] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/8 px-5 py-3.5">
        <div>
          <p className="text-[12.5px] text-ivory">MAHANDI specialists</p>
          <p className="text-[10.5px] uppercase tracking-[0.16em] text-ivory/30">Mombasa · Mon–Sat</p>
        </div>
        <a href={COMPANY.whatsappBase} target="_blank" rel="noopener noreferrer" className="text-[11.5px] text-[#4ade80] hover:underline">
          Continue on WhatsApp
        </a>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loading ? (
          <div className="grid h-full place-items-center text-ivory/30">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <p className="text-[13.5px] text-ivory/50">Start a conversation with our team.</p>
              <p className="mt-1 text-[11.5px] text-ivory/30">Ask about stock, delivery, or a specific configuration.</p>
            </div>
          </div>
        ) : (
          messages.map((message) => {
            const mine = message.senderType === "user";
            return (
              <div key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                    mine ? "rounded-br-md bg-ivory text-ink" : "rounded-bl-md border border-white/8 bg-white/[0.04] text-ivory/85"
                  )}
                >
                  {message.body}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-center gap-2 border-t border-white/8 p-3">
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={`Message as ${user.fullName.split(" ")[0]}…`}
          className="h-11 flex-1 rounded-xl border border-white/12 bg-white/[0.03] px-3.5 text-[13px] text-ivory placeholder:text-ivory/30 focus:border-champagne/50 focus:outline-none"
        />
        <Button type="submit" size="icon" variant="primary" disabled={busy || !body.trim()} aria-label="Send message">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </Button>
      </form>
    </div>
  );
}