import "server-only";
import { CATALOG } from "@/lib/data/catalog";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export type AlertQueueItem = {
  alertId: string;
  product: string;
  phone: string;
  reason: "back-in-stock" | "price-drop";
  whatsappUrl: string;
};

/**
 * Evaluates active price/stock alerts and returns a WhatsApp queue for staff.
 *
 * Outbound messaging stays operator-initiated (`wa.me`), which keeps us within
 * WhatsApp policy without a Business Platform number. When
 * WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID are configured, the same
 * queue can be sent automatically by a template message.
 */
export async function buildAlertQueue(): Promise<AlertQueueItem[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("price_alerts")
    .select("id, product_id, phone, alert_type, target_price_usd_cents")
    .eq("status", "active")
    .limit(500);

  if (error || !data) {
    if (error) console.warn("[mahandi] alert query failed", error.message);
    return [];
  }

  const queue: AlertQueueItem[] = [];
  for (const alert of data as Array<{
    id: string;
    product_id: string;
    phone: string;
    alert_type: string;
    target_price_usd_cents: number | null;
  }>) {
    const product = CATALOG.find((entry) => entry.id === alert.product_id || entry.slug === alert.product_id);
    if (!product) continue;

    const inStock = product.variants.some((variant) => variant.stock > 0);
    const lowest = Math.min(...product.variants.map((variant) => variant.priceUsdCents));
    const digits = alert.phone.replace(/\D/g, "");
    if (!digits) continue;

    if (alert.alert_type === "back-in-stock" && inStock) {
      queue.push({
        alertId: alert.id,
        product: product.name,
        phone: alert.phone,
        reason: "back-in-stock",
        whatsappUrl: `https://wa.me/${digits}?text=${encodeURIComponent(
          `${product.name} is back in stock at MAHANDI TECH SUPPLIERS. Would you like us to reserve it for you?`
        )}`
      });
      continue;
    }

    if (alert.alert_type === "price-drop" && alert.target_price_usd_cents && lowest <= alert.target_price_usd_cents) {
      queue.push({
        alertId: alert.id,
        product: product.name,
        phone: alert.phone,
        reason: "price-drop",
        whatsappUrl: `https://wa.me/${digits}?text=${encodeURIComponent(
          `${product.name} has reached your target price at MAHANDI TECH SUPPLIERS. Shall we prepare an order for you?`
        )}`
      });
    }
  }

  return queue;
}

/** Marks alerts as notified once staff have actioned them. */
export async function markAlertsNotified(ids: string[]) {
  const admin = getSupabaseAdminClient();
  if (!admin || ids.length === 0) return;
  const { error } = await admin.from("price_alerts").update({ status: "notified" }).in("id", ids);
  if (error) console.warn("[mahandi] alert status update failed", error.message);
}
