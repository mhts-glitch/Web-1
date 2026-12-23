import "server-only";
import { getSupabaseAdminClient } from "./admin";
import { SUPABASE_URL } from "@/lib/env";
import { SUPABASE_SECRET_KEY, describeAdminKeySource } from "@/lib/env.server";
import { CATALOG } from "@/lib/data/catalog";
import { FALLBACK_RATES } from "@/lib/constants";
import { createOrderIntent } from "@/lib/repository/orders";
import { classifyOrderFailure } from "@/lib/order-failures";

/** Every table the application reads or writes. */
export const REQUIRED_TABLES = [
  "order_intents",
  "order_items",
  "order_status_history",
  "countries",
  "currencies",
  "exchange_rates",
  "fx_rate_history",
  "payment_methods",
  "country_payment_methods",
  "store_settings",
  "products",
  "product_variants",
  "product_media",
  "reviews",
  "trade_in_requests",
  "trade_in_valuation_rules",
  "installment_applications",
  "installment_plans",
  "chat_threads",
  "chat_messages",
  "price_alerts",
  "analytics_events",
  "analytics_sessions",
  "daily_metric_rollups",
  "admin_audit_logs",
  "profiles",
  "addresses",
  "wishlists",
  "payment_events",
  "stripe_payments",
  "stripe_catalog",
  "stripe_webhooks"
] as const;

export type TableCheck = {
  table: string;
  ok: boolean;
  rows: number | null;
  code: string | null;
  message: string | null;
};

export async function checkTables(): Promise<TableCheck[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return REQUIRED_TABLES.map((table) => ({
      table,
      ok: false,
      rows: null,
      code: "not_configured",
      message: "Supabase admin client is not configured"
    }));
  }

  return Promise.all(
    REQUIRED_TABLES.map(async (table) => {
      // A real GET, not a HEAD: PostgREST answers a HEAD request for a table it
      // cannot see with 404 and no body, which the client reports as "no error,
      // no count" — a missing table would look healthy. Only a count proves the
      // table is visible to the API.
      const { count, error } = await admin.from(table).select("*", { count: "exact" }).limit(1);
      if (error) return { table, ok: false, rows: null, code: error.code ?? null, message: error.message };
      if (count === null) {
        return {
          table,
          ok: false,
          rows: null,
          code: "not_visible",
          message: "The API answered without a row count: the table is not in its schema cache"
        };
      }
      return { table, ok: true, rows: count, code: null, message: null };
    })
  );
}

/** Names and shape of the privileged key — never the key itself. */
export function describeSecretKey() {
  const source = describeAdminKeySource();
  const key = SUPABASE_SECRET_KEY;
  if (!key) return { source, kind: "missing" as const };
  if (key.startsWith("sb_secret_")) return { source, kind: "secret" as const };
  if (key.startsWith("sb_publishable_")) return { source, kind: "publishable" as const };

  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1] as string, "base64url").toString("utf8")) as {
        role?: string;
        exp?: number;
      };
      return {
        source,
        kind: "jwt" as const,
        role: payload.role ?? null,
        expiresAt: payload.exp ? new Date(payload.exp * 1000).toISOString() : null
      };
    } catch {
      // Not a JWT; fall through.
    }
  }
  return { source, kind: "unknown" as const };
}

export function describeProject() {
  if (!SUPABASE_URL) return "missing";
  try {
    return new URL(SUPABASE_URL).host;
  } catch {
    return "invalid-url";
  }
}

export type WriteProbe = {
  attempted: boolean;
  ok?: boolean;
  code?: string;
  message?: string;
  reference?: string;
  cleanedUp?: boolean | null;
};

async function deleteOrder(id: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { error } = await admin.from("order_intents").delete().eq("id", id);
  return !error;
}

/**
 * Runs the real order insert — the same code path as POST /api/orders — and
 * removes the row it created. A read can succeed where a write fails (policies,
 * triggers, constraints), so this is the only check that proves checkout works.
 */
export async function probeOrderWrite(): Promise<WriteProbe> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return {
      attempted: true,
      ok: false,
      code: "not_configured",
      message: "Supabase admin client is not configured; orders are kept in memory only."
    };
  }

  const product = CATALOG[0];
  const variant = product?.variants[0];
  if (!product || !variant) return { attempted: true, ok: false, code: "no_catalog", message: "Catalog is empty" };

  let orderId: string | null = null;
  try {
    const { order } = await createOrderIntent({
      data: {
        fullName: "Health check",
        phone: "+254700000000",
        email: "",
        countryCode: "KE",
        city: "Mombasa",
        address: "",
        notes: "Automated database health check. Safe to delete.",
        paymentMethod: "M-Pesa",
        items: [{ productId: product.id, variantId: variant.id, quantity: 1, purchaseType: "full" }]
      },
      userId: null,
      currency: "KES",
      unitsPerUsd: FALLBACK_RATES.KES,
      markupBps: 0
    });
    orderId = order.id;
    return { attempted: true, ok: true, reference: order.reference, cleanedUp: await deleteOrder(order.id) };
  } catch (error) {
    const failure = classifyOrderFailure(error);
    return {
      attempted: true,
      ok: false,
      code: failure.code,
      message: failure.detail,
      cleanedUp: orderId ? await deleteOrder(orderId) : null
    };
  }
}
