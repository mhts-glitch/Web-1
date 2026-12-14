import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getSupabaseAdminClient } from "../supabase/admin";
import { getRateSettings } from "../rates";
import { siteOrigin } from "../utils";
import { orderUsdAmount } from "../usdc-shared";

/**
 * Card checkout through Paystack. The bank sees an ordinary purchase from the
 * shop (no crypto involved), which is the surest way to avoid declines.
 *
 * Real payments use PAYSTACK_SECRET_KEY (sk_live_…); admin test payments use
 * PAYSTACK_TEST_SECRET_KEY (sk_test_…) with Paystack's test cards.
 * PAYSTACK_CURRENCY is USD by default (needs USD enabled on the Paystack
 * account); set it to KES to charge in shillings at the day's rate instead.
 */
const API = "https://api.paystack.co";

function secretKey(test: boolean) {
  const key = (test ? process.env.PAYSTACK_TEST_SECRET_KEY : process.env.PAYSTACK_SECRET_KEY)?.trim();
  return key && /^sk_(live|test)_/.test(key) ? key : null;
}

export function isCardConfigured({ test = false }: { test?: boolean } = {}) {
  return Boolean(secretKey(test) && getSupabaseAdminClient());
}

function chargeCurrency(): "USD" | "KES" {
  return process.env.PAYSTACK_CURRENCY?.trim().toUpperCase() === "KES" ? "KES" : "USD";
}

async function paystack<T>(path: string, test: boolean, init?: RequestInit): Promise<T> {
  const key = secretKey(test);
  if (!key) throw new Error("Card payments are not configured");
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store"
  });
  const body = (await response.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!response.ok || !body?.status || !body.data) throw new Error(body?.message ?? `Paystack HTTP ${response.status}`);
  return body.data;
}

type OrderRow = {
  id: string;
  reference: string;
  status: string;
  email: string | null;
  currency: string;
  total_local: number;
  total_usd_cents: number;
  notes: string | null;
};

async function loadOrder(reference: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("order_intents")
    .select("id, reference, status, email, currency, total_local, total_usd_cents, notes")
    .eq("reference", reference)
    .maybeSingle();
  return data as OrderRow | null;
}

