"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarClock, Gift, Loader2, Megaphone, Pause, Pencil, Play, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  deletePromotionAction,
  saveBulkTiersAction,
  savePromotionAction,
  saveSpinWheelAction,
  togglePromotionAction
} from "@/app/admin/promotions/actions";
import {
  DEFAULT_SPIN_WHEEL,
  MAX_BULK_PERCENT,
  MAX_PROMO_PERCENT,
  MAX_SPIN_PERCENT,
  isPromotionLive,
  type BulkTier,
  type Promotion,
  type SpinWheelConfig
} from "@/lib/promotions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";

type ProductOption = { slug: string; name: string; brand: string };

type Draft = Omit<Promotion, "id"> & { id?: string };

const field = "mt-2 h-10 w-full rounded-xl border border-white/12 bg-white/[0.03] px-3 text-[13px] text-ivory";

/** datetime-local wants "YYYY-MM-DDTHH:mm" in the browser's own time zone. */
function toLocalInput(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function blankDraft(): Draft {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return {
    title: "",
    subtitle: "",
    badge: "",
    discountPercent: 15,
    scope: "all",
    brand: null,
    productSlugs: [],
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    active: true,
    theme: "gold",
    showBanner: true,
    priority: 0
  };
}

const PRESETS: Array<{ label: string; build: () => Draft }> = [
  {
    label: "December festive -30%",
    build: () => {
      const year = new Date().getFullYear();
      return {
        ...blankDraft(),
        title: "December Festive Sale",
        subtitle: "30% off every iPhone & Galaxy — this month only",
        discountPercent: 30,
        theme: "festive",
        startsAt: new Date(`${year}-12-01T00:00:00+03:00`).toISOString(),
        endsAt: new Date(`${year}-12-31T23:59:00+03:00`).toISOString(),
        priority: 10
      };
    }
  },
  {
    label: "48-hour flash sale",
    build: () => {
      const start = new Date();
      const end = new Date(start.getTime() + 48 * 3600_000);
      return { ...blankDraft(), title: "48-hour Flash Sale", subtitle: "Prices drop for two days only", discountPercent: 20, theme: "flash", startsAt: start.toISOString(), endsAt: end.toISOString(), priority: 20 };
    }
  },
  {
    label: "Samsung week",
    build: () => ({ ...blankDraft(), title: "Galaxy Week", subtitle: "Every Samsung Galaxy, reduced", discountPercent: 15, scope: "brand", brand: "Samsung", theme: "gold" })
  },
  {
    label: "Boxing Day",
    build: () => {
      const year = new Date().getFullYear();
      return {
        ...blankDraft(),
        title: "Boxing Day Deals",
        subtitle: "One day. Our deepest prices of the year.",
        discountPercent: 35,
        theme: "flash",
        startsAt: new Date(`${year}-12-26T00:00:00+03:00`).toISOString(),
        endsAt: new Date(`${year}-12-26T23:59:00+03:00`).toISOString(),
        priority: 30
      };
    }
  }
];

function statusOf(promotion: Promotion) {
  if (isPromotionLive(promotion)) return { label: "Live", variant: "success" as const };
  if (!promotion.active) return { label: "Paused", variant: "muted" as const };
  if (Date.parse(promotion.startsAt) > Date.now()) return { label: "Scheduled", variant: "warning" as const };
  return { label: "Ended", variant: "muted" as const };
}

function scopeLabel(promotion: Promotion, products: ProductOption[]) {
  if (promotion.scope === "all") return "Every device";
  if (promotion.scope === "brand") return `All ${promotion.brand}`;
  const names = promotion.productSlugs.map((slug) => products.find((product) => product.slug === slug)?.name ?? slug);
  return names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", ");
}

