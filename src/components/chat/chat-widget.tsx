"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Headset, Loader2, MessageCircle, Sparkles, UserRound, X } from "lucide-react";
import { COMPANY } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics-client";

type Message = {
  id: string;
  role: "user" | "assistant" | "agent" | "system";
  content: string;
  /** Show the "WhatsApp or live chat here?" choice under this message. */
  choice?: boolean;
};

type LiveSession = { threadId: string; token: string | null };
type LiveMessage = { id: string; from: "visitor" | "agent" | "system"; body: string; createdAt: string };

const LIVE_KEY = "mts-live-chat";
/** Phrases that mean "let me talk to a person". Answered straight away, without the AI. */
const LIVE_INTENT =
  /(live (agent|assistant|chat|person|support|help)|human|real person|actual person|talk to (a |an |the )?(person|someone|agent|specialist|staff|team|seller|you)|speak (to|with) (a |an |the )?(person|someone|agent|specialist|staff|team)|customer (care|service|support)|representative|call me)/i;

function readLive(): LiveSession | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(LIVE_KEY) ?? "null") as LiveSession | null;
    return value && typeof value.threadId === "string" ? value : null;
  } catch {
    return null;
  }
}

function whatsappLink(messages: Message[]) {
  const asked = messages
    .filter((message) => message.role === "user")
    .slice(-2)
    .map((message) => message.content.trim().slice(0, 160));
  const text = asked.length
    ? `Hi MAHANDI, I was chatting on your website. ${asked.join(" / ")}`
    : "Hi MAHANDI, I'd like help choosing a device.";
  return `${COMPANY.whatsappBase}?text=${encodeURIComponent(text)}`;
}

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
    "Hi, I'm Amani, your MAHANDI concierge. I can help you choose between iPhone and Galaxy, estimate installments, explain delivery to your country, or hand you to a specialist in Mombasa. What are you looking for?"
};

