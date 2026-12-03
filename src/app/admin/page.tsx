import Link from "next/link";
import { ArrowUpRight, Percent, ShoppingBag, Wallet } from "lucide-react";
import { getAdminMetrics } from "@/lib/repository/analytics";
import { CountryChart, FunnelChart, RevenueChart } from "@/components/admin/metrics-charts";
import { MEDIA_PENDING } from "@/lib/data/media";
import { getPromoConfigFresh } from "@/lib/repository/promotions";
import { listWhatsappSubscribers } from "@/lib/repository/users";
import { livePromotions } from "@/lib/promotions";

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [metrics, params, promoConfig, subscribers] = await Promise.all([
    getAdminMetrics(),
    searchParams,
    getPromoConfigFresh().catch(() => ({ promotions: [], bulkTiers: [] })),
    listWhatsappSubscribers().catch(() => [])
  ]);
  const live = livePromotions(promoConfig);

  const cards = [
    { label: "Net revenue (30d)", value: `$${metrics.totals.revenue30Usd.toLocaleString()}`, hint: "Paid, shipped, delivered", icon: Percent },
    { label: "Open pipeline", value: `$${metrics.totals.pipelineUsd.toLocaleString()}`, hint: "Pending & awaiting payment", icon: ShoppingBag },
    { label: "Order intents", value: metrics.totals.orders, hint: `${metrics.totals.orders30} in last 30 days`, icon: ArrowUpRight },
    {
      label: "Conversion",
      value: `${metrics.totals.conversionRate}%`,
      hint: "Visit → order intent",
      icon: Wallet
    }
  ];

  return (
    <div className="space-y-6">
      {params.error === "owner_only" ? (
        <div role="alert" className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4 text-[12.5px] text-amber-100/80">
          That action is reserved for administrators. Staff accounts can view, but not change, offers, roles and the database.
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/admin/promotions" className="surface group p-4 transition-colors hover:border-champagne/30">
          <p className="text-[10.5px] uppercase tracking-[0.18em] text-ivory/35">Live offers</p>
          <p className="mt-2 text-[15px] text-ivory">
            {live.length ? live.map((promotion) => `${promotion.title} (-${promotion.discountPercent}%)`).join(" · ") : "None running"}
          </p>
          <p className="mt-1 text-[11px] text-champagne-light group-hover:underline">Manage offers →</p>
        </Link>
        <Link href="/admin/broadcasts" className="surface group p-4 transition-colors hover:border-champagne/30">
          <p className="text-[10.5px] uppercase tracking-[0.18em] text-ivory/35">WhatsApp subscribers</p>
          <p className="mt-2 text-[22px] font-medium text-ivory">{subscribers.length}</p>
          <p className="mt-1 text-[11px] text-champagne-light group-hover:underline">Send an update →</p>
        </Link>
        <Link href="/admin/traffic" className="surface group p-4 transition-colors hover:border-champagne/30">
          <p className="text-[10.5px] uppercase tracking-[0.18em] text-ivory/35">Visitors</p>
          <p className="mt-2 text-[15px] text-ivory">Live traffic, pages, countries & devices</p>
          <p className="mt-1 text-[11px] text-champagne-light group-hover:underline">Open traffic →</p>
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="surface p-5">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] uppercase tracking-[0.18em] text-ivory/35">{card.label}</p>
              <card.icon className="size-3.5 text-champagne" />
            </div>
            <p className="mt-3 text-[26px] font-medium text-ivory">{card.value}</p>
            <p className="mt-1 text-[11px] text-ivory/35">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-medium text-ivory">Order value · 14 days</h2>
            <span className="text-[10.5px] uppercase tracking-[0.16em] text-ivory/30">USD</span>
          </div>
          <RevenueChart data={metrics.dailySeries} />
        </div>
        <div className="surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-medium text-ivory">Conversion funnel · 30 days</h2>
            <span className="text-[10.5px] uppercase tracking-[0.16em] text-ivory/30">Sessions</span>
          </div>
          <FunnelChart data={metrics.funnel} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="surface p-5">
          <h2 className="text-[13.5px] font-medium text-ivory">Demand by market</h2>
          <CountryChart data={metrics.countryBreakdown} />
        </div>
        <div className="space-y-3">
          <div className="surface p-5">
            <h2 className="text-[13.5px] font-medium text-ivory">Queues</h2>
            <ul className="mt-3 space-y-2.5 text-[12.5px]">
              <li className="flex items-center justify-between">
                <Link href="/admin/trade-ins" className="text-ivory/60 hover:text-ivory">Trade-in reviews</Link>
                <span className="text-champagne-light">{metrics.totals.pendingTradeIns}</span>
              </li>
              <li className="flex items-center justify-between">
                <Link href="/admin/installments" className="text-ivory/60 hover:text-ivory">Installment applications</Link>
                <span className="text-champagne-light">{metrics.totals.pendingInstallments}</span>
              </li>
              <li className="flex items-center justify-between">
                <Link href="/admin/orders" className="text-ivory/60 hover:text-ivory">Orders awaiting contact</Link>
                <span className="text-champagne-light">{metrics.totals.orders30}</span>
              </li>
              <li className="flex items-center justify-between">
                <Link href="/admin/media" className="text-ivory/60 hover:text-ivory">Media awaiting photography</Link>
                <span className="text-amber-200">{MEDIA_PENDING.length}</span>
              </li>
            </ul>
          </div>
          <div className="surface p-5">
            <h2 className="text-[13.5px] font-medium text-ivory">Operating notes</h2>
            <ul className="mt-3 space-y-2 text-[11.5px] leading-relaxed text-ivory/40">
              <li>· Prices are stored in USD cents; local totals are recomputed server-side at order time.</li>
              <li>· Every reservation stores its FX snapshot, so historical totals never drift.</li>
              <li>· Payment instructions are only issued by a signed-in staff member.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}