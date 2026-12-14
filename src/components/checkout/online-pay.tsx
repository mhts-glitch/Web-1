"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { CreditCard, Loader2, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { COMPANY } from "@/lib/constants";
import { reportPaymentEvent, savePayment } from "@/lib/pay-client";
import { PaymentTips } from "@/components/checkout/payment-tips";

// Privy's SDK loads only when the buyer opens the USDC option.
const UsdcPay = dynamic(() => import("@/components/checkout/usdc-pay").then((module) => module.UsdcPay), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/[0.02]" />
});

const usd = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });

/**
 * Online payment for an order: card (Paystack) and USDC (Privy), each a tap
 * away from the other, so a buyer whose bank declines one can finish with the
 * other without starting over.
 */
export function OnlinePay(props: {
  reference: string;
  usdcToken?: string;
  card: boolean;
  email?: string;
  amountUsd?: number;
  initial: "card" | "usdc";
  test?: boolean;
  notice?: React.ReactNode;
}) {
  const hasUsdc = Boolean(props.usdcToken);
  const [method, setMethod] = useState<"card" | "usdc">(props.initial === "usdc" && hasUsdc ? "usdc" : props.card ? "card" : "usdc");
  const both = hasUsdc && props.card;

  return (
    <div className="grid gap-3">
      {props.test ? (
        <p className="rounded-xl border border-sky-400/25 bg-sky-400/[0.06] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-sky-100/80">
          Admin test mode: card payments use Paystack test cards and USDC uses the Base Sepolia test network. No real money moves, and
          this order is marked as a test so it is never shipped.
        </p>
      ) : null}
      {props.notice}
      {both ? (
        <div role="tablist" aria-label="How to pay" className="grid grid-cols-2 gap-2">
          {(["card", "usdc"] as const).map((entry) => (
            <button
              key={entry}
              role="tab"
              type="button"
              aria-selected={method === entry}
              onClick={() => setMethod(entry)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] transition-colors ${method === entry ? "border-champagne/50 bg-champagne/[0.08] text-ivory" : "border-white/10 text-ivory/55 hover:text-ivory"}`}
            >
              {entry === "card" ? <CreditCard className="size-4" /> : <Wallet className="size-4" />}
              {entry === "card" ? "Card or Apple Pay" : "USDC (more options)"}
            </button>
          ))}
        </div>
      ) : null}
      {method === "card" && props.card ? (
        <CardPay
          reference={props.reference}
          email={props.email}
          amountUsd={props.amountUsd}
          onUseUsdc={hasUsdc ? () => setMethod("usdc") : undefined}
        />
      ) : props.usdcToken ? (
        <UsdcPay
          reference={props.reference}
          token={props.usdcToken}
          email={props.email}
          onPayByCard={props.card ? () => setMethod("card") : undefined}
        />
      ) : null}
    </div>
  );
}

/** Sends the buyer to Paystack's secure card page; they come back to /pay/<reference>. */
export function CardPay({ reference, email: initialEmail, amountUsd, onUseUsdc, error }: {
  reference: string;
  email?: string;
  amountUsd?: number;
  onUseUsdc?: () => void;
  error?: string;
}) {
  const [email, setEmail] = useState(initialEmail ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(error ?? null);
  const amount = amountUsd ? usd(amountUsd) : "";

  async function start() {
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setMessage("Enter your email address. Your receipt is sent there.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/payments/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", reference, email })
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
      if (!data?.ok || !data.url) throw new Error(data?.error ?? "Card payment is unavailable right now.");
      savePayment(reference, { email, card: true, method: "card" });
      window.location.assign(data.url);
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : String(failure);
      reportPaymentEvent({ reference, method: "card", stage: "checkout", outcome: "failed", provider: "paystack", reason });
      setMessage(reason);
      setBusy(false);
    }
  }

  const help = `${COMPANY.whatsappBase}?text=${encodeURIComponent(`Hello, I am trying to pay order ${reference} by card and need help.`)}`;

  return (
    <div className="rounded-2xl border border-champagne/25 bg-champagne/[0.04] p-5">
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-champagne">
        <CreditCard className="size-3.5" /> Pay now by card
      </p>
      <p className="mt-3 text-[13px] leading-relaxed text-ivory/65">
        {amount ? <>Total: <span className="text-ivory">{amount}</span>. </> : null}
        Visa, Mastercard, American Express or Apple Pay, on Paystack&apos;s secure checkout. You return here when it is done.
      </p>
      <div className="mt-4">
        <Label htmlFor={`card-email-${reference}`}>Email for your receipt</Label>
        <Input
          id={`card-email-${reference}`}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          className="mt-2"
          placeholder="you@example.com"
        />
      </div>
      {message ? (
        <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-100/80">
          {message}
          <span className="mt-1 block text-ivory/50">
            Try a different card (a debit card works best) or Apple Pay{onUseUsdc ? ", pay with USDC instead" : ""}, or{" "}
            <a href={help} target="_blank" rel="noopener noreferrer" className="text-champagne hover:text-champagne-light">
              message us on WhatsApp
            </a>
            . Your order stays reserved.
          </span>
        </div>
      ) : null}
      <Button type="button" variant="gold" className="mt-4 w-full" disabled={busy} onClick={() => void start()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : amount ? `Pay ${amount} by card` : "Pay by card"}
      </Button>
      {onUseUsdc ? (
        <button type="button" onClick={onUseUsdc} className="mt-3 w-full text-center text-[12px] text-champagne/85 hover:text-champagne">
          Card declined? Pay with USDC instead (Google Pay, bank transfer and more)
        </button>
      ) : null}
      <PaymentTips amount={amount} card />
      <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-ivory/40">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-champagne/70" />
        Your card details go only to Paystack, never to us. Your order is marked paid only when Paystack confirms the payment.
      </p>
    </div>
  );
}
