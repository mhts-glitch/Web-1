"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Headset, MessageCircle, Sparkles, X } from "lucide-react";
import { COMPANY } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics-client";

type Message = { id: string; role: "user" | "assistant"; content: string; handoff?: boolean };

const SUGGESTIONS = [
  "Which iPhone is best under $600?",
  "Do you deliver to Kampala?",
  "How does trade-in work?",
  "Compare S25 Ultra and iPhone 16 Pro Max"
];

const GREETING: Message = {
  id: "greeting",
  role: "assistant",
  content:
    "Welcome to MAHANDI. I can help you choose between iPhone and Galaxy, estimate installments, explain delivery to your country, or hand you to a specialist in Mombasa. What are you looking for?"
};

export function ChatWidget({ user }: { user: { id: string; fullName: string } | null }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const pathname = usePathname();
  // On phones the home hero's buttons fill the screen, so the launchers wait
  // until the visitor scrolls past them instead of covering "Explore".
  const [revealed, setRevealed] = useState(true);
  useEffect(() => {
    if (pathname !== "/") {
      setRevealed(true);
      return;
    }
    const update = () => setRevealed(window.innerWidth >= 1024 || window.scrollY > 360);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    const userMessage: Message = { id: crypto.randomUUID(), role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...messages, userMessage].map(({ role, content }) => ({ role, content })), threadId })
      });
      const data = (await response.json()) as {
        reply?: string;
        threadId?: string;
        handoff?: boolean;
        enabled?: boolean;
        ok?: boolean;
      };
      if (data.threadId) setThreadId(data.threadId);
      if (data.enabled === false) setUnavailable(true);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reply ?? "I could not reach the assistant. Please tap WhatsApp and a specialist will help right away.",
          handoff: data.handoff ?? data.enabled === false
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "The assistant is briefly unavailable. Tap “Talk to a specialist” and our Mombasa team will reply on WhatsApp.",
          handoff: true
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="fixed inset-x-3 bottom-3 z-[75] flex max-h-[82vh] flex-col overflow-hidden rounded-[26px] border border-white/12 bg-graphite/97 shadow-luxury backdrop-blur-2xl sm:inset-x-auto sm:bottom-[184px] sm:right-6 lg:bottom-24 sm:h-[600px] sm:w-[400px]"
            role="dialog"
            aria-label="MAHANDI assistant"
          >
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="relative grid size-9 place-items-center rounded-full bg-champagne/15">
                  <Sparkles className="size-4 text-champagne" />
                  <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-graphite bg-emerald-400" />
                </span>
                <div>
                  <p className="text-[13.5px] font-medium text-ivory">MAHANDI Concierge</p>
                  <p className="text-[10.5px] uppercase tracking-[0.16em] text-ivory/35">AI + human specialists</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="grid size-8 place-items-center rounded-full text-ivory/50 hover:bg-white/5 hover:text-ivory"
              >
                <X className="size-4" />
              </button>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed",
                      message.role === "user"
                        ? "rounded-br-md bg-ivory text-ink"
                        : "rounded-bl-md border border-white/8 bg-white/[0.04] text-ivory/85"
                    )}
                  >
                    {message.content.split("\n").map((line, index) => (
                      <p key={index} className={index > 0 ? "mt-1.5" : undefined}>
                        {line}
                      </p>
                    ))}
                    {message.handoff ? (
                      <a
                        href={COMPANY.whatsappBase}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track({ name: "whatsapp_open" })}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#1fa855] px-3 py-1.5 text-[12px] font-medium text-white"
                      >
                        <Headset className="size-3.5" /> Talk to a specialist
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
              {busy ? (
                <div className="flex justify-start">
                  <div className="flex gap-1 rounded-2xl border border-white/8 bg-white/[0.04] px-3.5 py-3">
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={{ opacity: [0.25, 1, 0.25] }}
                        transition={{ duration: 1.1, repeat: Infinity, delay: dot * 0.15 }}
                        className="size-1.5 rounded-full bg-champagne"
                      />
                    ))}
                  </div>
                </div>
              ) : null}
              {unavailable ? (
                <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2.5 text-[11.5px] leading-relaxed text-amber-100/80">
                  The live assistant is not switched on for this deployment yet. A specialist can answer right now on
                  WhatsApp.
                </div>
              ) : null}
              {messages.length <= 1 && !unavailable ? (
                <div className="mt-2 grid gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => send(suggestion)}
                      className="rounded-xl border border-white/10 px-3 py-2 text-left text-[12.5px] text-ivory/60 transition-colors hover:border-champagne/35 hover:text-ivory"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send(input);
              }}
              className="border-t border-white/8 p-3"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-white/12 bg-white/[0.04] p-2 pl-3.5">
                <textarea
                  value={input}
                  disabled={unavailable}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void send(input);
                    }
                  }}
                  rows={1}
                  placeholder={user ? `Hello ${user.fullName.split(" ")[0]}, how can we help?` : "Ask about a device, price, or delivery…"}
                  className="max-h-24 flex-1 resize-none bg-transparent py-2 text-[13.5px] text-ivory placeholder:text-ivory/30 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  aria-label="Send message"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-ivory text-ink transition-opacity disabled:opacity-30"
                >
                  <ArrowUp className="size-4" />
                </button>
              </div>
              <p className="mt-2 text-center text-[10px] text-ivory/25">
                Prices are confirmed by our team · {COMPANY.phoneDisplay}
              </p>
            </form>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div
        className={cn(
          "fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-3 z-[70] flex flex-col items-end gap-2 transition-all duration-300 sm:right-4 lg:bottom-6 lg:right-6 lg:gap-2.5",
          revealed || open ? "opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        )}
      >
        <a
          href={COMPANY.whatsappBase}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track({ name: "whatsapp_open" })}
          aria-label="Chat on WhatsApp"
          className="grid size-11 place-items-center rounded-full bg-[#1fa855] text-white shadow-[0_16px_40px_-12px_rgba(31,168,85,0.8)] transition-transform hover:scale-105 lg:size-12"
        >
          <MessageCircle className="size-[18px] lg:size-5" />
        </a>
        <button
          type="button"
          onClick={() => {
            setOpen((value) => !value);
            if (!open) track({ name: "chat_opened" });
          }}
          aria-label={open ? "Close assistant" : "Open MAHANDI assistant"}
          aria-expanded={open}
          className="group grid size-11 place-items-center rounded-full border border-champagne/30 bg-graphite text-[12.5px] font-medium text-ivory shadow-luxury transition-colors hover:border-champagne/60 lg:flex lg:size-auto lg:items-center lg:gap-2 lg:px-4 lg:py-3"
        >
          <Sparkles className="size-4 text-champagne" />
          <span className="sr-only lg:not-sr-only">Ask MAHANDI</span>
        </button>
      </div>
    </>
  );
}