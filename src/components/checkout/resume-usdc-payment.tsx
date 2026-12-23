"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { COMPANY } from "@/lib/constants";
import { readSavedPayment, type SavedPayment } from "@/lib/pay-client";
import { CardPay, OnlinePay } from "@/components/checkout/online-pay";

type CardState = { name: "checking" } | { name: "paid"; test: boolean } | { name: "failed"; reason: string } | { name: "pending" } | { name: "processing" } | { name: "refunded" } | null;

/**
 * Lets a buyer finish paying after a reload, a declined card or a bank
 * transfer. Stripe also sends buyers back here (?card=return).
 * The USDC secret lives only in the browser that placed the order; a card
 * payment can be finished from any device.
 */
export function ResumeUsdcPayment({ reference, cardReturn }: { reference: string; cardReturn: "return" | "cancelled" | null }) {
  const [saved, setSaved] = useState<SavedPayment | undefined>(undefined);
  const [card, setCard] = useState<CardState>(cardReturn ? { name: "checking" } : null);

  useEffect(() => {
    setSaved(readSavedPayment(reference));
  }, [reference]);

  useEffect(() => {
    if (!cardReturn) return;
    let cancelled = false;
    void (async () => {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const response = await fetch("/api/payments/stripe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "verify", reference })
        }).catch(() => null);
        const data = (await response?.json().catch(() => null)) as { state?: string; error?: string; test?: boolean } | null;
        if (cancelled) return;
        if (data?.state === "paid") return setCard({ name: "paid", test: Boolean(data.test) });
        if (data?.state === "failed") return setCard({ name: "failed", reason: data.error ?? "The payment did not go through." });
        if (data?.state === "processing") return setCard({ name: "processing" });
        if (data?.state === "refunded") return setCard({ name: "refunded" });
        if (data?.state === "none") return setCard(null);
        // Back from the payment page without paying: nothing is on its way, so do not make them wait.
        if (data?.state === "open" && cardReturn === "cancelled") return setCard(null);
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
      if (!cancelled) setCard({ name: "pending" });
    })();
    return () => {
      cancelled = true;
    };
  }, [cardReturn, reference]);

  if (saved === undefined || card?.name === "checking") {
    return (
      <div className="flex h-40 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.02] text-[13px] text-ivory/55">
        <Loader2 className="size-4 animate-spin text-champagne" /> {card?.name === "checking" ? "Checking your payment…" : ""}
      </div>
    );
  }

  if (card?.name === "paid") {
    return (
      <div className="surface p-6">
        <p className="flex items-center gap-2 text-[15px] text-emerald-300">
          <CheckCircle2 className="size-5" /> Payment received{card.test ? " (test, no real money)" : ""}
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-ivory/55">
          Your order is paid. A receipt was sent to your email, and our team will confirm delivery with you on WhatsApp.
        </p>
        <Link href={`/track?ref=${reference}`} className="mt-4 inline-block text-[13px] text-champagne hover:text-champagne-light">
          Track this order
        </Link>
      </div>
    );
  }

  if (card?.name === "processing" || card?.name === "refunded") {
    const processing = card.name === "processing";
    return (
      <div className="surface p-6">
        <p className="text-[15px] text-ivory">{processing ? "Your bank is processing the payment" : "This order was refunded"}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-ivory/55">
          {processing
            ? "Some methods, such as bank debits, take a few days to confirm. Your receipt arrives by email when it clears, and we then prepare your order. Do not pay again."
            : "The money goes back the way you paid. Banks usually show it within 5 to 10 business days."}
        </p>
        <Link href={`/track?ref=${reference}`} className="mt-4 inline-block text-[13px] text-champagne hover:text-champagne-light">
          Track this order
        </Link>
      </div>
    );
  }

  const failure =
    card?.name === "failed"
      ? `Your payment did not go through: ${card.reason.replace(/[.\s]*$/, "")}.`
      : card?.name === "pending"
        ? "We cannot see your payment yet. Refresh this page in a minute. You will not be charged twice."
        : cardReturn === "cancelled"
          ? "The payment was cancelled. Nothing was charged."
          : null;

  const notice = failure ? (
    <p className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-100/85">
      {failure} {card?.name === "pending" ? "" : "You can try again or pick another way below. Your order stays reserved."}
    </p>
  ) : null;

  const help = (
    <p className="text-[12px] leading-relaxed text-ivory/45">
      Need a hand?{" "}
      <a href={`${COMPANY.whatsappBase}?text=${encodeURIComponent(`Hello, I need help paying order ${reference}.`)}`} className="text-champagne hover:text-champagne-light">
        Message us on WhatsApp
      </a>{" "}
      or call {COMPANY.phoneDisplay}. You can always{" "}
      <Link href={`/track?ref=${reference}`} className="text-champagne hover:text-champagne-light">track the order</Link>.
    </p>
  );

  // Stripe works from any device; USDC only where the order was placed.
  const cardPossible = saved.card !== false;
  if (!saved.token) {
    return (
      <div className="grid gap-4">
        {notice}
        {cardPossible ? (
          <CardPay reference={reference} email={saved.email} />
        ) : (
          <div className="surface p-6 text-[13px] leading-relaxed text-ivory/60">
            This payment can only be completed on the device and browser where the order was placed.
          </div>
        )}
        {help}
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <OnlinePay
        reference={reference}
        usdcToken={saved.token}
        card={cardPossible}
        email={saved.email}
        initial={card?.name === "failed" || cardReturn === "cancelled" ? "card" : saved.method ?? "usdc"}
        test={saved.test}
        notice={notice}
      />
      {help}
    </div>
  );
}
