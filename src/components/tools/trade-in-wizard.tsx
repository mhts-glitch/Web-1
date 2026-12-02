"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { TRADE_IN_MODELS, getProductBySlug, getTradeInBaseValue } from "@/lib/data/catalog";
import { estimateTradeIn, formatMoney } from "@/lib/currency";
import { useRegion } from "@/store/region";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { COUNTRIES, COMPANY } from "@/lib/constants";
import { buildTradeInMessage, whatsappUrl } from "@/lib/whatsapp";
import { track } from "@/lib/analytics-client";
import { cn } from "@/lib/utils";

const STORAGE = ["64GB", "128GB", "256GB", "512GB", "1TB"];
const CONDITION_OPTIONS = [
  { id: "excellent", label: "Excellent", copy: "No visible marks" },
  { id: "good", label: "Good", copy: "Light wear, no cracks" },
  { id: "fair", label: "Fair", copy: "Scratches or scuffs" },
  { id: "poor", label: "Poor", copy: "Cracks or dents" }
] as const;

type ScreenCondition = (typeof CONDITION_OPTIONS)[number]["id"];

export function TradeInWizard({ initialTarget }: { initialTarget?: string }) {
  const { currency, convert, country, formatLocal } = useRegion();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    currentBrand: "Apple" as "Apple" | "Samsung",
    currentModel: "iphone-16-pro-max",
    storage: "256GB",
    batteryHealth: 88,
    screenCondition: "good" as ScreenCondition,
    bodyCondition: "good" as ScreenCondition,
    fullName: "",
    phone: "",
    countryCode: country.code,
    targetProductSlug: initialTarget ?? ""
  });
  const [result, setResult] = useState<{
    reference: string;
    min: number;
    max: number;
    whatsappUrl: string;
  } | null>(null);

  const models = TRADE_IN_MODELS.filter((product) => product.brand === form.currentBrand);
  const target = form.targetProductSlug ? getProductBySlug(form.targetProductSlug) : undefined;
  const base = getTradeInBaseValue(form.currentModel);
  const estimate = useMemo(
    () =>
      estimateTradeIn({
        baseValueUsdCents: base,
        batteryHealth: form.batteryHealth,
        screenCondition: form.screenCondition,
        bodyCondition: form.bodyCondition
      }),
    [base, form.batteryHealth, form.screenCondition, form.bodyCondition]
  );

  const minLocal = convert(estimate.minUsdCents);
  const maxLocal = convert(estimate.maxUsdCents);

  async function submit() {
    if (!form.fullName || !form.phone) {
      toast.error("Please add your name and WhatsApp number.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/trade-ins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          phone: form.phone,
          countryCode: form.countryCode,
          currentBrand: form.currentBrand,
          currentModel: form.currentModel,
          storage: form.storage,
          batteryHealth: form.batteryHealth,
          screenCondition: form.screenCondition,
          bodyCondition: form.bodyCondition,
          targetProductSlug: form.targetProductSlug
        })
      });
      const data = (await response.json()) as { ok?: boolean; reference?: string; error?: string; estimateMinLocal?: number; estimateMaxLocal?: number };
      if (!response.ok || !data.ok || !data.reference) throw new Error(data.error ?? "Could not submit");
      const model = getProductBySlug(form.currentModel);
      const message = buildTradeInMessage({
        reference: data.reference,
        brand: form.currentBrand,
        model: model?.name ?? form.currentModel,
        storage: form.storage,
        batteryHealth: form.batteryHealth,
        screenCondition: form.screenCondition,
        bodyCondition: form.bodyCondition,
        estimate: `${formatLocal(data.estimateMinLocal ?? minLocal)} – ${formatLocal(data.estimateMaxLocal ?? maxLocal)}`,
        targetDevice: target?.name
      });
      setResult({
        reference: data.reference,
        min: data.estimateMinLocal ?? minLocal,
        max: data.estimateMaxLocal ?? maxLocal,
        whatsappUrl: whatsappUrl(message)
      });
      track({ name: "trade_in_submitted", productSlug: form.currentModel, valueUsdCents: estimate.minUsdCents });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Submission failed. Please try WhatsApp.");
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
        <p className="eyebrow mt-6">Valuation request received</p>
        <h2 className="display mt-3 text-[clamp(1.7rem,3.6vw,2.4rem)]">Reference {result.reference}</h2>
        <div className="mt-6 rounded-2xl border border-champagne/25 bg-champagne/[0.06] p-5">
          <p className="text-[10.5px] uppercase tracking-[0.2em] text-champagne/80">Indicative credit range</p>
          <p className="display mt-2 text-[clamp(1.6rem,3.4vw,2.2rem)] text-champagne-light">
            {formatLocal(result.min)} – {formatLocal(result.max)}
          </p>
          <p className="mt-2 text-[11.5px] leading-relaxed text-ivory/40">
            Final value is confirmed after physical inspection in Mombasa or a short video inspection. Battery, screen, and
            housing condition are re-verified.
          </p>
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button asChild variant="whatsapp" size="lg" className="flex-1">
            <a href={result.whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={() => track({ name: "whatsapp_open" })}>
              <MessageCircle className="size-4" /> Send to our team
            </a>
          </Button>
          <Button asChild variant="outline" size="lg" className="flex-1">
            <a href={COMPANY.callUrl}>Call to book inspection</a>
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="surface p-6 sm:p-8">
        <div className="flex items-center gap-2">
          {["Device", "Condition", "Contact"].map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-2">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border text-[11px]",
                  step >= index ? "border-champagne bg-champagne text-ink" : "border-white/20 text-ivory/40"
                )}
              >
                {index + 1}
              </span>
              <span className={cn("text-[11.5px]", step >= index ? "text-ivory" : "text-ivory/35")}>{label}</span>
              {index < 2 ? <span className="h-px flex-1 bg-white/10" /> : null}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.3 }}
            className="mt-7 space-y-5"
          >
            {step === 0 ? (
              <>
                <div>
                  <Label>Your current brand</Label>
                  <div className="mt-2 flex gap-2">
                    {(["Apple", "Samsung"] as const).map((brand) => (
                      <button
                        key={brand}
                        type="button"
                        onClick={() => {
                          const first = TRADE_IN_MODELS.find((product) => product.brand === brand);
                          setForm({ ...form, currentBrand: brand, currentModel: first?.slug ?? "" });
                        }}
                        className={cn(
                          "flex-1 rounded-xl border px-4 py-3 text-[13px] transition-colors",
                          form.currentBrand === brand ? "border-champagne/50 bg-champagne/[0.07] text-ivory" : "border-white/10 text-ivory/55"
                        )}
                      >
                        {brand}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="model">Current model</Label>
                  <select
                    id="model"
                    value={form.currentModel}
                    onChange={(event) => setForm({ ...form, currentModel: event.target.value })}
                    className="mt-2 h-12 w-full rounded-2xl border border-white/12 bg-graphite px-3 text-[14px] text-ivory focus:border-champagne/50 focus:outline-none"
                  >
                    {models.map((product) => (
                      <option key={product.slug} value={product.slug}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label>Storage</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {STORAGE.map((entry) => (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => setForm({ ...form, storage: entry })}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-[12.5px]",
                          form.storage === entry ? "border-ivory bg-ivory text-ink" : "border-white/12 text-ivory/55"
                        )}
                      >
                        {entry}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="battery">Battery health</Label>
                    <span className="text-[13px] text-champagne-light">{form.batteryHealth}%</span>
                  </div>
                  <input
                    id="battery"
                    type="range"
                    min={50}
                    max={100}
                    value={form.batteryHealth}
                    onChange={(event) => setForm({ ...form, batteryHealth: Number(event.target.value) })}
                    className="mt-3 w-full accent-champagne"
                  />
                  <p className="mt-1 text-[11px] text-ivory/30">Settings → Battery → Battery Health (iOS) or Samsung Members diagnostics.</p>
                </div>

                <div>
                  <Label>Upgrade target (optional)</Label>
                  <select
                    value={form.targetProductSlug}
                    onChange={(event) => setForm({ ...form, targetProductSlug: event.target.value })}
                    className="mt-2 h-12 w-full rounded-2xl border border-white/12 bg-graphite px-3 text-[14px] text-ivory focus:border-champagne/50 focus:outline-none"
                  >
                    <option value="">Open to recommendations</option>
                    {TRADE_IN_MODELS.map((product) => (
                      <option key={product.slug} value={product.slug}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}

            {step === 1 ? (
              <>
                {(["screenCondition", "bodyCondition"] as const).map((field) => (
                  <div key={field}>
                    <Label>{field === "screenCondition" ? "Screen condition" : "Body condition"}</Label>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {CONDITION_OPTIONS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setForm({ ...form, [field]: option.id })}
                          className={cn(
                            "rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                            form[field] === option.id ? "border-champagne/50 bg-champagne/[0.07]" : "border-white/10"
                          )}
                        >
                          <span className="block text-[12.5px] text-ivory">{option.label}</span>
                          <span className="mt-0.5 block text-[10.5px] text-ivory/40">{option.copy}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-[11.5px] leading-relaxed text-ivory/45">
                  We also verify Face ID / Touch ID, cameras, speakers, charging, and network pairing. Water damage or a
                  replaced screen may reduce the final offer.
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <div>
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} className="mt-2" required />
                </div>
                <div>
                  <Label htmlFor="phone">WhatsApp number</Label>
                  <Input id="phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-2" inputMode="tel" required />
                </div>
                <div>
                  <Label htmlFor="country">Country</Label>
                  <select
                    id="country"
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
              </>
            ) : null}
          </motion.div>
        </AnimatePresence>

        <div className="mt-7 flex gap-3">
          {step > 0 ? (
            <Button type="button" variant="outline" onClick={() => setStep((value) => value - 1)}>
              <ArrowLeft className="size-4" /> Back
            </Button>
          ) : null}
          {step < 2 ? (
            <Button type="button" variant="primary" className="flex-1" onClick={() => setStep((value) => value + 1)}>
              Continue <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button type="button" variant="gold" className="flex-1" onClick={submit} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Submit for confirmation
            </Button>
          )}
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="surface p-6">
          <p className="text-[10.5px] uppercase tracking-[0.22em] text-ivory/35">Live estimate</p>
          <p className="display mt-4 text-[clamp(1.7rem,3.4vw,2.3rem)] text-champagne-light">
            {formatLocal(Math.round(minLocal))} – {formatLocal(Math.round(maxLocal))}
          </p>
          <p className="mt-2 text-[11.5px] leading-relaxed text-ivory/40">
            Indicative credit in {currency}. Confirmed after inspection. Applied directly against your chosen device.
          </p>
          <dl className="mt-5 space-y-2.5 border-t border-white/8 pt-4 text-[12px]">
            {[
              ["Device", getProductBySlug(form.currentModel)?.name ?? "—"],
              ["Storage", form.storage],
              ["Battery", `${form.batteryHealth}%`],
              ["Screen", CONDITION_OPTIONS.find((option) => option.id === form.screenCondition)?.label ?? "—"],
              ["Body", CONDITION_OPTIONS.find((option) => option.id === form.bodyCondition)?.label ?? "—"]
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-ivory/40">{label}</dt>
                <dd className="text-ivory/80">{value}</dd>
              </div>
            ))}
          </dl>
          {target ? (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11.5px] text-ivory/50">
              Upgrade target: <span className="text-ivory/80">{target.name}</span>
              <br />
              From {formatMoney(convert(Math.min(...target.variants.map((variant) => variant.priceUsdCents))), currency)}
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}