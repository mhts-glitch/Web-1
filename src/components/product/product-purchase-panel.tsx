"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Gift, Minus, Plus, ShieldCheck, Truck } from "lucide-react";
import type { CatalogProduct, Condition, ProductVariant, PurchaseType } from "@/lib/types";
import { useRegion } from "@/store/region";
import { usePromotions } from "@/store/promotions";
import { InlineCountdown } from "@/components/marketing/countdown";
import { useCartStore } from "@/store/cart";
import { flyToBag } from "@/lib/motion-fx";
import { getColorImage } from "@/lib/data/catalog";
import { calculateInstallment, formatMoney } from "@/lib/currency";
import { readOrderResponse, reserveOrderPayload } from "@/lib/orders-response";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics-client";
import { LOGISTICS } from "@/lib/constants";
import { buildProductEnquiryMessage, whatsappUrl } from "@/lib/whatsapp";
import { BuyNow, NO_BUY_NOW, useBuyNowOpen, type BuyNowAccess } from "./buy-now";
import { ContactChannels } from "@/components/checkout/contact-channels";

export function ProductPurchasePanel({
  product,
  color: colorProp,
  onColorChange,
  buyNow = NO_BUY_NOW
}: {
  product: CatalogProduct;
  /** Selected finish name, owned by the product page so the gallery can mirror it. */
  color?: string;
  onColorChange?: (color: string) => void;
  /** Whether this visitor can pay on Stripe from here. */
  buyNow?: BuyNowAccess;
}) {
  const { currency, price, convert, country, city } = useRegion();
  const { priceFor, tiers, cart: priceCart, setBonus } = usePromotions();
  const { open: canBuyNow } = useBuyNowOpen(buyNow);
  const add = useCartStore((state) => state.add);
  const router = useRouter();

  const storages = useMemo(() => Array.from(new Set(product.variants.map((v) => v.storage))), [product]);
  const availableConditions = useMemo(
    () => Array.from(new Set(product.variants.map((v) => v.condition))),
    [product]
  );
  const [storage, setStorage] = useState(storages[0] ?? "");
  const [condition, setCondition] = useState<Condition>(availableConditions[0] ?? "brand-new");
  const colorOptions = useMemo(
    () =>
      Array.from(
        new Map(
          product.variants.filter((v) => v.storage === storage && v.condition === condition).map((v) => [v.color, v])
        ).values()
      ),
    [product, storage, condition]
  );
  const [internalColor, setInternalColor] = useState(colorOptions[0]?.color ?? "");
  const activeColor = colorProp !== undefined ? colorProp : internalColor;
  const [purchaseType, setPurchaseType] = useState<PurchaseType>("full");
  const [quantity, setQuantity] = useState(1);
  const [depositPercent, setDepositPercent] = useState(40);
  const [months, setMonths] = useState(6);

  const variant: ProductVariant | undefined =
    product.variants.find(
      (entry) => entry.storage === storage && entry.condition === condition && entry.color === activeColor
    ) ?? colorOptions[0];

  const listCents = variant?.priceUsdCents ?? 0;
  const quote = priceFor(product, listCents);
  // Everything below (installments, reservation text) uses the live sale price.
  const priceCents = quote.finalUsdCents;
  const plan = calculateInstallment({
    priceUsdCents: priceCents,
    depositPercent,
    months,
    annualAdminRateBps: 800
  });

  // Same rules as the bag: sale price, then the bulk tier and any personal bonus.
  const buyNowPrice = priceCart([{ slug: product.slug, brand: product.brand, listUnitUsdCents: listCents, quantity }]);
  const buyNowCents = buyNowPrice.discountedSubtotalUsdCents + country.shippingUsdCents;

  function addToBag(redirect = false) {
    if (!variant) return;
    if (variant.stock <= 0) {
      toast.error("That configuration is on waitlist — set an alert below and we will notify you.");
      return;
    }
    add({
      productId: product.id,
      variantId: variant.id,
      quantity,
      purchaseType,
      installment: purchaseType === "installment" ? { depositPercent, months } : undefined
    });
    track({ name: "add_to_cart", productSlug: product.slug, valueUsdCents: priceCents * quantity });
    flyToBag(document.querySelector("[data-product-media]"), getColorImage(product, activeColor || colorOptions[0]?.color || "") ?? product.image);
    toast.success(`${product.name} added to your bag`);
    if (redirect) router.push("/cart");
  }

  /* Reserve: create an order intent for this exact configuration, then hand off to WhatsApp. */
  const [reserveOpen, setReserveOpen] = useState(false);
  const [reserveBusy, setReserveBusy] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [reserveForm, setReserveForm] = useState({
    fullName: "",
    phone: "",
    city: country.cities[0] ?? ""
  });

  const purchaseOptionLabel =
    purchaseType === "full"
      ? "Full payment"
      : purchaseType === "installment"
        ? `Installments — ${depositPercent}% deposit, ${months} months`
        : "Trade-in — I want to apply my current device as credit";

  /** Same details the reservation would have carried, so a failed save is never a lost sale. */
  const reserveFallbackUrl = whatsappUrl(
    [
      "Hello MAHANDI TECH SUPPLIERS! 👋 I would like to reserve this device:",
      `📱 ${product.name} — ${storage}, ${activeColor || colorOptions[0]?.color}, ${
        condition === "brand-new" ? "Brand new" : "Certified pre-owned"
      }`,
      quote.promotion
        ? `💰 Sale price: ${price(priceCents)} (was ${price(listCents)} — ${quote.promotion.title} -${quote.promotion.discountPercent}%)`
        : `💰 Listed price: ${price(priceCents)}`,
      `📦 Payment option: ${purchaseOptionLabel}`,
      `👤 Name: ${reserveForm.fullName.trim()}`,
      `📞 WhatsApp: ${reserveForm.phone.trim()}`,
      `📍 City: ${reserveForm.city.trim()}`,
      "Please confirm availability and send me the payment details."
    ].join("\n")
  );

  async function handleReserve(event: React.FormEvent) {
    event.preventDefault();
    if (!variant) return;
    if (!reserveForm.fullName || reserveForm.fullName.trim().length < 2) {
      toast.error("Please enter your full name.");
      return;
    }
    if (!reserveForm.phone || reserveForm.phone.trim().length < 7) {
      toast.error("Please enter a reachable phone number.");
      return;
    }
    if (!reserveForm.city) {
      toast.error("Please enter your city.");
      return;
    }
    setReserveBusy(true);
    setReserveError(null);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          reserveOrderPayload({
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            purchaseType,
            depositPercent,
            months,
            countryCode: country.code,
            paymentMethod: country.paymentMethods[0]?.name ?? "",
            contact: reserveForm
          })
        )
      });
      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        // A proxy or platform error page is not JSON; the status check below reports it.
      }
      const outcome = readOrderResponse(response, body, {
        totalLocal: convert(priceCents),
        totalUsdCents: priceCents,
        currency
      });
      if (!outcome.ok) {
        throw new Error(outcome.error ?? "We could not reserve that order. Please try again or message us on WhatsApp.");
      }
      if (!outcome.order.whatsappUrl) {
        throw new Error("We could not open WhatsApp. Please message us on WhatsApp.");
      }
      track({ name: "order_created", valueUsdCents: priceCents, metadata: { reference: outcome.order.reference } });
      window.location.href = outcome.order.whatsappUrl;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Please try WhatsApp.";
      setReserveError(message);
      toast.error(message);
    } finally {
      setReserveBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-2.5">
          <span className="text-[10.5px] uppercase tracking-[0.24em] text-champagne">{product.brand}</span>
          <span className="size-1 rounded-full bg-ivory/20" />
          <span className="text-[10.5px] uppercase tracking-[0.18em] text-ivory/35">{product.family}</span>
        </div>
        <h1 className="display mt-3 text-[clamp(2rem,4vw,3.1rem)]">{product.name}</h1>
        <p className="mt-3 max-w-md text-[14px] leading-relaxed text-ivory/50">{product.shortDescription}</p>
      </div>

      <div>
        {quote.promotion ? (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="sale-ribbon rounded-full px-3 py-1 text-[11px] font-semibold text-ink">
              {quote.promotion.title} · -{quote.promotion.discountPercent}%
            </span>
            <span className="text-[11.5px] text-ivory/45">
              <InlineCountdown withLabel endsAt={quote.promotion.endsAt} className="text-champagne-light" />
            </span>
          </div>
        ) : null}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="display text-[2rem] text-ivory">{price(priceCents)}</span>
          {quote.promotion ? (
            <span className="text-[15px] text-ivory/35 line-through decoration-rose-400/70">{price(listCents)}</span>
          ) : null}
          <span className="text-[12px] text-ivory/35">
            {currency !== "USD" ? `≈ $${(priceCents / 100).toLocaleString()} USD` : "Excl. delivery"}
          </span>
        </div>
        {quote.promotion ? (
          <p className="mt-1.5 text-[12.5px] font-medium text-emerald-300/90">You save {price(quote.savingsUsdCents)}</p>
        ) : null}
        {tiers.length ? (
          <p className="mt-2 text-[11.5px] text-ivory/45">
            Bulk savings: {tiers.map((tier) => `${tier.minQuantity}+ devices, extra ${tier.percent}% off`).join(" · ")}
          </p>
        ) : null}
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10.5px] uppercase tracking-[0.2em] text-ivory/40">Condition</p>
          <p className="text-[11px] text-ivory/30">{variant?.stock ? `${variant.stock} in stock` : "On request"}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {availableConditions.map((entry) => {
            const available = product.variants.some((v) => v.condition === entry && v.stock > 0);
            return (
              <button
                key={entry}
                type="button"
                onClick={() => {
                  setCondition(entry);
                  setInternalColor("");
                  setStorage(
                    storages.find((s) => product.variants.some((v) => v.storage === s && v.condition === entry)) ??
                      storages[0] ??
                    ""
                  );
                }}
                className={cn(
                  "rounded-2xl border px-4 py-3 text-left transition-colors",
                  condition === entry ? "border-champagne/55 bg-champagne/[0.08]" : "border-white/10 hover:border-white/25",
                  !available && "opacity-40"
                )}
                disabled={!available}
              >
                <span className="block text-[13px] font-medium text-ivory">
                  {entry === "brand-new" ? "Brand new" : "Certified pre-owned"}
                </span>
                <span className="mt-0.5 block text-[11px] text-ivory/40">
                  {entry === "brand-new" ? "Sealed · full warranty" : "Inspected · 6-month warranty"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-3 text-[10.5px] uppercase tracking-[0.2em] text-ivory/40">Storage</p>
        <div className="flex flex-wrap gap-2">
          {storages.map((entry) => {
            const available = product.variants.some((v) => v.storage === entry && v.condition === condition && v.stock > 0);
            return (
              <button
                key={entry}
                type="button"
                onClick={() => {
                  setStorage(entry);
                  setInternalColor("");
                }}
                className={cn(
                  "rounded-full border px-4 py-2 text-[13px] transition-colors",
                  storage === entry ? "border-ivory bg-ivory text-ink" : "border-white/12 text-ivory/60 hover:text-ivory",
                  !available && "opacity-40"
                )}
                disabled={!available}
              >
                {entry}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10.5px] uppercase tracking-[0.2em] text-ivory/40">Finish</p>
          <p className="text-[11px] text-ivory/50">{activeColor || colorOptions[0]?.color}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {colorOptions.map((entry) => {
            const pressed = (colorProp !== undefined ? colorProp : internalColor) === entry.color;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setInternalColor(entry.color);
                  onColorChange?.(entry.color);
                }}
                aria-label={entry.color}
                aria-pressed={pressed}
                className={cn(
                  "grid size-9 place-items-center rounded-full border-2 transition-all",
                  pressed ? "border-champagne" : "border-white/15 hover:border-white/35"
                )}
              >
                <span className="size-6 rounded-full" style={{ backgroundColor: entry.colorHex }} />
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-3 text-[10.5px] uppercase tracking-[0.2em] text-ivory/40">Payment option</p>
        <div className="grid gap-2">
          {(
            [
              { id: "full", title: "Full payment", copy: "Settle once, collect or dispatch immediately." },
              { id: "installment", title: "Installments", copy: "Deposit now, balance across 3–24 months." },
              { id: "trade-in", title: "Trade-in", copy: "Apply your current device as credit." }
            ] as Array<{ id: PurchaseType; title: string; copy: string }>
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setPurchaseType(option.id)}
              className={cn(
                "flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
                purchaseType === option.id ? "border-champagne/55 bg-champagne/[0.08]" : "border-white/10 hover:border-white/25"
              )}
            >
              <span>
                <span className="block text-[13px] font-medium text-ivory">{option.title}</span>
                <span className="mt-0.5 block text-[11.5px] text-ivory/40">{option.copy}</span>
              </span>
              <span
                className={cn(
                  "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
                  purchaseType === option.id ? "border-champagne bg-champagne text-ink" : "border-white/25"
                )}
              >
                {purchaseType === option.id ? <Check className="size-2.5" strokeWidth={3} /> : null}
              </span>
            </button>
          ))}
        </div>
      </div>

      {purchaseType === "installment" ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
          <div className="flex items-center justify-between text-[12px] text-ivory/55">
            <span>Deposit {depositPercent}%</span>
            <span>{formatMoney(convert(plan.deposit * 100), currency)}</span>
          </div>
          <input
            type="range"
            min={10}
            max={90}
            step={5}
            value={depositPercent}
            onChange={(event) => setDepositPercent(Number(event.target.value))}
            aria-label="Deposit percentage"
            className="mt-3 w-full accent-champagne"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {[3, 6, 9, 12, 18, 24].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setMonths(term)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[12px]",
                  months === term ? "border-ivory bg-ivory text-ink" : "border-white/12 text-ivory/55"
                )}
              >
                {term} mo
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-baseline justify-between border-t border-white/8 pt-3">
            <span className="text-[12px] text-ivory/45">Estimated monthly</span>
            <span className="text-[17px] font-medium text-champagne-light">
              {formatMoney(convert(plan.monthly * 100), currency)}
            </span>
          </div>
          <p className="mt-2 text-[10.5px] leading-relaxed text-ivory/30">
            Indicative only, includes an 8% annual admin rate. Final terms are approved by our team.
          </p>
        </div>
      ) : null}

      <div className="flex items-stretch gap-3">
        <div className="flex items-center rounded-full border border-white/12">
          <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" className="grid size-11 place-items-center text-ivory/60 hover:text-ivory">
            <Minus className="size-3.5" />
          </button>
          <span className="w-6 text-center text-[13px]">{quantity}</span>
          <button type="button" onClick={() => setQuantity((q) => Math.min(5, q + 1))} aria-label="Increase quantity" className="grid size-11 place-items-center text-ivory/60 hover:text-ivory">
            <Plus className="size-3.5" />
          </button>
        </div>
        <Button size="lg" variant="primary" className="flex-1" onClick={() => addToBag(false)}>
          Add to bag
        </Button>
      </div>
      <BuyNow
        access={buyNow}
        productName={product.name}
        item={
          variant
            ? {
                productId: product.id,
                variantId: variant.id,
                quantity,
                installment: purchaseType === "installment" ? { depositPercent, months } : undefined
              }
            : null
        }
        inStock={(variant?.stock ?? 0) > 0}
        purchaseType={purchaseType}
        total={{ label: price(buyNowCents), local: convert(buyNowCents), usdCents: buyNowCents }}
        dueNowLabel={purchaseType === "installment" ? price(Math.round((buyNowCents * depositPercent) / 100)) : undefined}
        onOrdered={() => {
          if (buyNowPrice.bonusDiscountUsdCents > 0) setBonus(null); // single-use
        }}
      />
      {reserveOpen ? (
        <form onSubmit={handleReserve} className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <LabelLike>Full name</LabelLike>
              <input
                type="text"
                autoComplete="name"
                value={reserveForm.fullName}
                onChange={(event) => setReserveForm({ ...reserveForm, fullName: event.target.value })}
                className="mt-2 w-full rounded-xl border border-white/12 bg-graphite px-3 py-2.5 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
              />
            </div>
            <div>
              <LabelLike>WhatsApp number</LabelLike>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={reserveForm.phone}
                onChange={(event) => setReserveForm({ ...reserveForm, phone: event.target.value })}
                placeholder="+254 7…"
                className="mt-2 w-full rounded-xl border border-white/12 bg-graphite px-3 py-2.5 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <LabelLike>City</LabelLike>
            <input
              type="text"
              autoComplete="city"
              value={reserveForm.city}
              onChange={(event) => setReserveForm({ ...reserveForm, city: event.target.value })}
              placeholder="e.g. Mombasa"
              className="mt-2 w-full rounded-xl border border-white/12 bg-graphite px-3 py-2.5 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
            />
          </div>
          <p className="text-[11px] text-ivory/40">
            We will reserve this exact configuration and message you on WhatsApp with payment and delivery details.
          </p>
          {reserveError ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3.5 text-[12px] leading-relaxed text-amber-100/80"
            >
              <p>{reserveError}</p>
              <a
                href={reserveFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 font-medium text-emerald-300 underline-offset-4 hover:underline"
              >
                Send this order on WhatsApp instead
              </a>
            </div>
          ) : null}
          <div className="flex gap-3">
            <Button type="button" variant="outline" size="lg" onClick={() => setReserveOpen(false)}>
              Back
            </Button>
            <Button type="submit" size="lg" variant="whatsapp" className="flex-1" disabled={reserveBusy}>
              {reserveBusy ? "Reserving…" : "Reserve and open WhatsApp"}
            </Button>
          </div>
        </form>
      ) : (
        <Button
          size="lg"
          variant={canBuyNow ? "outline" : "gold"}
          className="w-full"
          onClick={() => {
            setReserveOpen(true);
            setReserveError(null);
          }}
        >
          Reserve — confirm on WhatsApp
        </Button>
      )}

      <div className="space-y-2.5 border-t border-white/8 pt-5 text-[12px] text-ivory/40">
        <p className="flex items-center gap-2">
          <ShieldCheck className="size-3.5 text-champagne" /> IMEI verified · warranty certificate included
        </p>
        <p className="flex items-center gap-2">
          <Truck className="size-3.5 text-champagne" />
          {LOGISTICS.freeDelivery ? "Free" : ""} delivery via {LOGISTICS.courierLabel}
        </p>
        <p className="flex items-center gap-2">
          <Gift className="size-3.5 text-champagne" /> {LOGISTICS.giftsLabel}
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <Badge variant="muted">{country.flag} {country.name}</Badge>
          {country.deliveryEta} · {city || country.cities[0] || "worldwide"}
        </p>
      </div>

      <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
        <p className="text-[12px] text-ivory/60">Prefer to talk to someone first?</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ivory/35">
          Message us with this exact configuration — we reply with availability and payment details.
        </p>
        <ContactChannels
          className="mt-4"
          label="Ask about this device"
          subject={`Enquiry — ${product.name}`}
          message={buildProductEnquiryMessage({
            productName: product.name,
            storage,
            color: activeColor,
            condition: condition === "brand-new" ? "Brand new" : "Certified pre-owned",
            priceLocal: price(priceCents),
            countryName: country.name,
            city: city || country.cities[0] || undefined
          })}
        />
      </div>
    </div>
  );
}

function LabelLike({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] uppercase tracking-[0.2em] text-ivory/35">{children}</p>;
}