export function PromotionsManager({
  promotions: initialPromotions,
  tiers: initialTiers,
  products,
  canManage,
  spinWheel: initialWheel
}: {
  spinWheel?: SpinWheelConfig;
  promotions: Promotion[];
  tiers: BulkTier[];
  products: ProductOption[];
  canManage: boolean;
}) {
  const [promotions, setPromotions] = useState(initialPromotions);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tiers, setTiers] = useState<BulkTier[]>(initialTiers);
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [wheel, setWheel] = useState<SpinWheelConfig>(initialWheel ?? { ...DEFAULT_SPIN_WHEEL, enabled: false });
  const [segmentsText, setSegmentsText] = useState((initialWheel ?? DEFAULT_SPIN_WHEEL).segments.join(", "));

  function saveWheel(next: SpinWheelConfig) {
    startTransition(async () => {
      const response = await saveSpinWheelAction(next);
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      setWheel(response.wheel);
      setSegmentsText(response.wheel.segments.join(", "));
      toast.success(response.wheel.enabled ? "Spin wheel is live for WhatsApp subscribers" : "Spin wheel switched off");
    });
  }

  const sorted = useMemo(
    () => [...promotions].sort((a, b) => Number(isPromotionLive(b)) - Number(isPromotionLive(a)) || Date.parse(b.endsAt) - Date.parse(a.endsAt)),
    [promotions]
  );

  function upsertLocal(promotion: Promotion) {
    setPromotions((list) => [promotion, ...list.filter((item) => item.id !== promotion.id)]);
  }

  function save() {
    if (!draft) return;
    startTransition(async () => {
      const response = await savePromotionAction(draft);
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      upsertLocal(response.promotion);
      setDraft(null);
      toast.success(`“${response.promotion.title}” saved — the storefront updates within a minute.`);
    });
  }

  function toggle(promotion: Promotion) {
    setBusyId(promotion.id);
    startTransition(async () => {
      const response = await togglePromotionAction({ ...promotion, active: !promotion.active });
      setBusyId(null);
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      upsertLocal(response.promotion);
      toast.success(response.promotion.active ? "Offer switched on" : "Offer paused");
    });
  }

  function remove(promotion: Promotion) {
    if (!window.confirm(`Delete “${promotion.title}”? This cannot be undone.`)) return;
    setBusyId(promotion.id);
    startTransition(async () => {
      const response = await deletePromotionAction(promotion.id);
      setBusyId(null);
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      setPromotions((list) => list.filter((item) => item.id !== promotion.id));
      toast.success("Offer deleted");
    });
  }

  function saveTiers() {
    startTransition(async () => {
      const response = await saveBulkTiersAction(tiers);
      if (!response.ok) {
        toast.error(response.error);
        return;
      }
      setTiers(response.tiers);
      toast.success("Bulk discounts saved");
    });
  }

  function announceHref(promotion: Promotion) {
    const end = new Date(promotion.endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    const facts = `${promotion.title}: ${promotion.discountPercent}% off ${scopeLabel(promotion, products).toLowerCase()} until ${end}. ${promotion.subtitle}`;
    return `/admin/broadcasts?kind=promotion&title=${encodeURIComponent(promotion.title)}&facts=${encodeURIComponent(facts)}`;
  }

  return (
    <div className="space-y-6">
      {/* Offers */}
      <div className="surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[14px] font-medium text-ivory">
              <Gift className="size-4 text-champagne" /> Offers & discounts
            </h3>
            <p className="mt-1 text-[12px] text-ivory/40">
              The best live offer per device is applied automatically on the storefront, at checkout and on the WhatsApp order.
            </p>
          </div>
          {canManage ? (
            <Button type="button" size="sm" onClick={() => setDraft(blankDraft())}>
              <Plus className="size-3.5" /> New offer
            </Button>
          ) : null}
        </div>

        {canManage ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="mr-1 self-center text-[11px] uppercase tracking-[0.14em] text-ivory/30">Quick start</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setDraft(preset.build())}
                className="rounded-full border border-champagne/30 bg-champagne/[0.06] px-3 py-1.5 text-[12px] text-champagne-light hover:bg-champagne/15"
              >
                {preset.label}
              </button>
            ))}
          </div>
        ) : null}

        <ul className="mt-5 divide-y divide-white/6">
          {sorted.map((promotion) => {
            const status = statusOf(promotion);
            return (
              <li key={promotion.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-gradient-to-r from-champagne to-champagne-light px-2 py-0.5 text-[12px] font-semibold text-ink">
                      -{promotion.discountPercent}%
                    </span>
                    <p className="truncate text-[13.5px] font-medium text-ivory">{promotion.title}</p>
                    <Badge variant={status.variant}>{status.label}</Badge>
                    {promotion.showBanner ? <Badge variant="muted">Top banner</Badge> : null}
                  </div>
                  <p className="mt-1 text-[11.5px] text-ivory/40">
                    {scopeLabel(promotion, products)} · <CalendarClock className="inline size-3" />{" "}
                    {new Date(promotion.startsAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} →{" "}
                    {new Date(promotion.endsAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} · {promotion.theme}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    <Button type="button" variant="outline" size="sm" onClick={() => setDraft({ ...promotion })}>
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                    <Button type="button" variant="outline" size="sm" disabled={pending && busyId === promotion.id} onClick={() => toggle(promotion)}>
                      {promotion.active ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                      {promotion.active ? "Pause" : "Activate"}
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href={announceHref(promotion)}>
                        <Megaphone className="size-3.5" /> Announce
                      </Link>
                    </Button>
                    <Button type="button" variant="ghost" size="sm" aria-label={`Delete ${promotion.title}`} disabled={pending && busyId === promotion.id} onClick={() => remove(promotion)}>
                      <Trash2 className="size-3.5 text-red-300" />
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        {sorted.length === 0 ? <p className="py-6 text-center text-[12.5px] text-ivory/35">No offers yet — start with a quick preset above.</p> : null}
      </div>

      {/* Editor */}
      {draft ? (
        <div className="surface border-champagne/25 p-5 sm:p-6" role="region" aria-label="Offer editor">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-medium text-ivory">{draft.id ? "Edit offer" : "New offer"}</h3>
            <button type="button" aria-label="Close editor" onClick={() => setDraft(null)} className="rounded-full p-1.5 text-ivory/40 hover:text-ivory">
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="pr-title">Title (shown on the banner and cards)</Label>
              <input id="pr-title" className={field} value={draft.title} maxLength={80} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="December Festive Sale" />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="pr-sub">Subtitle</Label>
              <input id="pr-sub" className={field} value={draft.subtitle} maxLength={160} onChange={(event) => setDraft({ ...draft, subtitle: event.target.value })} placeholder="30% off every iPhone & Galaxy — this month only" />
            </div>
            <div>
              <Label htmlFor="pr-pct">Discount % (max {MAX_PROMO_PERCENT})</Label>
              <input
                id="pr-pct"
                type="number"
                min={1}
                max={MAX_PROMO_PERCENT}
                className={field}
                value={draft.discountPercent}
                onChange={(event) => setDraft({ ...draft, discountPercent: Number(event.target.value) })}
              />
            </div>
            <div>
              <Label htmlFor="pr-badge">Badge text (optional)</Label>
              <input id="pr-badge" className={field} value={draft.badge} maxLength={24} onChange={(event) => setDraft({ ...draft, badge: event.target.value })} placeholder={`-${draft.discountPercent}%`} />
            </div>
            <div>
              <Label htmlFor="pr-start">Starts</Label>
              <input
                id="pr-start"
                type="datetime-local"
                className={field}
                value={toLocalInput(draft.startsAt)}
                onChange={(event) => setDraft({ ...draft, startsAt: new Date(event.target.value).toISOString() })}
              />
            </div>
            <div>
              <Label htmlFor="pr-end">Ends</Label>
              <input
                id="pr-end"
                type="datetime-local"
                className={field}
                value={toLocalInput(draft.endsAt)}
                onChange={(event) => setDraft({ ...draft, endsAt: new Date(event.target.value).toISOString() })}
              />
            </div>
            <div>
              <Label htmlFor="pr-scope">Applies to</Label>
              <select
                id="pr-scope"
                className={field}
                value={draft.scope}
                onChange={(event) => setDraft({ ...draft, scope: event.target.value as Draft["scope"], brand: event.target.value === "brand" ? (draft.brand ?? "Apple") : null })}
              >
                <option value="all">Every device</option>
                <option value="brand">One brand</option>
                <option value="products">Selected devices</option>
              </select>
            </div>
            {draft.scope === "brand" ? (
              <div>
                <Label htmlFor="pr-brand">Brand</Label>
                <select id="pr-brand" className={field} value={draft.brand ?? "Apple"} onChange={(event) => setDraft({ ...draft, brand: event.target.value as "Apple" | "Samsung" })}>
                  <option value="Apple">Apple</option>
                  <option value="Samsung">Samsung</option>
                </select>
              </div>
            ) : (
              <div>
                <Label htmlFor="pr-theme">Look</Label>
                <select id="pr-theme" className={field} value={draft.theme} onChange={(event) => setDraft({ ...draft, theme: event.target.value as Draft["theme"] })}>
                  <option value="festive">Festive (snow & red-gold)</option>
                  <option value="gold">Gold (premium)</option>
                  <option value="flash">Flash (urgent)</option>
                </select>
              </div>
            )}
            {draft.scope === "brand" ? (
              <div>
                <Label htmlFor="pr-theme2">Look</Label>
                <select id="pr-theme2" className={field} value={draft.theme} onChange={(event) => setDraft({ ...draft, theme: event.target.value as Draft["theme"] })}>
                  <option value="festive">Festive (snow & red-gold)</option>
                  <option value="gold">Gold (premium)</option>
                  <option value="flash">Flash (urgent)</option>
                </select>
              </div>
            ) : null}
            {draft.scope === "products" ? (
              <fieldset className="sm:col-span-2">
                <legend className="text-[12px] text-ivory/60">Devices on offer ({draft.productSlugs.length} selected)</legend>
                <div className="mt-2 grid max-h-56 gap-1.5 overflow-y-auto rounded-xl border border-white/10 p-2 sm:grid-cols-2">
                  {products.map((product) => {
                    const checked = draft.productSlugs.includes(product.slug);
                    return (
                      <label key={product.slug} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] text-ivory/75 hover:bg-white/[0.04]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              productSlugs: checked ? draft.productSlugs.filter((slug) => slug !== product.slug) : [...draft.productSlugs, product.slug]
                            })
                          }
                          className="accent-[#c9a96e]"
                        />
                        {product.name}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}
            <div>
              <Label htmlFor="pr-prio">Priority (higher shows first on the banner)</Label>
              <input id="pr-prio" type="number" min={0} max={100} className={field} value={draft.priority} onChange={(event) => setDraft({ ...draft, priority: Number(event.target.value) })} />
            </div>
            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="flex items-center gap-2 text-[12.5px] text-ivory/75">
                <input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} className="accent-[#c9a96e]" />
                Active
              </label>
              <label className="flex items-center gap-2 text-[12.5px] text-ivory/75">
                <input type="checkbox" checked={draft.showBanner} onChange={(event) => setDraft({ ...draft, showBanner: event.target.checked })} className="accent-[#c9a96e]" />
                Show in the top banner
              </label>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={save}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : null} Save offer
            </Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {/* Bulk tiers */}
      <div className="surface p-5 sm:p-6">
        <h3 className="text-[14px] font-medium text-ivory">Bulk-purchase discounts</h3>
        <p className="mt-1 text-[12px] text-ivory/40">
          Extra percentage off the whole bag when a customer buys several devices. Applied after offers; the highest tier reached wins (max {MAX_BULK_PERCENT}%).
        </p>
        <div className="mt-4 space-y-2">
          {tiers.map((tier, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2 text-[12.5px] text-ivory/70">
              <span>Buy</span>
              <input
                type="number"
                min={2}
                aria-label="Minimum devices"
                disabled={!canManage}
                className="h-9 w-20 rounded-lg border border-white/12 bg-white/[0.03] px-2 text-ivory"
                value={tier.minQuantity}
                onChange={(event) => setTiers(tiers.map((item, i) => (i === index ? { ...item, minQuantity: Number(event.target.value) } : item)))}
              />
              <span>or more devices →</span>
              <input
                type="number"
                min={1}
                max={MAX_BULK_PERCENT}
                aria-label="Percent off"
                disabled={!canManage}
                className="h-9 w-20 rounded-lg border border-white/12 bg-white/[0.03] px-2 text-ivory"
                value={tier.percent}
                onChange={(event) => setTiers(tiers.map((item, i) => (i === index ? { ...item, percent: Number(event.target.value) } : item)))}
              />
              <span>% off</span>
              {canManage ? (
                <button type="button" aria-label="Remove tier" onClick={() => setTiers(tiers.filter((_, i) => i !== index))} className="rounded-full p-1.5 text-ivory/35 hover:text-red-300">
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </div>
          ))}
          {tiers.length === 0 ? <p className="text-[12px] text-ivory/35">No bulk discounts — customers pay the offer price per device.</p> : null}
        </div>
        {canManage ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={tiers.length >= 6}
              onClick={() => {
                const last = tiers[tiers.length - 1];
                setTiers([...tiers, { minQuantity: (last?.minQuantity ?? 1) + 1, percent: Math.min(MAX_BULK_PERCENT, (last?.percent ?? 3) + 2) }]);
              }}
            >
              <Plus className="size-3.5" /> Add tier
            </Button>
            <Button type="button" size="sm" disabled={pending} onClick={saveTiers}>
              Save bulk discounts
            </Button>
          </div>
        ) : null}
      </div>
      {/* Spin wheel */}
      <div className="surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-medium text-ivory">Subscriber spin wheel</h3>
            <p className="mt-1 max-w-xl text-[12px] text-ivory/40">
              Signed-in WhatsApp subscribers spin once every 30 days for an extra % off, applied after offers and bulk tiers. The
              prize is drawn on the server (smaller prizes are likelier), is single-use and expires. Needs database update 0009.
            </p>
          </div>
          <Badge variant={wheel.enabled ? "success" : "muted"}>{wheel.enabled ? "On" : "Off"}</Badge>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Label htmlFor="sw-seg">Prizes (%, comma separated, max {MAX_SPIN_PERCENT})</Label>
            <input id="sw-seg" disabled={!canManage} className={field} value={segmentsText} onChange={(event) => setSegmentsText(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="sw-days">Valid for (days)</Label>
            <input
              id="sw-days"
              type="number"
              min={1}
              max={30}
              disabled={!canManage}
              className={field}
              value={wheel.validDays}
              onChange={(event) => setWheel({ ...wheel, validDays: Number(event.target.value) })}
            />
          </div>
        </div>
        {canManage ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={() =>
                saveWheel({
                  ...wheel,
                  segments: segmentsText
                    .split(/[,\s]+/)
                    .map(Number)
                    .filter((value) => Number.isFinite(value) && value > 0)
                })
              }
            >
              Save wheel
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => saveWheel({ ...wheel, enabled: !wheel.enabled })}>
              {wheel.enabled ? "Switch off" : "Switch on"}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
