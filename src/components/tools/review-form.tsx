"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { track } from "@/lib/analytics-client";

export function ReviewForm() {
  const [rating, setRating] = useState(5);
  const [form, setForm] = useState({ customerName: "", country: "", title: "", body: "", productName: "", orderReference: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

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
      track({ name: "review_submitted" });
      toast.success("Thank you — your review is queued for verification.");
    } catch {
      toast.error("Could not submit the review. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="surface p-6">
        <p className="text-[14px] text-ivory">Review received.</p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-ivory/45">
          Our team verifies each review against an order reference before publishing. If we need clarification, we will reach out
          on WhatsApp.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="surface space-y-4 p-6 lg:sticky lg:top-24 lg:self-start">
      <div>
        <p className="text-[14px] font-medium text-ivory">Write a review</p>
        <p className="mt-1 text-[11.5px] text-ivory/40">Published after verification against your order.</p>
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
        <Label htmlFor="rv-ref">Order reference (optional)</Label>
        <Input id="rv-ref" value={form.orderReference} onChange={(event) => setForm({ ...form, orderReference: event.target.value })} className="mt-2 font-mono text-[12.5px]" placeholder="MTS-ORD-…" />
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