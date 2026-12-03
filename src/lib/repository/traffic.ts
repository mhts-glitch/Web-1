import "server-only";
import { getSupabaseAdminClient } from "../supabase/admin";
import { getCountry } from "../constants";

type EventRow = {
  name: string;
  path: string | null;
  session_id: string | null;
  country_code: string | null;
  product_slug: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type TrafficReport = {
  rangeDays: number;
  configured: boolean;
  totals: {
    pageViews: number;
    visitors: number;
    sessions: number;
    liveNow: number;
    today: number;
    pagesPerSession: number;
    addToCart: number;
    orders: number;
  };
  daily: Array<{ date: string; views: number; visitors: number }>;
  topPages: Array<{ path: string; views: number }>;
  topProducts: Array<{ slug: string; views: number }>;
  countries: Array<{ code: string; name: string; flag: string; visitors: number }>;
  cities: Array<{ city: string; visitors: number }>;
  devices: Array<{ device: string; visitors: number }>;
  sources: Array<{ source: string; visits: number }>;
  recent: Array<{ at: string; path: string; country: string; device: string }>;
};

function top<T extends string>(map: Map<T, number>, limit: number) {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

/** Aggregates first-party analytics events into the admin traffic view. */
export async function getTrafficReport(rangeDays = 30): Promise<TrafficReport> {
  const admin = getSupabaseAdminClient();
  const empty: TrafficReport = {
    rangeDays,
    configured: Boolean(admin),
    totals: { pageViews: 0, visitors: 0, sessions: 0, liveNow: 0, today: 0, pagesPerSession: 0, addToCart: 0, orders: 0 },
    daily: [],
    topPages: [],
    topProducts: [],
    countries: [],
    cities: [],
    devices: [],
    sources: [],
    recent: []
  };
  if (!admin) return empty;

  const now = Date.now();
  const since = new Date(now - rangeDays * 86_400_000).toISOString();
  const rows: EventRow[] = [];
  // Page through up to 50k events; plenty for a boutique store.
  for (let page = 0; page < 10; page++) {
    const { data, error } = await admin
      .from("analytics_events")
      .select("name, path, session_id, country_code, product_slug, metadata, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .range(page * 5000, page * 5000 + 4999);
    if (error) {
      console.warn("[mahandi] traffic query failed", error.message);
      break;
    }
    rows.push(...((data ?? []) as EventRow[]));
    if (!data || data.length < 5000) break;
  }

  const visitorOf = (row: EventRow) => String(row.metadata?.visitorId ?? row.session_id ?? "anon");
  const views = rows.filter((row) => row.name === "page_view");
  const visitors = new Set(views.map(visitorOf));
  const sessions = new Set(views.map((row) => row.session_id ?? ""));
  const todayKey = new Date().toISOString().slice(0, 10);

  const byDay = new Map<string, { views: number; visitors: Set<string> }>();
  for (let index = rangeDays - 1; index >= 0; index--) {
    byDay.set(new Date(now - index * 86_400_000).toISOString().slice(0, 10), { views: 0, visitors: new Set() });
  }
  const pages = new Map<string, number>();
  const products = new Map<string, number>();
  const countryVisitors = new Map<string, Set<string>>();
  const cityVisitors = new Map<string, Set<string>>();
  const deviceVisitors = new Map<string, Set<string>>();
  const sources = new Map<string, number>();

  for (const row of views) {
    const visitor = visitorOf(row);
    const day = byDay.get(row.created_at.slice(0, 10));
    if (day) {
      day.views += 1;
      day.visitors.add(visitor);
    }
    const path = (row.path ?? "/").split("?")[0] || "/";
    pages.set(path, (pages.get(path) ?? 0) + 1);
    const country = String(row.metadata?.ipCountry ?? row.country_code ?? "??");
    if (!countryVisitors.has(country)) countryVisitors.set(country, new Set());
    countryVisitors.get(country)!.add(visitor);
    const city = row.metadata?.city ? String(row.metadata.city) : null;
    if (city) {
      const key = `${city}, ${country}`;
      if (!cityVisitors.has(key)) cityVisitors.set(key, new Set());
      cityVisitors.get(key)!.add(visitor);
    }
    const device = String(row.metadata?.device ?? "unknown");
    if (!deviceVisitors.has(device)) deviceVisitors.set(device, new Set());
    deviceVisitors.get(device)!.add(visitor);
    const source = row.metadata?.source ? String(row.metadata.source) : null;
    if (source && source !== "internal") sources.set(source, (sources.get(source) ?? 0) + 1);
  }
  for (const row of rows) {
    if (row.name === "product_view" && row.product_slug) products.set(row.product_slug, (products.get(row.product_slug) ?? 0) + 1);
  }

  const toCounts = (map: Map<string, Set<string>>) => new Map(Array.from(map.entries()).map(([key, set]) => [key, set.size]));

  return {
    rangeDays,
    configured: true,
    totals: {
      pageViews: views.length,
      visitors: visitors.size,
      sessions: sessions.size,
      liveNow: new Set(views.filter((row) => now - Date.parse(row.created_at) < 5 * 60_000).map(visitorOf)).size,
      today: new Set(views.filter((row) => row.created_at.startsWith(todayKey)).map(visitorOf)).size,
      pagesPerSession: sessions.size ? Math.round((views.length / sessions.size) * 10) / 10 : 0,
      addToCart: rows.filter((row) => row.name === "add_to_cart").length,
      orders: rows.filter((row) => row.name === "order_created").length
    },
    daily: Array.from(byDay.entries()).map(([date, value]) => ({ date, views: value.views, visitors: value.visitors.size })),
    topPages: top(pages, 10).map(([path, count]) => ({ path, views: count })),
    topProducts: top(products, 8).map(([slug, count]) => ({ slug, views: count })),
    countries: top(toCounts(countryVisitors), 12).map(([code, count]) => {
      const known = getCountry(code);
      const isKnown = known.code === code;
      return { code, name: isKnown ? known.name : code, flag: isKnown ? known.flag : "🌍", visitors: count };
    }),
    cities: top(toCounts(cityVisitors), 10).map(([city, count]) => ({ city, visitors: count })),
    devices: top(toCounts(deviceVisitors), 4).map(([device, count]) => ({ device, visitors: count })),
    sources: top(sources, 8).map(([source, count]) => ({ source, visits: count })),
    recent: views.slice(0, 15).map((row) => ({
      at: row.created_at,
      path: row.path ?? "/",
      country: String(row.metadata?.ipCountry ?? row.country_code ?? "—"),
      device: String(row.metadata?.device ?? "—")
    }))
  };
}
