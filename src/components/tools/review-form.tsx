"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { track } from "@/lib/analytics-client";

export function ReviewForm() {
  const [rating, setRating] = useState(5);
  const [form, setForm] = useState({
    customerName: "",
    country: "",
    city: "",
    email: "",
    title: "",
    body: "",
    productName: "",
    orderReference: ""
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [tracked, setTracked] = useState<{ reference: string; email: string } | null>(null);
  const [lookup, setLookup] = useState<{ status: string; title: string }[] | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, rating })
      });
      if (!response.ok) throw new Error("failed");
      setDone(true);
      setTracked({ reference: form.orderReference.trim(), email: form.email.trim() });
      track({ name: "review_submitted" });
      toast.success("Thank you — your review is queued for verification.");
    } catch {
      toast.error("Could not submit the review. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function checkStatus() {
    if (!tracked?.reference || !tracked.email) {
      toast.error("Add your order reference and email to track this review.");
      return;
    }
    const response = await fetch("/api/reviews/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference: tracked.reference, email: tracked.email })
    });
    const data = (await response.json()) as { ok?: boolean; reviews?: { status: string; title: string }[] };
    if (!data.ok) {
      toast.error("Could not check right now. Please try again.");
      return;
    }
    setLookup(data.reviews ?? []);
  }

  if (done) {
    return (
      <div className="surface p-6 lg:sticky lg:top-[calc(96px+var(--promo-h,0px))] lg:self-start">
        <p className="text-[14px] text-ivory">Review received.</p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-ivory/45">
          Our team verifies each review against an order reference before publishing. You will also receive an update on
          WhatsApp — and once it is live, a note confirming it is on the wall.
        </p>

        <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-[11.5px]">
          <p className="flex items-center justify-between text-ivory/50">
            Reference <span className="font-mono text-ivory/70">{tracked?.reference || "not given"}</span>
          </p>
          <p className="flex items-center justify-between text-ivory/50">
            Status <span className="text-amber-200/80">pending verification</span>
          </p>
        </div>

        <Button type="button" variant="outline" className="mt-4 w-full" onClick={checkStatus}>
          Check review status
        </Button>

        {lookup ? (
          <ul className="mt-4 space-y-2 text-[11.5px]">
            {lookup.length === 0 ? (
              <li className="text-ivory/35">No reviews found for that reference yet.</li>
            ) : (
              lookup.map((row, index) => (
                <li key={index} className="flex items-center justify-between gap-3 rounded-lg border border-white/8 px-3 py-2">
                  <span className="truncate text-ivory/60">{row.title}</span>
                  <span
                    className={
                      row.status === "published" ? "text-emerald-300/80" : row.status === "rejected" ? "text-red-300/70" : "text-amber-200/70"
                    }
                  >
                    {row.status}
                  </span>
                </li>
              ))
            )}
          </ul>
        ) : null}

        <p className="mt-4 text-[10.5px] leading-relaxed text-ivory/25">
          You will be told on WhatsApp once your review is published or if we need more detail.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="surface space-y-4 p-6 lg:sticky lg:top-[calc(96px+var(--promo-h,0px))] lg:self-start">
      <div>
        <p className="text-[14px] font-medium text-ivory">Write a review</p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-ivory/40">
          Our team checks every review before it goes live. It gets a Verified badge when your order reference matches a delivered order.
        </p>
      </div>
      <div>
        <Label>Rating</Label>
        <div className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} stars`}>
              <Star className={value <= rating ? "size-5 fill-champagne text-champagne" : "size-5 text-ivory/25"} />
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="rv-name">Name</Label>
          <Input id="rv-name" value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} className="mt-2" required />
        </div>
        <div>
          <Label htmlFor="rv-country">Country</Label>
          <Input id="rv-country" value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} className="mt-2" required />
        </div>
      </div>
      <div>
        <Label htmlFor="rv-city">City (optional)</Label>
        <Input id="rv-city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} className="mt-2" placeholder="e.g. Mombasa" />
      </div>
      <div>
        <Label htmlFor="rv-ref">Order reference</Label>
        <Input id="rv-ref" value={form.orderReference} onChange={(event) => setForm({ ...form, orderReference: event.target.value })} className="mt-2 font-mono text-[12.5px]" placeholder="MTS-ORD-…" required />
      </div>
      <div>
        <Label htmlFor="rv-email">Email — for your status updates</Label>
        <Input id="rv-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-2" placeholder="you@example.com" required />
      </div>
      <div>
        <Label htmlFor="rv-title">Headline</Label>
        <Input id="rv-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-2" required />
      </div>
      <div>
        <Label htmlFor="rv-body">Your experience</Label>
        <Textarea id="rv-body" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} className="mt-2" required minLength={20} />
      </div>
      <Button type="submit" variant="gold" className="w-full" disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null} Submit review
      </Button>
    </form>
  );
}