import "server-only";
import { getSupabaseAdminClient } from "../supabase/admin";
import { listAllOrders } from "./orders";
import { listInstallments, listTradeIns } from "./tradeins";

export type AnalyticsEvent = {
  name: string;
  path: string;
  sessionId: string;
  countryCode?: string;
  currency?: string;
  productSlug?: string;
  valueUsdCents?: number;
  metadata?: Record<string, unknown>;
};

const memoryEvents: AnalyticsEvent[] = [];

export async function recordEvent(event: AnalyticsEvent) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("analytics_events").insert({
      name: event.name,
      path: event.path,
      session_id: event.sessionId,
      country_code: event.countryCode ?? null,
      currency: event.currency ?? null,
      product_slug: event.productSlug ?? null,
      value_usd_cents: event.valueUsdCents ?? null,
      metadata: event.metadata ?? null
    });
    if (error) console.warn("[mahandi] analytics insert failed", error.message);
    return;
  }
  if (memoryEvents.length > 5000) memoryEvents.shift();
  memoryEvents.push(event);
}

export type FunnelStage = { stage: string; count: number; conversion: number };

export async function getAdminMetrics() {
  const [orders, tradeIns, installments] = await Promise.all([listAllOrders(), listTradeIns(), listInstallments()]);
  const admin = getSupabaseAdminClient();

  const now = Date.now();
  const dayMs = 86_400_000;
  const orders30 = orders.filter((order) => now - new Date(order.createdAt).getTime() < 30 * dayMs);
  const revenue30 = orders30
    .filter((order) => order.status === "paid" || order.status === "delivered" || order.status === "shipped")
    .reduce((sum, order) => sum + order.totalUsdCents, 0);
  const pipelineValue = orders
    .filter((order) => order.status === "pending-contact" || order.status === "awaiting-payment")
    .reduce((sum, order) => sum + order.totalUsdCents, 0);

  let pageViews = 0;
  let productViews = 0;
  let checkoutsStarted = 0;
  let whatsappOpens = 0;

  if (admin) {
    const since = new Date(now - 30 * dayMs).toISOString();
    const [{ data: events }, { data: sessions }] = await Promise.all([
      admin.from("analytics_events").select("name").gte("created_at", since).limit(20_000),
      admin.from("analytics_sessions").select("id").gte("created_at", since).limit(20_000)
    ]);
    const rows = (events ?? []) as Array<{ name: string }>;
    pageViews = rows.filter((event) => event.name === "page_view").length;
    productViews = rows.filter((event) => event.name === "product_view").length;
    checkoutsStarted = rows.filter((event) => event.name === "checkout_started").length;
    whatsappOpens = rows.filter((event) => event.name === "whatsapp_open").length;
    pageViews = Math.max(pageViews, (sessions ?? []).length);
  } else {
    pageViews = memoryEvents.filter((event) => event.name === "page_view").length;
    productViews = memoryEvents.filter((event) => event.name === "product_view").length;
    checkoutsStarted = memoryEvents.filter((event) => event.name === "checkout_started").length;
    whatsappOpens = memoryEvents.filter((event) => event.name === "whatsapp_open").length;
  }

  const orderCount = orders30.length || 1;
  const funnel: FunnelStage[] = [
    { stage: "Store visits", count: Math.max(pageViews, 1), conversion: 100 },
    { stage: "Product views", count: Math.max(productViews, 0), conversion: pageViews ? (productViews / pageViews) * 100 : 0 },
    {
      stage: "Checkouts started",
      count: Math.max(checkoutsStarted, orders30.length),
      conversion: productViews ? (Math.max(checkoutsStarted, orders30.length) / productViews) * 100 : 0
    },
    {
      stage: "Order intents",
      count: orders30.length,
      conversion: Math.max(checkoutsStarted, orders30.length) ? (orders30.length / Math.max(checkoutsStarted, orders30.length)) * 100 : 0
    },
    {
      stage: "WhatsApp confirmed",
      count: whatsappOpens,
      conversion: whatsappOpens ? Math.min(100, (Math.min(whatsappOpens, orderCount) / orderCount) * 100) : 0
    }
  ].map((stage) => ({ ...stage, conversion: Math.round(stage.conversion * 10) / 10 }));

  const countryBreakdown = Object.entries(
    orders.reduce<Record<string, number>>((acc, order) => {
      acc[order.countryCode] = (acc[order.countryCode] ?? 0) + 1;
      return acc;
    }, {})
  )
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count);

  const dailySeries = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(now - (13 - index) * dayMs);
    const key = day.toISOString().slice(0, 10);
    const dayOrders = orders.filter((order) => order.createdAt.slice(0, 10) === key);
    return {
      date: key,
      orders: dayOrders.length,
      value: Math.round(dayOrders.reduce((sum, order) => sum + order.totalUsdCents, 0) / 100)
    };
  });

  return {
    totals: {
      orders: orders.length,
      orders30: orders30.length,
      revenue30Usd: revenue30 / 100,
      pipelineUsd: pipelineValue / 100,
      tradeIns: tradeIns.length,
      installments: installments.length,
      pendingTradeIns: tradeIns.filter((item) => item.status === "submitted" || item.status === "reviewing").length,
      pendingInstallments: installments.filter((item) => item.status === "submitted" || item.status === "reviewing").length,
      conversionRate: pageViews ? Math.round((orders.length / pageViews) * 1000) / 10 : 0
    },
    funnel,
    countryBreakdown,
    dailySeries
  };
}
