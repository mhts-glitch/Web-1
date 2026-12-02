import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { CATALOG } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Evaluates active alerts and returns the WhatsApp queue for the admin team.
 * Messages are user-initiated: the operator taps the link and sends from the
 * verified business number, which keeps us compliant with WhatsApp policy.
 */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });

  const admin = getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ ok: true, queue: [], note: "Persistence not configured" });

  const { data } = await admin.from("price_alerts").select("*").eq("status", "active").limit(500);
  const alerts = (data ?? []) as Array<{
    id: string;
    product_id: string;
    phone: string;
    alert_type: string;
    target_price_usd_cents: number | null;
  }>;

  const queue = alerts.flatMap((alert) => {
    const product = CATALOG.find((entry) => entry.id === alert.product_id || entry.slug === alert.product_id);
    if (!product) return [];
    const inStock = product.variants.some((variant) => variant.stock > 0);
    const lowest = Math.min(...product.variants.map((variant) => variant.priceUsdCents));

    if (alert.alert_type === "back-in-stock" && inStock) {
      return [
        {
          alertId: alert.id,
          product: product.name,
          phone: alert.phone,
          reason: "back-in-stock",
          whatsappUrl: `https://wa.me/${alert.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
            `${product.name} is back in stock at MAHANDI TECH SUPPLIERS. Would you like us to reserve it for you?`
          )}`
        }
      ];
    }

    if (alert.alert_type === "price-drop" && alert.target_price_usd_cents && lowest <= alert.target_price_usd_cents) {
      return [
        {
          alertId: alert.id,
          product: product.name,
          phone: alert.phone,
          reason: "price-drop",
          whatsappUrl: `https://wa.me/${alert.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
            `${product.name} has reached your target price at MAHANDI TECH SUPPLIERS. Shall we prepare an order for you?`
          )}`
        }
      ];
    }

    return [];
  });

  return NextResponse.json({ ok: true, queue, generatedAt: new Date().toISOString() });
}