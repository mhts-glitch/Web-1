"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, Loader2, Truck } from "lucide-react";
import { toast } from "sonner";
import { CATALOG, getProductBySlug } from "@/lib/data/catalog";
import { calculateInstallment, formatMoney } from "@/lib/currency";
import { useRegion } from "@/store/region";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { COUNTRIES, LOGISTICS } from "@/lib/constants";
import { buildInstallmentMessage, whatsappUrl } from "@/lib/whatsapp";
import { ContactChannels } from "@/components/checkout/contact-channels";
import { track } from "@/lib/analytics-client";
import { cn } from "@/lib/utils";

export function InstallmentCalculator({ initialSlug }: { initialSlug?: string }) {
  const { currency, convert, country, formatLocal } = useRegion();
  const [slug, setSlug] = useState(initialSlug ?? CATALOG[0]?.slug ?? "");
  const product = getProductBySlug(slug) ?? CATALOG[0]!;
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? "");
  const [deposit, setDeposit] = useState(40);
  const [months, setMonths] = useState(6);
  const [form, setForm] = useState({ fullName: "", phone: "", countryCode: country.code });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ reference: string; whatsappUrl: string; message: string; monthly: string } | null>(null);

  const activeVariant = product.variants.find((variant) => variant.id === variantId) ?? product.variants[0]!;
  const plan = useMemo(
    () =>
      calculateInstallment({
        priceUsdCents: activeVariant.priceUsdCents,
        depositPercent: deposit,
        months,
        annualAdminRateBps: 800
      }),
    [activeVariant.priceUsdCents, deposit, months]
  );

  const deviceLocal = convert(activeVariant.priceUsdCents);
  const depositLocal = convert(plan.deposit * 100);
  const monthlyLocal = convert(plan.monthly * 100);

  async function apply() {
    if (!form.fullName || !form.phone) {
      toast.error("Please add your name and WhatsApp number.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/trade-ins?kind=installment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          phone: form.phone,
          countryCode: form.countryCode,
          productSlug: product.slug,
          variantId: activeVariant.id,
          depositPercent: deposit,
          months
        })
      });
      const data = (await response.json()) as {
        ok?: boolean;
        reference?: string;
        monthlyFormatted?: string;
        depositFormatted?: string;
        error?: string;
      };
      if (!response.ok || !data.ok || !data.reference) throw new Error(data.error ?? "Application failed");
      const message = buildInstallmentMessage({
        reference: data.reference,
        device: `${product.name} — ${activeVariant.storage}, ${activeVariant.color}`,
        deposit: data.depositFormatted ?? formatLocal(Math.round(depositLocal)),
        monthly: data.monthlyFormatted ?? formatLocal(Math.round(monthlyLocal)),
        months,
        country: COUNTRIES.find((entry) => entry.code === form.countryCode)?.name ?? "Kenya"
      });
      setResult({
        reference: data.reference,
        whatsappUrl: whatsappUrl(message),
        message,
        monthly: data.monthlyFormatted ?? formatLocal(Math.round(monthlyLocal))
      });
      track({ name: "installment_submitted", productSlug: product.slug, valueUsdCents: activeVariant.priceUsdCents });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit. Please try WhatsApp.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="surface mx-auto max-w-2xl p-7 sm:p-10">
        <span className="grid size-12 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
          <Check className="size-6" />
        </span>
        <p className="eyebrow mt-6">Application received</p>
        <h2 className="display mt-3 text-[clamp(1.7rem,3.6vw,2.4rem)]">Reference {result.reference}</h2>
        <p className="mt-4 text-[14px] leading-relaxed text-ivory/55">
          Your plan for the {product.name} is saved at {result.monthly} / month. Send it to our team to confirm eligibility,
          required documents, and reservation of the device.
        </p>
        <div className="mt-6">
          <ContactChannels
            message={result.message}
            subject={`Installment application ${result.reference} — MAHANDI`}
            label="Send application"
          />
        </div>
        <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-ivory/40">
          <Truck className="mt-0.5 size-3.5 shrink-0 text-champagne" /> Free delivery via {LOGISTICS.courierLabel} ·{" "}
          {LOGISTICS.giftsLabel} included.
        </p>
        <div className="mt-4">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/product/${product.slug}`}>Back to device</Link>
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-6">
        <div className="surface p-6 sm:p-7">
          <Label htmlFor="device">Choose your device</Label>
          <select
            id="device"
            value={slug}
            onChange={(event) => {
              const next = getProductBySlug(event.target.value);
              setSlug(event.target.value);
              if (next) setVariantId(next.variants[0]?.id ?? "");
            }}
            className="mt-2 h-12 w-full rounded-2xl border border-white/12 bg-graphite px-3 text-[14px] text-ivory focus:border-champagne/50 focus:outline-none"
          >
            {CATALOG.map((entry) => (
              <option key={entry.slug} value={entry.slug}>
                {entry.name}
              </option>
            ))}
          </select>

          <div className="mt-4 flex gap-4">
            <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-white/[0.04]">
              <Image src={product.image} alt={product.name} fill sizes="96px" className="object-cover" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.2em] text-ivory/35">Configuration</p>
              <select
                value={activeVariant.id}
                onChange={(event) => setVariantId(event.target.value)}
                className="mt-1.5 w-full max-w-xs rounded-xl border border-white/12 bg-graphite px-3 py-2 text-[12.5px] text-ivory focus:outline-none"
              >
                {product.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.storage} · {variant.color} · {variant.condition === "brand-new" ? "New" : "Certified"}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-[13px] text-champagne-light">{formatMoney(deviceLocal, currency)}</p>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between">
              <Label htmlFor="deposit">Deposit</Label>
              <span className="text-[13px] text-ivory/70">
                {deposit}% · {formatMoney(depositLocal, currency)}
              </span>
            </div>
            <input
              id="deposit"
              type="range"
              min={10}
              max={90}
              step={5}
              value={deposit}
              onChange={(event) => setDeposit(Number(event.target.value))}
              className="mt-3 w-full accent-champagne"
            />
            <div className="mt-1 flex justify-between text-[10.5px] text-ivory/25">
              <span>10%</span>
              <span>90%</span>
            </div>
          </div>

          <div className="mt-5">
            <Label>Term</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {[3, 6, 9, 12, 18, 24].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setMonths(term)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-[12.5px] transition-colors",
                    months === term ? "border-ivory bg-ivory text-ink" : "border-white/12 text-ivory/55"
                  )}
                >
                  {term} months
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="surface p-6 sm:p-7">
          <p className="text-[10.5px] uppercase tracking-[0.22em] text-ivory/35">Apply for this plan</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ins-name">Full name</Label>
              <Input id="ins-name" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} className="mt-2" />
            </div>
            <div>
              <Label htmlFor="ins-phone">WhatsApp number</Label>
              <Input id="ins-phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-2" inputMode="tel" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="ins-country">Country</Label>
              <select
                id="ins-country"
                value={form.countryCode}
                onChange={(event) => setForm({ ...form, countryCode: event.target.value })}
                className="mt-2 h-12 w-full rounded-2xl border border-white/12 bg-graphite px-3 text-[14px] text-ivory focus:border-champagne/50 focus:outline-none"
              >
                {COUNTRIES.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button variant="gold" size="lg" className="mt-5 w-full" onClick={apply} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Submit application
          </Button>
          <p className="mt-3 text-[10.5px] leading-relaxed text-ivory/30">
            Applications require valid identification and are subject to approval. No payment is taken online.
          </p>
        </div>
      </div>

      <aside className="lg:sticky lg:top-[calc(96px+var(--promo-h,0px))] lg:self-start">
        <div className="surface overflow-hidden p-6">
          <p className="text-[10.5px] uppercase tracking-[0.22em] text-ivory/35">Your plan</p>
          <p className="display mt-4 text-[clamp(2rem,4vw,2.8rem)] text-champagne-light">
            {formatMoney(monthlyLocal, currency)}
            <span className="ml-1 text-[13px] font-normal text-ivory/40">/ month</span>
          </p>
          <dl className="mt-5 space-y-2.5 border-t border-white/8 pt-4 text-[12.5px]">
            {[
              ["Device price", formatMoney(deviceLocal, currency)],
              ["Deposit", formatMoney(depositLocal, currency)],
              ["Financed", formatMoney(convert(plan.financed * 100), currency)],
              ["Term", `${months} months`],
              ["Total payable", formatMoney(convert(plan.total * 100), currency)]
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-ivory/40">{label}</dt>
                <dd className="text-ivory/85">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[10.5px] leading-relaxed text-ivory/35">
            Includes an 8% annual admin rate. Indicative only — final terms and fees are confirmed in writing by our team before
            any payment.
          </div>
        </div>
      </aside>
    </div>
  );
}