export function ChatWidget({ user }: { user: { id: string; fullName: string } | null }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  // Live chat with the team: "form" asks a guest for their name first.
  const [live, setLive] = useState<LiveSession | null>(null);
  const [liveMessages, setLiveMessages] = useState<LiveMessage[]>([]);
  const [liveEnded, setLiveEnded] = useState(false);
  const [askDetails, setAskDetails] = useState(false);
  const [starting, setStarting] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [unread, setUnread] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(0);
  const seenAgent = useRef(0);
  const openRef = useRef(false);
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
  }, [messages, open, liveMessages.length, askDetails]);

  // Resume a live chat after a reload or on another page.
  useEffect(() => {
    const saved = readLive();
    if (saved) {
      setLive(saved);
      setStartedAt(Date.now());
    }
  }, []);

  // Poll for the team's replies: every 3 s while the chat is open, every 12 s
  // while it is closed (enough for the unread badge), never in a hidden tab.
  useEffect(() => {
    if (!live) return;
    let stopped = false;
    let timer = 0;
    const poll = async () => {
      if (stopped) return;
      if (!document.hidden) {
        try {
          const response = await fetch(`/api/live-chat?threadId=${live.threadId}`, {
            headers: live.token ? { "x-live-token": live.token } : {},
            cache: "no-store"
          });
          if (response.status === 404) {
            window.localStorage.removeItem(LIVE_KEY);
            setLive(null);
            setLiveMessages([]);
            return;
          }
          const data = (await response.json()) as { ok?: boolean; status?: string; messages?: LiveMessage[] };
          if (data.ok && data.messages) {
            setLiveMessages(data.messages);
            setLiveEnded(data.status === "resolved");
            const agentCount = data.messages.filter((message) => message.from === "agent").length;
            if (agentCount > seenAgent.current) {
              if (!openRef.current) setUnread((value) => value + agentCount - seenAgent.current);
              seenAgent.current = agentCount;
            }
          }
        } catch {
          // Network blip: try again on the next tick.
        }
      }
      timer = window.setTimeout(poll, openRef.current ? 3000 : 12000);
    };
    void poll();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [live]);

  useEffect(() => {
    openRef.current = open;
    if (open) setUnread(0);
  }, [open]);

  // Re-render once a minute so the "no reply yet" WhatsApp tip can appear.
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [live]);

  function offerChoice(content: string) {
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", content, choice: true }]);
  }

  async function startLive() {
    if (starting) return;
    if (!user && guestName.trim().length < 2) {
      setAskDetails(true);
      return;
    }
    setStarting(true);
    try {
      const response = await fetch("/api/live-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          name: user ? undefined : guestName.trim(),
          phone: user ? undefined : guestPhone.trim() || undefined,
          page: window.location.pathname,
          transcript: messages
            .filter((message) => message.id !== "greeting" && (message.role === "user" || message.role === "assistant"))
            .map(({ role, content }) => ({ role, content }))
        })
      });
      const data = (await response.json()) as { ok?: boolean; threadId?: string; token?: string | null; error?: string };
      if (!response.ok || !data.ok || !data.threadId) throw new Error(data.error ?? "Could not start the live chat");
      const session = { threadId: data.threadId, token: data.token ?? null };
      window.localStorage.setItem(LIVE_KEY, JSON.stringify(session));
      seenAgent.current = 0;
      setLiveEnded(false);
      setLiveMessages([]);
      setAskDetails(false);
      setStartedAt(Date.now());
      setLive(session);
      track({ name: "live_chat_started" });
    } catch {
      setAskDetails(false);
      offerChoice("Live chat isn't available right now. WhatsApp reaches the same team instantly.");
    } finally {
      setStarting(false);
    }
  }

  async function endLive() {
    if (!live) return;
    const session = live;
    window.localStorage.removeItem(LIVE_KEY);
    setLive(null);
    setLiveMessages([]);
    setLiveEnded(false);
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "assistant", content: "Live chat ended. Amani here again: ask me anything, or reconnect to the team anytime." }
    ]);
    await fetch("/api/live-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "end", threadId: session.threadId, token: session.token })
    }).catch(() => undefined);
  }

  async function sendLive(text: string) {
    const trimmed = text.trim();
    if (!trimmed || !live || busy) return;
    setInput("");
    const optimistic: LiveMessage = { id: `local-${crypto.randomUUID()}`, from: "visitor", body: trimmed, createdAt: new Date().toISOString() };
    setLiveMessages((prev) => [...prev, optimistic]);
    setBusy(true);
    try {
      const response = await fetch("/api/live-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", threadId: live.threadId, token: live.token, body: trimmed })
      });
      const data = (await response.json()) as { ok?: boolean; message?: LiveMessage; error?: string };
      if (!response.ok || !data.ok || !data.message) throw new Error(data.error ?? "Not sent");
      setLiveMessages((prev) => prev.map((message) => (message.id === optimistic.id ? data.message! : message)));
    } catch {
      setLiveMessages((prev) => prev.filter((message) => message.id !== optimistic.id));
      setInput(trimmed);
      offerChoice("That message didn't go through. Try again, or continue on WhatsApp.");
    } finally {
      setBusy(false);
    }
  }

  async function send(text: string) {
    if (live && !liveEnded) return sendLive(text);
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    if (LIVE_INTENT.test(trimmed)) {
      setInput("");
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "user", content: trimmed },
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Of course. How would you like to talk to our team in Mombasa?",
          choice: true
        }
      ]);
      return;
    }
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
          content: data.reply ?? "I could not reach the assistant. A specialist can help right away.",
          choice: data.handoff ?? data.enabled === false
        }
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "The assistant is briefly unavailable, but our Mombasa team can help right now.",
          choice: true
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
            className="fixed inset-x-3 bottom-3 z-[75] flex max-h-[82vh] flex-col overflow-hidden rounded-[26px] border border-white/12 bg-graphite shadow-luxury sm:inset-x-auto sm:bottom-[184px] sm:right-6 lg:bottom-24 sm:h-[600px] sm:w-[400px]"
            role="dialog"
            aria-label="Amani, MAHANDI assistant"
          >
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="relative grid size-9 place-items-center rounded-full bg-champagne/15">
                  {live ? <Headset className="size-4 text-champagne" /> : <Sparkles className="size-4 text-champagne" />}
                  <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-graphite bg-emerald-400" />
                </span>
                <div>
                  <p className="text-[13.5px] font-medium text-ivory">Amani</p>
                  <p className="text-[10.5px] uppercase tracking-[0.16em] text-ivory/35">
                    {live ? (liveEnded ? "Live chat closed" : "Live · Mombasa team") : "MAHANDI Concierge"}
                  </p>
                </div>
              </div>
              {live ? (
                <button
                  type="button"
                  onClick={() => void endLive()}
                  className="ml-auto mr-1 rounded-full border border-white/12 px-3 py-1.5 text-[11px] text-ivory/60 transition-colors hover:border-rose-400/40 hover:text-rose-200"
                >
                  End chat
                </button>
              ) : null}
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
                    {message.choice && !live ? (
                      <div className="mt-3 grid gap-2">
                        <a
                          href={whatsappLink(messages)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track({ name: "whatsapp_open" })}
                          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1fa855] px-3.5 py-2 text-[12.5px] font-medium text-white"
                        >
                          <MessageCircle className="size-3.5" /> Continue on WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => void startLive()}
                          disabled={starting}
                          className="inline-flex items-center justify-center gap-2 rounded-full border border-champagne/40 bg-champagne/10 px-3.5 py-2 text-[12.5px] font-medium text-champagne-light transition-colors hover:bg-champagne/20 disabled:opacity-60"
                        >
                          {starting ? <Loader2 className="size-3.5 animate-spin" /> : <Headset className="size-3.5" />} Live chat here
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
              {askDetails && !live ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void startLive();
                  }}
                  className="space-y-2 rounded-2xl border border-champagne/25 bg-champagne/[0.05] p-3.5"
                >
                  <p className="text-[12.5px] text-ivory/80">Who should our specialist ask for?</p>
                  <input
                    value={guestName}
                    onChange={(event) => setGuestName(event.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    autoFocus
                    maxLength={60}
                    className="h-10 w-full rounded-xl border border-white/12 bg-ink/60 px-3 text-[13px] text-ivory placeholder:text-ivory/30 focus:border-champagne/50 focus:outline-none"
                  />
                  <input
                    value={guestPhone}
                    onChange={(event) => setGuestPhone(event.target.value)}
                    placeholder="WhatsApp / phone (optional)"
                    autoComplete="tel"
                    inputMode="tel"
                    maxLength={24}
                    className="h-10 w-full rounded-xl border border-white/12 bg-ink/60 px-3 text-[13px] text-ivory placeholder:text-ivory/30 focus:border-champagne/50 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={starting || guestName.trim().length < 2}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-champagne text-[12.5px] font-medium text-ink disabled:opacity-50"
                  >
                    {starting ? <Loader2 className="size-4 animate-spin" /> : <Headset className="size-4" />} Start live chat
                  </button>
                  <p className="text-[10.5px] leading-relaxed text-ivory/35">
                    Your phone number is optional; it lets us follow up if you leave the page.
                  </p>
                </form>
              ) : null}
              {live ? (
                <>
                  <div className="flex items-center gap-3 py-1 text-[10px] uppercase tracking-[0.18em] text-champagne/60">
                    <span className="h-px flex-1 bg-champagne/20" />
                    Live chat with our team
                    <span className="h-px flex-1 bg-champagne/20" />
                  </div>
                  {liveMessages.length === 0 ? (
                    <div className="flex justify-center py-2">
                      <Loader2 className="size-4 animate-spin text-ivory/30" />
                    </div>
                  ) : null}
                  {liveMessages.map((message) =>
                    message.from === "system" ? (
                      <p key={message.id} className="px-2 text-center text-[11.5px] leading-relaxed text-ivory/40">
                        {message.body}
                      </p>
                    ) : (
                      <div key={message.id} className={cn("flex", message.from === "visitor" ? "justify-end" : "justify-start")}>
                        <div
                          className={cn(
                            "max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed",
                            message.from === "visitor"
                              ? "rounded-br-md bg-ivory text-ink"
                              : "rounded-bl-md border border-champagne/30 bg-champagne/[0.08] text-ivory/90"
                          )}
                        >
                          {message.from === "agent" ? (
                            <p className="mb-1 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-champagne/70">
                              <UserRound className="size-3" /> MAHANDI specialist
                            </p>
                          ) : null}
                          {message.body.split("\n").map((line, index) => (
                            <p key={index} className={index > 0 ? "mt-1.5" : undefined}>
                              {line}
                            </p>
                          ))}
                        </div>
                      </div>
                    )
                  )}
                  {!liveEnded && startedAt && !liveMessages.some((message) => message.from === "agent") && (nowTick || Date.now()) - startedAt > 120_000 ? (
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[11.5px] leading-relaxed text-ivory/60">
                      Our team is with other clients. Stay here, or get a faster reply on WhatsApp:
                      <a
                        href={whatsappLink(messages)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 flex w-fit items-center gap-1.5 rounded-full bg-[#1fa855] px-3 py-1.5 text-[12px] font-medium text-white"
                      >
                        <MessageCircle className="size-3.5" /> Continue on WhatsApp
                      </a>
                    </div>
                  ) : null}
                  {liveEnded ? (
                    <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-center text-[11.5px] text-ivory/55">
                      This chat was closed by our team.{" "}
                      <button type="button" onClick={() => void endLive()} className="text-champagne underline-offset-2 hover:underline">
                        Back to the assistant
                      </button>
                    </div>
                  ) : null}
                </>
              ) : null}
              {busy && !live ? (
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
              {unavailable && !live ? (
                <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2.5 text-[11.5px] leading-relaxed text-amber-100/80">
                  The live assistant is not switched on for this deployment yet. A specialist can answer right now on
                  WhatsApp.
                </div>
              ) : null}
              {messages.length <= 1 && !unavailable && !live ? (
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
                  disabled={unavailable && !live}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void send(input);
                    }
                  }}
                  rows={1}
                  placeholder={
                    live && !liveEnded
                      ? "Message our team…"
                      : user
                        ? `Hello ${user.fullName.split(" ")[0]}, how can we help?`
                        : "Ask about a device, price, or delivery…"
                  }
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
                {live ? `Live with our team · ${COMPANY.hours}` : `Prices are confirmed by our team · ${COMPANY.phoneDisplay}`}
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
          aria-label={open ? "Close assistant" : "Open Amani, the MAHANDI assistant"}
          aria-expanded={open}
          className="group relative grid size-11 place-items-center rounded-full border border-champagne/30 bg-graphite text-[12.5px] font-medium text-ivory shadow-luxury transition-colors hover:border-champagne/60 lg:flex lg:size-auto lg:items-center lg:gap-2 lg:px-4 lg:py-3"
        >
          {live ? <Headset className="size-4 text-champagne" /> : <Sparkles className="size-4 text-champagne" />}
          <span className="sr-only lg:not-sr-only">{live ? "Live chat" : "Ask Amani"}</span>
          {unread > 0 ? (
            <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10.5px] font-semibold text-white">
              {unread}
            </span>
          ) : null}
        </button>
      </div>
    </>
  );
}