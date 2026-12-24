"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowRight, Check, Gift, Loader2, ShieldCheck, Trash2, Truck } from "lucide-react";
import { useCartStore } from "@/store/cart";
import { usePromotions } from "@/store/promotions";
import { useRegion } from "@/store/region";
import { getVariantById } from "@/lib/data/catalog";
import { calculateInstallment, formatMoney } from "@/lib/currency";
import { readOrderResponse, type OrderConfirmation } from "@/lib/orders-response";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { COMPANY, COUNTRIES, FALLBACK_COUNTRY, LOGISTICS, courierFor } from "@/lib/constants";
import { Confetti } from "@/components/order/confetti";
import { OrderProgress } from "@/components/order/order-progress";
import { ContactChannels } from "@/components/checkout/contact-channels";
import { track } from "@/lib/analytics-client";
import { cn } from "@/lib/utils";
import {
  CARD_METHOD_ID,
  CARD_METHOD_INSTRUCTIONS,
  CARD_METHOD_NAME,
  USDC_METHOD_ID,
  USDC_METHOD_INSTRUCTIONS,
  USDC_METHOD_NAME
} from "@/lib/usdc-shared";
import { savePayment } from "@/lib/pay-client";
import { OnlinePay } from "@/components/checkout/online-pay";

type Stage = "bag" | "details" | "reserved";

