"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, ExternalLink, Loader2, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { draftBroadcastAction, sendBroadcastAction } from "@/app/admin/broadcasts/actions";
import type { BroadcastResult } from "@/lib/broadcast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";

const KINDS = [
  { id: "promotion", label: "Discount / offer" },
  { id: "new-device", label: "New device" },
  { id: "restock", label: "Back in stock" },
  { id: "announcement", label: "Announcement" }
] as const;

export function BroadcastComposer({
  audience,
  cloudApi,
  aiEnabled,
  initial
}: {
  audience: number;
  cloudApi: boolean;
  aiEnabled: boolean;
  initial?: { kind?: string; title?: string; facts?: string };
}) {
  const [kind, setKind] = useState<string>(initial?.kind ?? "promotion");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [facts, setFacts] = useState(initial?.facts ?? "");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<BroadcastResult | null>(null);
  const [drafting, startDraft] = useTransition();
  const [sending, startSend] = useTransition();
  const [opened, setOpened] = useState<Set<string>>(new Set());

  function draft() {
    startDraft(async () => {
      const response = await draftBroadcastAction({ kind, facts });
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      setMessage(response.text);
      toast.success(response.ai ? "Drafted with AI — review before sending." : "Draft prepared (AI is not configured).");
    });
  }

  function send() {
    if (!window.confirm(`Send this update to ${audience} WhatsApp subscriber${audience === 1 ? "" : "s"}?`)) return;
    startSend(async () => {
      const response = await sendBroadcastAction({ kind, title: title || facts.slice(0, 60), message });
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      setResult(response.result);
      if (response.result.channel === "cloud-api") toast.success(`Sent to ${response.result.sent} of ${response.result.audience}`);
      else toast.success(`${response.result.links.length} messages ready to send`);
    });
  }

  return (
    <div className="surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14px] font-medium text-ivory">Compose an update</h3>
        <span className="text-[11.5px] text-ivory/40">
          {audience} subscriber{audience === 1 ? "" : "s"} · {cloudApi ? "automatic sending (Cloud API)" : "one-tap manual sending"}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {KINDS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setKind(entry.id)}
            className={`rounded-full border px-3 py-1.5 text-[12px] ${kind === entry.id ? "border-champagne bg-champagne text-ink" : "border-white/12 text-ivory/60 hover:text-ivory"}`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4">
        <div>
          <Label htmlFor="bc-title">Internal title</Label>
          <input id="bc-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. December sale launch" className="mt-2 h-10 w-full rounded-xl border border-white/12 bg-white/[0.03] px-3 text-[13px] text-ivory" />
        </div>
        <div>
          <Label htmlFor="bc-facts">What is the update? (facts only)</Label>
          <textarea
            id="bc-facts"
            value={facts}
            onChange={(event) => setFacts(event.target.value)}
            rows={3}
            placeholder="e.g. 30% off all iPhones and Galaxy phones until 31 December. Free screen protector and back cover. Delivery within 24 hours."
            className="mt-2 w-full rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2.5 text-[13px] text-ivory"
          />
          <Button type="button" variant="outline" size="sm" className="mt-2" disabled={drafting || facts.trim().length < 5} onClick={draft}>
            {drafting ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5 text-champagne" />}
            {aiEnabled ? "Write it with AI" : "Prepare draft"}
          </Button>
        </div>
        <div>
          <Label htmlFor="bc-message">Message customers receive</Label>
          <textarea
            id="bc-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={5}
            maxLength={1000}
            className="mt-2 w-full rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2.5 text-[13px] text-ivory"
          />
          <p className="mt-1 text-[11px] text-ivory/35">
            Starts with “Hello &lt;first name&gt;,” and ends with the site link and “Reply STOP to unsubscribe”. {message.length}/1000
          </p>
        </div>
        <Button type="button" variant="whatsapp" size="lg" disabled={sending || message.trim().length < 10} onClick={send}>
          {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send to {audience} subscriber{audience === 1 ? "" : "s"}
        </Button>
      </div>

      {result ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <p className="flex items-center gap-2 text-[13px] text-ivory">
            <CheckCircle2 className="size-4 text-emerald-300" />
            {result.channel === "cloud-api"
              ? `Delivered to WhatsApp for ${result.sent} of ${result.audience}${result.failed ? ` · ${result.failed} failed` : ""}`
              : `${result.links.length} messages ready — tap each to send from your WhatsApp`}
          </p>
          {result.errors.length ? <p className="mt-2 text-[11.5px] text-red-200/80">{result.errors.join(" · ")}</p> : null}
          {result.links.length ? (
            <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {result.links.map((link) => (
                <li key={link.phone} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 px-3 py-2 text-[12px]">
                  <span className="min-w-0 truncate text-ivory/70">
                    {link.name || "Customer"} · {link.phone}
                  </span>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpened((prev) => new Set(prev).add(link.phone))}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 ${opened.has(link.phone) ? "bg-white/[0.06] text-ivory/45" : "bg-[#1fa855] text-white"}`}
                  >
                    {opened.has(link.phone) ? "Opened" : "Send"} <ExternalLink className="size-3" />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
