"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Gift, Minus, Plus, ShieldCheck, Truck } from "lucide-react";
import type { CatalogProduct, Condition, ProductVariant, PurchaseType } from "@/lib/types";
import { useRegion } from "@/store/region";
import { useCartStore } from "@/store/cart";
import { calculateInstallment, formatMoney } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics-client";
import { LOGISTICS } from "@/lib/constants";
import { buildProductEnquiryMessage } from "@/lib/whatsapp";
import { ContactChannels } from "@/components/checkout/contact-channels";

export function ProductPurchasePanel({ product }: { product: CatalogProduct }) {
  const { currency, price, convert, country, city } = useRegion();
  const add = useCartStore((state) => state.add);
  const router = useRouter();

  const storages = useMemo(() => Array.from(new Set(product.variants.map((v) => v.storage))), [product]);
  const [storage, setStorage] = useState(storages[0] ?? "");
  const [condition, setCondition] = useState<Condition>("brand-new");
  const colorOptions = useMemo(
    () =>
      Array.from(
        new Map(
          product.variants.filter((v) => v.storage === storage && v.condition === condition).map((v) => [v.color, v])
        ).values()
      ),
    [product, storage, condition]
  );
  const [color, setColor] = useState(colorOptions[0]?.color ?? "");
  const [purchaseType, setPurchaseType] = useState<PurchaseType>("full");
  const [quantity, setQuantity] = useState(1);
  const [depositPercent, setDepositPercent] = useState(40);
  const [months, setMonths] = useState(6);

  const variant: ProductVariant | undefined =
    product.variants.find(
      (entry) => entry.storage === storage && entry.condition === condition && entry.color === color
    ) ?? colorOptions[0];

  const priceCents = variant?.priceUsdCents ?? 0;
  const plan = calculateInstallment({
    priceUsdCents: priceCents,
    depositPercent,
    months,
    annualAdminRateBps: 800
  });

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
    toast.success(`${product.name} added to your bag`);
    if (redirect) router.push("/cart");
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

      <div className="flex items-baseline gap-3">
        <span className="display text-[2rem] text-ivory">{price(priceCents)}</span>
        <span className="text-[12px] text-ivory/35">
          {currency !== "USD" ? `≈ $${(priceCents / 100).toLocaleString()} USD` : "Excl. delivery"}
        </span>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10.5px] uppercase tracking-[0.2em] text-ivory/40">Condition</p>
          <p className="text-[11px] text-ivory/30">{variant?.stock ? `${variant.stock} in stock` : "On request"}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(["brand-new", "certified-pre-owned"] as Condition[]).map((entry) => (
            <button
              key={entry}
              type="button"
              onClick={() => {
                setCondition(entry);
                setColor("");
              }}
              className={cn(
                "rounded-2xl border px-4 py-3 text-left transition-colors",
                condition === entry ? "border-champagne/55 bg-champagne/[0.08]" : "border-white/10 hover:border-white/25"
              )}
            >
              <span className="block text-[13px] font-medium text-ivory">
                {entry === "brand-new" ? "Brand new" : "Certified pre-owned"}
              </span>
              <span className="mt-0.5 block text-[11px] text-ivory/40">
                {entry === "brand-new" ? "Sealed · full warranty" : "Inspected · 6-month warranty"}
              </span>
            </button>
          ))}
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
                  setColor("");
                }}
                className={cn(
                  "rounded-full border px-4 py-2 text-[13px] transition-colors",
                  storage === entry ? "border-ivory bg-ivory text-ink" : "border-white/12 text-ivory/60 hover:text-ivory",
                  !available && "opacity-40"
                )}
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
          <p className="text-[11px] text-ivory/50">{color || colorOptions[0]?.color}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {colorOptions.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setColor(entry.color)}
              aria-label={entry.color}
              aria-pressed={(color || colorOptions[0]?.color) === entry.color}
              className={cn(
                "grid size-9 place-items-center rounded-full border-2 transition-all",
                (color || colorOptions[0]?.color) === entry.color ? "border-champagne" : "border-white/15 hover:border-white/35"
              )}
            >
              <span className="size-6 rounded-full" style={{ backgroundColor: entry.colorHex }} />
            </button>
          ))}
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
      <Button size="lg" variant="gold" className="w-full" onClick={() => addToBag(true)}>
        Reserve — confirm on WhatsApp
      </Button>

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
            color,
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