/** Starts a card payment and returns Paystack's secure checkout URL. */
export async function startCardPayment(input: { reference: string; email?: string | null; test: boolean }) {
  const order = await loadOrder(input.reference);
  if (!order) return { ok: false as const, error: "Order not found." };
  if (order.status === "paid" || order.status === "shipped" || order.status === "delivered") return { ok: false as const, error: "This order is already paid." };
  if (order.status === "cancelled") return { ok: false as const, error: "This order was cancelled." };
  const email = (input.email || order.email || "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false as const, error: "Enter your email address to pay by card (your receipt is sent there)." };

  const usd = orderUsdAmount({ currency: order.currency, totalLocal: Number(order.total_local), totalUsdCents: order.total_usd_cents });
  const currency = chargeCurrency();
  const rate = currency === "KES" ? (await getRateSettings()).rates.KES ?? 129.5 : 1;
  const amountMinor = Math.round(usd * rate * 100);
  const providerReference = `${order.reference}-${randomBytes(3).toString("hex").toUpperCase()}`;

  const data = await paystack<{ authorization_url: string }>("/transaction/initialize", input.test, {
    method: "POST",
    body: JSON.stringify({
      email,
      amount: amountMinor,
      currency,
      reference: providerReference,
      callback_url: `${siteOrigin()}/pay/${order.reference}?card=return`,
      channels: ["card", "apple_pay"],
      metadata: { order_reference: order.reference, test: input.test, cancel_action: `${siteOrigin()}/pay/${order.reference}?card=cancelled` }
    })
  });

  const admin = getSupabaseAdminClient()!;
  await admin.from("card_payments").insert({
    order_id: order.id,
    reference: order.reference,
    provider_reference: providerReference,
    test: input.test,
    amount_minor: amountMinor,
    currency
  });
  if (!order.email) await admin.from("order_intents").update({ email }).eq("id", order.id);
  return { ok: true as const, url: data.authorization_url, providerReference };
}

type VerifyData = {
  status: "success" | "failed" | "abandoned" | "ongoing" | "pending" | "reversed";
  reference: string;
  amount: number;
  currency: string;
  gateway_response?: string;
  channel?: string;
  paid_at?: string;
  authorization?: { brand?: string; country_code?: string; card_type?: string };
};

export type CardVerifyOutcome =
  | { state: "paid"; test: boolean }
  | { state: "pending" }
  | { state: "failed"; reason: string; test: boolean; channel?: string }
  | { state: "not-found" };

/**
 * Asks Paystack for the true result of a payment attempt (never trusting the
 * browser or the webhook body) and marks the order paid if it succeeded for
 * the full amount in the expected currency.
 */
export async function verifyCardPayment(providerReference: string): Promise<CardVerifyOutcome> {
  const admin = getSupabaseAdminClient();
  if (!admin) return { state: "not-found" };
  const { data: record } = await admin.from("card_payments").select("*").eq("provider_reference", providerReference).maybeSingle();
  if (!record) return { state: "not-found" };
  const row = record as { id: string; order_id: string; reference: string; test: boolean; amount_minor: number; currency: string; status: string };
  if (row.status === "success") return { state: "paid", test: row.test };

  const data = await paystack<VerifyData>(`/transaction/verify/${encodeURIComponent(providerReference)}`, row.test);
  const now = new Date().toISOString();
  const common = {
    gateway_response: data.gateway_response ?? null,
    channel: data.channel ?? null,
    card_brand: data.authorization?.brand ?? null,
    card_country: data.authorization?.country_code ?? null,
    updated_at: now
  };

  if (data.status === "success") {
    if (data.amount < row.amount_minor || data.currency !== row.currency) {
      await admin.from("card_payments").update({ ...common, status: "failed" }).eq("id", row.id);
      return { state: "failed", reason: "The amount charged did not match the order. Our team will contact you.", test: row.test };
    }
    await admin.from("card_payments").update({ ...common, status: "success", paid_at: data.paid_at ?? now }).eq("id", row.id);
    const amount = data.amount / 100;
    await admin
      .from("order_intents")
      .update({
        status: "paid",
        final_paid_amount: amount,
        final_paid_currency: data.currency,
        tracking_note: `${row.test ? "TEST payment (no real money): " : ""}Paid ${amount.toFixed(2)} ${data.currency} by ${data.channel === "apple_pay" ? "Apple Pay" : "card"}${data.authorization?.brand ? ` (${data.authorization.brand})` : ""}. Paystack ref ${providerReference}.`,
        updated_at: now
      })
      .eq("id", row.order_id)
      .in("status", ["pending-contact", "awaiting-payment"]);
    return { state: "paid", test: row.test };
  }
  if (data.status === "failed" || data.status === "abandoned" || data.status === "reversed") {
    await admin.from("card_payments").update({ ...common, status: data.status === "abandoned" ? "abandoned" : "failed" }).eq("id", row.id);
    return {
      state: "failed",
      reason: data.gateway_response || (data.status === "abandoned" ? "The payment was not completed." : "The bank declined the payment."),
      test: row.test,
      channel: data.channel
    };
  }
  return { state: "pending" };
}

/** Latest card attempt for an order (for the /pay page after Paystack sends the buyer back). */
export async function latestCardAttempt(reference: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("card_payments")
    .select("provider_reference, status, test")
    .eq("reference", reference)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data as { provider_reference: string; status: string; test: boolean } | null;
}

/** Paystack signs each webhook with HMAC-SHA512 of the raw body, using the secret key. */
export function verifyWebhookSignature(rawBody: string, signature: string | null) {
  if (!signature) return null;
  for (const test of [false, true]) {
    const key = secretKey(test);
    if (!key) continue;
    const expected = createHmac("sha512", key).update(rawBody).digest("hex");
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(signature, "hex");
    if (a.length === b.length && timingSafeEqual(a, b)) return { test };
  }
  return null;
}
