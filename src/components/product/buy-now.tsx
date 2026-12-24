"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { setPayTestModeAction } from "@/app/admin/payments/actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { track } from "@/lib/analytics-client";
import { FALLBACK_COUNTRY } from "@/lib/constants";
import { isAfricanTimeZone } from "@/lib/geo";
import { readOrderResponse } from "@/lib/orders-response";
import { openStripeCheckout, savePayment } from "@/lib/pay-client";
import type { PurchaseType } from "@/lib/types";
import { CARD_METHOD_NAME } from "@/lib/usdc-shared";
import { useRegion } from "@/store/region";

/** What the server allows for this visitor (see the product page). */
export type BuyNowAccess = {
  /** Stripe is open to this visitor's location, or to an admin in test mode. */
  card: boolean;
  test: boolean;
  /** Where the visitor is, by IP, when that is outside Africa. */
  detectedCountry: string | null;
  user: { fullName: string; email: string; phone: string | null } | null;
  /** Set only for admins, who are told why the button is hidden. */
  admin: { liveOn: boolean } | null;
};

export const NO_BUY_NOW: BuyNowAccess = { card: false, test: false, detectedCountry: null, user: null, admin: null };

type Props = {
  access: BuyNowAccess;
  productName: string;
  item: {
    productId: string;
    variantId: string;
    quantity: number;
    installment?: { depositPercent: number; months: number };
    tradeIn?: { model: string; estimatedCreditUsdCents: number };
  } | null;
  inStock: boolean;
  purchaseType: PurchaseType;
  /** The full order value, for display. The server prices the order again. */
  total: { label: string; local: number; usdCents: number };
  /** Installments only: the deposit due today, shown on the button. The server recomputes it exactly. */
  dueNowLabel?: string;
  onOrdered?: () => void;
};

/** True when Buy now is shown. The server checks the location again before taking money. */
export function useBuyNowOpen(access: BuyNowAccess) {
  const { country } = useRegion();
  const [africanClock, setAfricanClock] = useState(false);
  useEffect(() => setAfricanClock(isAfricanTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone)), []);
  const located = access.card && (access.test || !africanClock);
  return { located, open: located && (access.test || country.code === FALLBACK_COUNTRY) };
}

