import Link from "next/link";
import { Activity, Eye, MousePointerClick, ShoppingBag, Users, Zap } from "lucide-react";
import { getTrafficReport } from "@/lib/repository/traffic";
import { TrafficChart } from "@/components/admin/metrics-charts";
import { CATALOG } from "@/lib/data/catalog";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const RANGES = [7, 30, 90];

function Bars({ rows, total, label }: { rows: Array<{ key: string; value: number; lead?: string }>; total: number; label: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-[12px] text-ivory/35">No {label} yet.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="min-w-0 truncate text-ivory/75">
              {row.lead ? <span className="mr-1.5">{row.lead}</span> : null}
              {row.key}
            </span>
            <span className="shrink-0 tabular-nums text-ivory/55">{row.value.toLocaleString()}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
            <div className="h-full rounded-full bg-gradient-to-r from-champagne-dark to-champagne" style={{ width: `${Math.max(4, (row.value / Math.max(total, 1)) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function AdminTrafficPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days } = await searchParams;
  const range = RANGES.includes(Number(days)) ? Number(days) : 30;
  const report = await getTrafficReport(range);
  const names = new Map(CATALOG.map((product) => [product.slug, product.name]));

  const cards = [
    { label: "Live now", value: report.totals.liveNow, hint: "Active in the last 5 minutes", icon: Zap, live: true },
    { label: "Visitors today", value: report.totals.today, hint: "Unique devices since midnight UTC", icon: Activity },
    { label: `Visitors · ${range}d`, value: report.totals.visitors, hint: `${report.totals.sessions.toLocaleString()} sessions`, icon: Users },
    { label: `Page views · ${range}d`, value: report.totals.pageViews, hint: `${report.totals.pagesPerSession} pages / session`, icon: Eye },
    { label: "Added to bag", value: report.totals.addToCart, hint: "Add-to-bag clicks", icon: MousePointerClick },
    { label: "Orders started", value: report.totals.orders, hint: "Reservations created", icon: ShoppingBag }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-medium text-ivory">Website traffic</h2>
          <p className="mt-1 text-[12.5px] text-ivory/40">
            First-party analytics: no cookies banner needed, no third-party trackers. Admin pages are never counted.
          </p>
        </div>
        <div className="flex rounded-full border border-white/10 p-1">
          {RANGES.map((value) => (
            <Link
              key={value}
              href={`/admin/traffic?days=${value}`}
              className={cn("rounded-full px-3.5 py-1.5 text-[12px]", value === range ? "bg-ivory text-ink" : "text-ivory/55 hover:text-ivory")}
            >
              {value} days
            </Link>
          ))}
        </div>
      </div>

      {!report.configured ? (
        <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4 text-[12.5px] text-amber-100/80">
          Local mode: traffic is stored only when Supabase is connected.
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="surface relative overflow-hidden p-5">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] uppercase tracking-[0.18em] text-ivory/35">{card.label}</p>
              <span className="relative grid place-items-center">
                {card.live ? <span className="absolute size-3 animate-ping rounded-full bg-emerald-400/50" /> : null}
                <card.icon className={cn("relative size-4", card.live ? "text-emerald-300" : "text-champagne")} />
              </span>
            </div>
            <p className="mt-3 text-[28px] font-medium tabular-nums text-ivory">{card.value.toLocaleString()}</p>
            <p className="mt-1 text-[11px] text-ivory/35">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="surface p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[13.5px] font-medium text-ivory">Visitors & page views</h3>
          <span className="flex gap-3 text-[10.5px] text-ivory/40">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-champagne" /> Views</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald-300" /> Visitors</span>
          </span>
        </div>
        <TrafficChart data={report.daily} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <h3 className="mb-4 text-[13.5px] font-medium text-ivory">Countries</h3>
          <Bars rows={report.countries.map((row) => ({ key: row.name, value: row.visitors, lead: row.flag }))} total={report.countries[0]?.visitors ?? 1} label="countries" />
        </div>
        <div className="surface p-5">
          <h3 className="mb-4 text-[13.5px] font-medium text-ivory">Cities</h3>
          <Bars rows={report.cities.map((row) => ({ key: row.city, value: row.visitors }))} total={report.cities[0]?.visitors ?? 1} label="cities" />
        </div>
        <div className="surface p-5">
          <h3 className="mb-4 text-[13.5px] font-medium text-ivory">Top pages</h3>
          <Bars rows={report.topPages.map((row) => ({ key: row.path, value: row.views }))} total={report.topPages[0]?.views ?? 1} label="pages" />
        </div>
        <div className="surface p-5">
          <h3 className="mb-4 text-[13.5px] font-medium text-ivory">Most viewed devices</h3>
          <Bars rows={report.topProducts.map((row) => ({ key: names.get(row.slug) ?? row.slug, value: row.views }))} total={report.topProducts[0]?.views ?? 1} label="product views" />
        </div>
        <div className="surface p-5">
          <h3 className="mb-4 text-[13.5px] font-medium text-ivory">Traffic sources</h3>
          <Bars rows={report.sources.map((row) => ({ key: row.source, value: row.visits }))} total={report.sources[0]?.visits ?? 1} label="sources" />
        </div>
        <div className="surface p-5">
          <h3 className="mb-4 text-[13.5px] font-medium text-ivory">Devices</h3>
          <Bars rows={report.devices.map((row) => ({ key: row.device, value: row.visitors }))} total={report.totals.visitors || 1} label="devices" />
        </div>
      </div>

      <div className="surface overflow-x-auto">
        <h3 className="px-5 pt-5 text-[13.5px] font-medium text-ivory">Latest page views</h3>
        <table className="mt-3 w-full min-w-[520px] text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/8 text-[10px] uppercase tracking-[0.14em] text-ivory/30">
              <th className="px-5 py-2.5 font-normal">Time</th>
              <th className="px-5 py-2.5 font-normal">Page</th>
              <th className="px-5 py-2.5 font-normal">Country</th>
              <th className="px-5 py-2.5 font-normal">Device</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {report.recent.map((row, index) => (
              <tr key={`${row.at}-${index}`}>
                <td className="px-5 py-2.5 text-ivory/45">{new Date(row.at).toLocaleString("en-GB", { timeZone: "Africa/Nairobi", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" })}</td>
                <td className="px-5 py-2.5 text-ivory/75">{row.path}</td>
                <td className="px-5 py-2.5 text-ivory/50">{row.country}</td>
                <td className="px-5 py-2.5 text-ivory/50">{row.device}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {report.recent.length === 0 ? <p className="p-5 text-[12px] text-ivory/35">No visits recorded yet.</p> : null}
      </div>
    </div>
  );
}