export function CheckoutFlow({
  user,
  payOptions = { usdc: false, card: false, test: false },
  detectedCountry = null
}: {
  user: { fullName: string; email: string; phone: string | null } | null;
  /** Online payment the server allows here: visitors outside Africa, or an admin in test mode. */
  payOptions?: { usdc: boolean; card: boolean; test: boolean };
  /** Where the visitor is, by IP, when that is outside Africa. */
  detectedCountry?: string | null;
}) {
  const cart = useCartStore();
  const { country, city, currency, rates, markupBps, price, convert, setCountry, setCity } = useRegion();
  const promos = usePromotions();
  const [stage, setStage] = useState<Stage>("bag");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<OrderConfirmation | null>(null);
  const [form, setForm] = useState({
    fullName: user?.fullName ?? "",
    phone: user?.phone ?? "",
    email: user?.email ?? "",
    city: city || country.cities[0] || "",
    address: "",
    notes: "",
    paymentMethod: country.paymentMethods[0]?.id ?? ""
  });

  useEffect(() => {
    setForm((prev) => ({ ...prev, city: prev.city || country.cities[0] || "" }));
  }, [country]);

  const lines = useMemo(
    () =>
      cart.items
        .map((item) => {
          const found = getVariantById(item.variantId);
          if (!found) return null;
          return { ...item, ...found };
        })
        .filter((line): line is NonNullable<typeof line> => Boolean(line)),
    [cart.items]
  );

  // Display mirror of the server's pricing: best promotion per device, then the bulk tier.
  const discount = promos.cart(
    lines.map((line) => ({
      slug: line.product.slug,
      brand: line.product.brand,
      listUnitUsdCents: line.variant.priceUsdCents,
      quantity: line.quantity
    }))
  );
  const unitFor = (index: number, fallback: number) => discount.lines[index]?.unitUsdCents ?? fallback;
  // Online payment: visitors outside Africa buying for delivery abroad (or an
  // admin testing). Card (Stripe) covers full, trade-in and installment orders
  // (deposit due today); USDC settles the full total, so it stays outright-only.
  const abroadForOnline = (payOptions.test || country.code === FALLBACK_COUNTRY) && cart.items.length > 0;
  const offerCard = payOptions.card && abroadForOnline;
  const offerUsdc = payOptions.usdc && abroadForOnline && cart.items.every((item) => item.purchaseType === "full");
  // What Stripe charges today: installment lines contribute only their deposit
  // share, trade-in lines their gross minus the estimated credit, the rest in
  // full, plus delivery. The server recomputes this exactly; this is display.
  const tradeInCreditUsd = lines.reduce(
    (sum, line) => sum + (line.purchaseType === "trade-in" ? Math.max(0, line.tradeIn?.estimatedCreditUsdCents ?? 0) : 0),
    0
  );
  const dueNowUsd =
    lines.reduce((sum, line, index) => {
      const gross = unitFor(index, line.variant.priceUsdCents) * line.quantity;
      if (line.purchaseType === "installment" && line.installment) {
        const percent = Math.min(90, Math.max(10, Math.round(line.installment.depositPercent)));
        return sum + Math.round((gross * percent) / 100);
      }
      if (line.purchaseType === "trade-in") return sum + Math.max(0, gross - Math.max(0, line.tradeIn?.estimatedCreditUsdCents ?? 0));
      return sum + gross;
    }, 0) + country.shippingUsdCents;
  const hasInstallment = lines.some((line) => line.purchaseType === "installment");
  const hasTradeIn = lines.some((line) => line.purchaseType === "trade-in");
  const paymentMethods = [
    ...(offerCard ? [{ id: CARD_METHOD_ID, name: CARD_METHOD_NAME, instructions: CARD_METHOD_INSTRUCTIONS }] : []),
    ...(offerUsdc ? [{ id: USDC_METHOD_ID, name: USDC_METHOD_NAME, instructions: USDC_METHOD_INSTRUCTIONS }] : []),
    ...country.paymentMethods
  ];
  const payingUsdc = form.paymentMethod === USDC_METHOD_ID;
  const payingCard = form.paymentMethod === CARD_METHOD_ID;
  const payingOnline = payingUsdc || payingCard;
  const defaultMethod = offerCard ? CARD_METHOD_ID : country.paymentMethods[0]?.id ?? "";
  // Start visitors abroad on online payment, and follow the region when it changes.
  useEffect(() => {
    setForm((prev) => ({ ...prev, paymentMethod: defaultMethod }));
  }, [defaultMethod, country]);
  // Drop an online choice if it stops applying (region or bag changed).
  useEffect(() => {
    if ((payingUsdc && !offerUsdc) || (payingCard && !offerCard)) {
      setForm((prev) => ({ ...prev, paymentMethod: country.paymentMethods[0]?.id ?? "" }));
    }
  }, [payingUsdc, offerUsdc, payingCard, offerCard, country]);
  const listSubtotalUsd = discount.listSubtotalUsdCents;
  const subtotalUsd = discount.discountedSubtotalUsdCents;
  const totalUsd = subtotalUsd + country.shippingUsdCents;
  const totalLocal = convert(totalUsd);

  async function submitOrder() {
    if (!form.fullName || !form.phone || !form.city) {
      toast.error("Please complete your name, phone, and city.");
      return;
    }
    if (payingCard && !/^\S+@\S+\.\S+$/.test(form.email)) {
      toast.error("Please enter your email address to pay online. Your receipt is sent there.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          phone: form.phone,
          email: form.email || "",
          countryCode: country.code,
          city: form.city,
          address: form.address,
          notes: form.notes,
          paymentMethod: paymentMethods.find((method) => method.id === form.paymentMethod)?.name ?? form.paymentMethod,
          items: cart.items.map(({ productId, variantId, quantity, purchaseType, installment, tradeIn }) => ({
            productId,
            variantId,
            quantity,
            purchaseType,
            installment,
            tradeIn
          }))
        })
      });
      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        // A proxy or platform error page is not JSON; the status check below reports it.
      }
      const outcome = readOrderResponse(response, body, { totalLocal, totalUsdCents: totalUsd, currency });
      if (!outcome.ok) {
        throw new Error(outcome.error ?? "Order could not be created");
      }
      if (outcome.order.online) {
        savePayment(outcome.order.reference, {
          token: outcome.order.usdcToken,
          email: form.email || undefined,
          card: outcome.order.online.card,
          method: outcome.order.online.method,
          test: outcome.order.online.test
        });
      }
      setResult(outcome.order);
      if (discount.bonusDiscountUsdCents > 0) promos.setBonus(null); // single-use
      setStage("reserved");
      track({ name: "order_created", valueUsdCents: outcome.order.totalUsdCents, metadata: { reference: outcome.order.reference } });
      cart.clear();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try WhatsApp.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div className="mx-auto max-w-2xl">
        <Confetti />
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="surface p-7 sm:p-10">
          <motion.span
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }}
            className="grid size-12 place-items-center rounded-full bg-emerald-400/15 text-emerald-300 shadow-[0_0_0_8px_rgba(52,211,153,0.08)]"
          >
            <Check className="size-6" />
          </motion.span>
          <p className="eyebrow mt-6">Order intent reserved</p>
          <h1 className="display mt-3 text-[clamp(1.8rem,4vw,2.6rem)]">Reference {result.reference}</h1>
          <p className="mt-4 text-[14px] leading-relaxed text-ivory/55">
            {result.online
              ? "Your configuration and price are now saved. Complete your payment below; we then confirm delivery with you on WhatsApp."
              : "Your configuration and price are now saved. Nothing has been charged. Send the summary to our team on WhatsApp to confirm payment instructions and delivery — or call us directly."}
          </p>
          {result.online ? (
            <div className="mt-6">
              <OnlinePay
                reference={result.reference}
                usdcToken={result.usdcToken}
                card={result.online.card}
                email={form.email || undefined}
                amountUsd={
                  payingCard && (hasInstallment || hasTradeIn)
                    ? result.currency === "USD"
                      ? convert(dueNowUsd)
                      : dueNowUsd / 100
                    : result.currency === "USD"
                      ? result.totalLocal
                      : result.totalUsdCents / 100
                }
                initial={result.online.method}
                test={result.online.test}
              />
              <p className="mt-2 text-[11px] text-ivory/35">
                You can also finish later at{" "}
                <Link href={`/pay/${result.reference}`} className="text-champagne/80 hover:text-champagne">
                  mahanditech.co.ke/pay/{result.reference}
                </Link>{" "}
                on this device.
              </p>
            </div>
          ) : null}

          <div className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-[13px]">
            <div className="flex justify-between">
              <span className="text-ivory/40">Total</span>
              <span className="text-ivory">{formatMoney(result.totalLocal, result.currency as never)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ivory/40">USD equivalent</span>
              <span className="text-ivory/70">${(result.totalUsdCents / 100).toLocaleString()}</span>
            </div>
          </div>

          <div className="mt-6 grid gap-2 rounded-2xl border border-champagne/20 bg-champagne/[0.04] p-4 text-[12px] text-ivory/60">
            <p className="flex items-start gap-2">
              <Truck className="mt-0.5 size-3.5 shrink-0 text-champagne" />
              {LOGISTICS.freeDelivery ? "Free express delivery" : "Express delivery"} via {LOGISTICS.courierLabel} ·{" "}
              {country.deliveryEta}
            </p>
            <p className="flex items-start gap-2">
              <Gift className="mt-0.5 size-3.5 shrink-0 text-champagne" />
              {LOGISTICS.giftsLabel} — included free with this order.
            </p>
            {LOGISTICS.freeDelivery ? (
              <p className="text-[11px] text-ivory/35">Offer applied automatically. No delivery charge was added to your total.</p>
            ) : null}
          </div>

          <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <p className="mb-4 text-[11px] uppercase tracking-[0.18em] text-ivory/35">What happens next</p>
            <OrderProgress status="pending-contact" />
          </div>

          <div className="mt-7">
            <ContactChannels
              message={result.whatsappText}
              subject={`Order ${result.reference} — MAHANDI TECH SUPPLIERS`}
              label="Send order on WhatsApp"
            />
          </div>

          <div className="mt-6 flex flex-wrap gap-4 text-[12px] text-ivory/40">
            <Link href={`/track?ref=${result.reference}`} className="text-champagne hover:text-champagne-light">
              Track this order
            </Link>
            <Link href="/shop" className="hover:text-ivory/70">Continue shopping</Link>
            {user ? null : <Link href="/register" className="hover:text-ivory/70">Create an account to follow updates</Link>}
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-4 text-[11.5px] leading-relaxed text-amber-100/70">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            {result.online
              ? `Pay only through the button above. We never ask you to send crypto to an address by WhatsApp, email or phone. Questions: ${COMPANY.phoneDisplay}.`
              : `Only pay after our team confirms the recipient details on ${COMPANY.phoneDisplay}. We never ask for your PIN or OTP.`}
          </div>
        </motion.div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="eyebrow">Bag</p>
        <h1 className="display mt-3 text-3xl">Your bag is empty.</h1>
        <p className="mt-3 text-[14px] text-ivory/50">Choose a device and it will appear here, priced in {currency}.</p>
        <Button asChild className="mt-7" variant="primary">
          <Link href="/shop">Explore the collection</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          {(["bag", "details"] as Stage[]).map((entry, index) => (
            <div key={entry} className="flex items-center gap-3">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full border text-[11px]",
                  stage === entry ? "border-champagne bg-champagne text-ink" : "border-white/20 text-ivory/40"
                )}
              >
                {index + 1}
              </span>
              <span className={cn("text-[12.5px] capitalize", stage === entry ? "text-ivory" : "text-ivory/40")}>{entry}</span>
              {index === 0 ? <span className="h-px w-8 bg-white/15" /> : null}
            </div>
          ))}
        </div>

        {stage === "bag" ? (
          <div className="space-y-3">
            {lines.map((line) => {
              const plan =
                line.purchaseType === "installment" && line.installment
                  ? calculateInstallment({
                      priceUsdCents: unitFor(lines.indexOf(line), line.variant.priceUsdCents),
                      depositPercent: line.installment.depositPercent,
                      months: line.installment.months,
                      annualAdminRateBps: 800
                    })
                  : null;
              return (
                <div key={line.variantId} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.025] p-3.5">
                  <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-white/[0.04]">
                    <Image src={line.product.image} alt={line.product.name} fill sizes="96px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-ivory">{line.product.name}</p>
                        <p className="mt-0.5 truncate text-[11.5px] text-ivory/40">
                          {line.variant.storage} · {line.variant.color} ·{" "}
                          {line.variant.condition === "brand-new" ? "New" : "Certified"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => cart.remove(line.variantId)}
                        aria-label={`Remove ${line.product.name}`}
                        className="text-ivory/30 transition-colors hover:text-red-300"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-full border border-white/12">
                        <button
                          type="button"
                          onClick={() => cart.setQuantity(line.variantId, line.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="grid size-7 place-items-center text-ivory/50"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-[12px]">{line.quantity}</span>
                        <button
                          type="button"
                          onClick={() => cart.setQuantity(line.variantId, line.quantity + 1)}
                          aria-label="Increase quantity"
                          className="grid size-7 place-items-center text-ivory/50"
                        >
                          +
                        </button>
                      </div>
                      <div className="text-right">
                        <p className="text-[13.5px] text-ivory/85">
                          {price(unitFor(lines.indexOf(line), line.variant.priceUsdCents) * line.quantity)}
                        </p>
                        {unitFor(lines.indexOf(line), line.variant.priceUsdCents) < line.variant.priceUsdCents ? (
                          <p className="text-[11px] text-ivory/35 line-through">{price(line.variant.priceUsdCents * line.quantity)}</p>
                        ) : null}
                      </div>
                    </div>
                    {plan ? (
                      <p className="mt-2 text-[11px] text-champagne/80">
                        Deposit {formatMoney(convert(plan.deposit * 100), currency)} · {line.installment?.months} ×{" "}
                        {formatMoney(convert(plan.monthly * 100), currency)}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}

            {discount.nextTier ? (
              <div className="flex items-center gap-3 rounded-2xl border border-champagne/25 bg-champagne/[0.06] p-4 text-[12.5px] text-champagne-light">
                <Gift className="size-4 shrink-0" />
                <span>
                  Add {discount.nextTier.minQuantity - discount.quantity} more device
                  {discount.nextTier.minQuantity - discount.quantity === 1 ? "" : "s"} to unlock an extra{" "}
                  <strong>{discount.nextTier.percent}% bulk discount</strong>.
                </span>
              </div>
            ) : null}

            <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label>Delivering to</Label>
                  <select
                    value={country.code}
                    onChange={(event) => setCountry(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-white/12 bg-graphite px-3 py-2.5 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
                  >
                    {COUNTRIES.map((entry) => (
                      <option key={entry.code} value={entry.code}>
                        {entry.flag} {entry.name} · {entry.currency}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="max-w-[45%] text-right text-[11.5px] leading-relaxed text-ivory/40">
                  {country.deliveryEta}
                  <br />
                  {country.shippingUsdCents === 0 ? (
                    <span className="text-emerald-300/80">Free delivery · {courierFor(country.code)}</span>
                  ) : (
                    `Delivery ${price(country.shippingUsdCents)}`
                  )}
                </div>
              </div>
            </div>

            {detectedCountry && country.code !== FALLBACK_COUNTRY ? (
              <button
                type="button"
                onClick={() => setCountry(FALLBACK_COUNTRY)}
                className="w-full rounded-2xl border border-champagne/25 bg-champagne/[0.06] p-4 text-left text-[12.5px] leading-relaxed text-champagne-light"
              >
                You are in {detectedCountry}. Tap here for delivery outside Africa, priced in US dollars.
              </button>
            ) : null}

            <Button
              size="lg"
              variant="primary"
              className="w-full"
              onClick={() => {
                setStage("details");
                track({ name: "checkout_started", valueUsdCents: totalUsd });
              }}
            >
              Continue to details <ArrowRight className="size-4" />
            </Button>
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void submitOrder();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={form.fullName}
                  onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                  autoComplete="name"
                  required
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="phone">WhatsApp number</Label>
                <Input
                  id="phone"
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  autoComplete="tel"
                  inputMode="tel"
                  required
                  className="mt-2"
                  placeholder="+254 7…"
                />
              </div>
              <div>
                <Label htmlFor="email">Email {payingCard ? "(for your receipt)" : "(optional)"}</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  autoComplete="email"
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="city">City</Label>
                {country.cities.length > 0 ? (
                  <select
                    id="city"
                    value={form.city}
                    onChange={(event) => {
                      setForm({ ...form, city: event.target.value });
                      setCity(event.target.value);
                    }}
                    className="mt-2 h-12 w-full rounded-2xl border border-white/12 bg-graphite px-3 text-[14px] text-ivory focus:border-champagne/50 focus:outline-none"
                  >
                    {country.cities.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id="city"
                    value={form.city}
                    onChange={(event) => setForm({ ...form, city: event.target.value })}
                    className="mt-2"
                    required
                  />
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="address">Delivery area / landmark {country.code === "KE" ? "" : "(optional)"}</Label>
              <Input
                id="address"
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
                className="mt-2"
                placeholder="e.g. Nyali, near City Mall"
              />
            </div>

            <div>
              <Label>Payment method</Label>
              {hasInstallment || hasTradeIn ? (
                <p className="mt-2 rounded-xl border border-champagne/25 bg-champagne/[0.05] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-champagne/90">
                  {hasInstallment
                    ? `Online, Stripe charges only today's deposit (${formatMoney(convert(dueNowUsd), currency)} of the ${formatMoney(totalLocal, currency)} total). The balance follows your installment schedule after approval.`
                    : ""}
                  {hasInstallment && hasTradeIn ? " " : ""}
                  {hasTradeIn
                    ? `Trade-in: ${formatMoney(convert(tradeInCreditUsd), currency)} estimated credit is deducted online; a final value is confirmed after inspection before dispatch.`
                    : ""}
                  {offerUsdc ? "" : " USDC is available for outright purchases."}
                </p>
              ) : null}
              <div className="mt-2 grid gap-2">
                {paymentMethods.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setForm({ ...form, paymentMethod: method.id })}
                    className={cn(
                      "rounded-xl border px-4 py-3 text-left transition-colors",
                      form.paymentMethod === method.id ? "border-champagne/50 bg-champagne/[0.07]" : "border-white/10"
                    )}
                  >
                    <span className="block text-[13px] text-ivory">{method.name}</span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-ivory/40">{method.instructions}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="notes">Notes for our team (optional)</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                className="mt-2"
                placeholder="Preferred delivery time, alternate number, or anything we should know."
              />
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-[11.5px] leading-relaxed text-ivory/45">
              {country.customsNote}{" "}
              {payingOnline
                ? `You pay ${payingCard ? "on Stripe's secure page" : "in USDC"} right after your order is reserved.${offerCard && offerUsdc ? " If your bank declines, you can switch to the other way to pay without starting over." : ""}`
                : "Nothing is charged now. You will receive verified payment instructions from our team after submission."}{" "}
              <Link href="/refunds" className="text-champagne/85 hover:text-champagne">
                Refunds within 3 days of delivery
              </Link>
              .
            </div>

            <div className="flex gap-3">
              <Button type="button" variant="outline" size="lg" onClick={() => setStage("bag")}>
                Back
              </Button>
              <Button type="submit" size="lg" variant="gold" className="flex-1" disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                Reserve order — {formatMoney(totalLocal, currency)}
              </Button>
            </div>
          </form>
        )}
      </div>

      <aside className="lg:sticky lg:top-[calc(96px+var(--promo-h,0px))] lg:self-start">
        <div className="surface p-6">
          <p className="text-[10.5px] uppercase tracking-[0.22em] text-ivory/35">Order summary</p>
          <div className="mt-5 space-y-3 text-[13px]">
            <div className="flex justify-between">
              <span className="text-ivory/45">Devices</span>
              <span>{formatMoney(convert(listSubtotalUsd), currency)}</span>
            </div>
            {discount.promoSavingsUsdCents > 0 ? (
              <div className="flex justify-between text-emerald-300/90">
                <span>Sale savings</span>
                <span>−{formatMoney(convert(discount.promoSavingsUsdCents), currency)}</span>
              </div>
            ) : null}
            {discount.bulkDiscountUsdCents > 0 && discount.bulkTier ? (
              <div className="flex justify-between text-emerald-300/90">
                <span>Bulk discount ({discount.bulkTier.percent}%)</span>
                <span>−{formatMoney(convert(discount.bulkDiscountUsdCents), currency)}</span>
              </div>
            ) : null}
            {discount.bonusDiscountUsdCents > 0 ? (
              <div className="flex justify-between text-emerald-200/80">
                <span>Lucky spin bonus ({discount.bonusPercent}%)</span>
                <span>−{formatMoney(convert(discount.bonusDiscountUsdCents), currency)}</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-ivory/45">Delivery</span>
              <span>{country.shippingUsdCents === 0 ? "Included" : formatMoney(convert(country.shippingUsdCents), currency)}</span>
            </div>
            <div className="flex justify-between text-ivory/45">
              <span>Currency</span>
              <Badge variant="muted">{currency}</Badge>
            </div>
            <div className="flex items-baseline justify-between border-t border-white/10 pt-4">
              <span className="text-ivory/60">Total</span>
              <div className="text-right">
                <p className="text-[19px] font-medium text-ivory">{formatMoney(totalLocal, currency)}</p>
                <p className="text-[11px] text-ivory/35">
                  ${(totalUsd / 100).toLocaleString()} USD · rate {rates[currency]?.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-5 space-y-2 border-t border-white/8 pt-4 text-[11px] text-ivory/35">
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-champagne" /> Server-verified pricing at checkout
            </p>
            <p className="flex items-center gap-2">
              <Check className="size-3.5 text-champagne" /> {markupBps ? `Includes ${(markupBps / 100).toFixed(2)}% FX margin` : "No hidden FX margin"}
            </p>
            <p className="flex items-center gap-2">
              <Truck className="size-3.5 text-champagne" /> {country.deliveryEta}
            </p>
            <p className="flex items-center gap-2">
              <Gift className="size-3.5 text-champagne" /> {LOGISTICS.giftsLabel}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}