/** Pay for this device on Stripe straight from its page, without going through the bag. */
export function BuyNow({ access, productName, item, inStock, purchaseType, total, dueNowLabel, onOrdered }: Props) {
  const { country, city, currency, setCountry } = useRegion();
  const { located, open } = useBuyNowOpen(access);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; reference?: string } | null>(null);
  const [form, setForm] = useState({
    fullName: access.user?.fullName ?? "",
    email: access.user?.email ?? "",
    phone: access.user?.phone ?? ""
  });
  // Trying again after an error pays the same order instead of making another.
  const placed = useRef<{ key: string; reference: string } | null>(null);

  // Coming back from Stripe with the browser's Back button restores this page as it was left.
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => event.persisted && setBusy(false);
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  if (!open) {
    if (located && access.detectedCountry) {
      return (
        <button
          type="button"
          onClick={() => setCountry(FALLBACK_COUNTRY)}
          className="w-full rounded-2xl border border-champagne/25 bg-champagne/[0.06] p-4 text-left text-[12.5px] leading-relaxed text-champagne-light"
        >
          You are in {access.detectedCountry}. Tap here for delivery outside Africa and to pay online now.
        </button>
      );
    }
    return access.admin ? <AdminNote test={access.test} liveOn={access.admin.liveOn} /> : null;
  }

  // Full, trade-in and installment orders can all pay on Stripe: trade-in is
  // charged net of its estimated credit and installments charge the deposit
  // today (the server computes both again — labels here are display only).
  const payLabel =
    purchaseType === "installment" ? `Pay deposit ${dueNowLabel ?? total.label}` : `Pay ${total.label}`;
  const optionNote =
    purchaseType === "installment"
      ? "Deposit today on Stripe's secure page; the balance follows your installment schedule after approval. Import duty is included."
      : purchaseType === "trade-in"
        ? "Pay online now on Stripe's secure page. Your trade-in credit is confirmed after inspection before dispatch. Import duty is included."
        : "Card, Apple Pay, Google Pay and more, on Stripe's secure page. Import duty is included.";

  async function placeOrder(): Promise<string> {
    if (!item) throw new Error("Choose a configuration first.");
    const body = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      countryCode: country.code,
      // The buyer types the delivery address on Stripe; it replaces this when they pay.
      city: city || country.cities[0] || "Given at payment",
      address: "",
      notes: `Buy now: ${productName}`,
      paymentMethod: CARD_METHOD_NAME,
      items: [
        {
          ...item,
          purchaseType,
          installment: purchaseType === "installment" ? (item.installment ?? { depositPercent: 40, months: 6 }) : undefined,
          tradeIn: purchaseType === "trade-in" ? item.tradeIn : undefined
        }
      ]
    };
    const key = JSON.stringify(body);
    if (placed.current?.key === key) return placed.current.reference;

    const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: key });
    const outcome = readOrderResponse(response, await response.json().catch(() => null), {
      totalLocal: total.local,
      totalUsdCents: total.usdCents,
      currency
    });
    if (!outcome.ok) throw new Error(outcome.error ?? "We could not place that order. Please try again.");
    const { order } = outcome;
    placed.current = { key, reference: order.reference };
    savePayment(order.reference, { token: order.usdcToken, email: body.email, card: true, method: "card", test: order.online?.test });
    track({ name: "order_created", valueUsdCents: order.totalUsdCents, metadata: { reference: order.reference } });
    onOrdered?.();
    return order.reference;
  }

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    let reference: string | undefined;
    try {
      reference = await placeOrder();
      window.location.assign(await openStripeCheckout(reference, form.email.trim()));
    } catch (error) {
      setProblem({ message: error instanceof Error ? error.message : "Something went wrong. Please try again.", reference });
      setBusy(false);
    }
  }

  const testNote = access.test ? (
    <p className="rounded-xl border border-sky-400/25 bg-sky-400/[0.06] px-3.5 py-2.5 text-[12px] leading-relaxed text-sky-100/85">
      Test mode: pay with card 4242 4242 4242 4242, any future date and any CVC. No real money moves.{" "}
      {access.admin && !access.admin.liveOn ? "Buyers do not see this button yet. " : ""}
      <Link href="/admin/payments" className="underline underline-offset-4">
        Payment settings
      </Link>
    </p>
  ) : null;

  if (!expanded) {
    return (
      <div className="space-y-3">
        <Button
          size="lg"
          variant="gold"
          className="w-full"
          onClick={() => {
            if (!inStock) return void toast.error("That configuration is on waitlist. Set an alert below and we will notify you.");
            setExpanded(true);
            track({ name: "checkout_started", valueUsdCents: total.usdCents });
          }}
        >
          <CreditCard className="size-4" /> {purchaseType === "installment" ? `Pay deposit · ${dueNowLabel ?? total.label}` : `Buy now · ${total.label}`}
        </Button>
        <p className="text-center text-[11.5px] leading-relaxed text-ivory/50">{optionNote}</p>
        {testNote}
      </div>
    );
  }

  return (
    <form onSubmit={pay} className="space-y-4 rounded-2xl border border-champagne/25 bg-champagne/[0.04] p-4">
      <div>
        <Label htmlFor="buy-name">Full name</Label>
        <Input
          id="buy-name"
          value={form.fullName}
          onChange={(event) => setForm({ ...form, fullName: event.target.value })}
          autoComplete="name"
          minLength={2}
          required
          autoFocus
          className="mt-2"
        />
      </div>
      <div>
        <Label htmlFor="buy-email">Email for your receipt</Label>
        <Input
          id="buy-email"
          type="email"
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          autoComplete="email"
          required
          className="mt-2"
        />
      </div>
      <div>
        <Label htmlFor="buy-phone">Phone, with country code</Label>
        <Input
          id="buy-phone"
          type="tel"
          inputMode="tel"
          value={form.phone}
          onChange={(event) => setForm({ ...form, phone: event.target.value })}
          autoComplete="tel"
          minLength={7}
          required
          placeholder="+44 …"
          className="mt-2"
        />
      </div>
      {problem ? (
        <div role="alert" className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-amber-100/85">
          {problem.message}
          {problem.reference ? <span className="mt-1 block text-ivory/55">Order {problem.reference} is saved. Trying again will not create another.</span> : null}
        </div>
      ) : null}
      {testNote}
      <div className="flex gap-3">
        <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => setExpanded(false)}>
          Back
        </Button>
        <Button type="submit" size="lg" variant="gold" className="flex-1" disabled={busy || !item}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy ? "Opening Stripe" : payLabel}
        </Button>
      </div>
      <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-ivory/50">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-champagne/70" />
        <span>
          You enter your delivery address and payment details on Stripe.{" "}
          <Link href="/refunds" className="text-champagne/85 hover:text-champagne">
            Refunds within 3 days of delivery
          </Link>
          .
        </span>
      </p>
    </form>
  );
}

/** Shown to admins only: why Buy now is hidden, and one tap to try it. */
function AdminNote({ test, liveOn }: { test: boolean; liveOn: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function turnOn() {
    setBusy(true);
    try {
      await setPayTestModeAction(true);
      router.refresh();
    } catch {
      toast.error("Could not turn test mode on. Reload the page and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-sky-400/25 bg-sky-400/[0.06] p-4 text-[12.5px] leading-relaxed text-sky-100/85">
      <p className="font-medium text-sky-100">Only admins see this note</p>
      <p className="mt-1">
        {test
          ? "Test mode is on, but the Stripe test key is missing. Add STRIPE_TEST_SECRET_KEY in Vercel, then redeploy."
          : liveOn
            ? "Buyers outside Africa see a Buy now button here. It is hidden for you because your connection or phone clock is in Africa. Test mode shows it anywhere."
            : "Real payments are off, so buyers do not see the Buy now button here yet. Turn on test mode to see it and pay with a test card."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {test ? null : (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void turnOn()}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null} Turn on test mode
          </Button>
        )}
        <Link href="/admin/payments" className="underline underline-offset-4">
          Payment settings
        </Link>
      </div>
    </div>
  );
}
