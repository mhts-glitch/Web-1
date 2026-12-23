import "server-only";
import { cookies } from "next/headers";
import { isAllowedAdmin, type SessionUser } from "../auth";
import { getSupabaseAdminClient } from "../supabase/admin";
import { ensureThread, postMessage } from "./engagement";
import { sendWhatsAppTemplate } from "../broadcast";
import { PAY_TEST_COOKIE, onlineRegionAllowed, usdcRegionAllowed } from "../usdc-shared";
import { isUsdcConfigured } from "./usdc";
import { isStripeLiveOn } from "./stripe-admin";
import { isStripeConfigured, type SettleResult } from "./stripe";

/** An admin's browser with test payments switched on (Admin → Payments). */
export async function isPayTestMode(user: SessionUser | null) {
  if (!user || !isAllowedAdmin(user)) return false;
  const store = await cookies();
  return store.get(PAY_TEST_COOKIE)?.value === "1";
}

export type PaymentOptions = { usdc: boolean; card: boolean; test: boolean };

/**
 * Who can pay online. Real buyers: IP outside Africa, on USD pricing (USDC only
 * in the US and Europe). Admins in test mode: anywhere, with test money only.
 */
export async function getPaymentOptions(input: {
  user: SessionUser | null;
  ipCountry: string | null;
  ipContinent: string | null;
  currency: string;
}): Promise<PaymentOptions> {
  const test = await isPayTestMode(input.user);
  const card = (test || onlineRegionAllowed(input)) && isStripeConfigured({ test }) && (test || (await isStripeLiveOn()));
  return {
    usdc: (test || usdcRegionAllowed(input)) && isUsdcConfigured({ test }),
    card,
    test
  };
}

export type PaymentEvent = {
  reference: string;
  method: "usdc" | "card";
  stage: string;
  outcome: "started" | "succeeded" | "failed" | "cancelled";
  provider?: string | null;
  paymentMethod?: string | null;
  reason?: string | null;
  test?: boolean;
  country?: string | null;
};

/** Records a payment attempt; failures and successes also alert the team. */
export async function logPaymentEvent(event: PaymentEvent) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  const row = {
    reference: event.reference,
    method: event.method,
    stage: event.stage.slice(0, 40),
    outcome: event.outcome,
    provider: event.provider?.slice(0, 40) ?? null,
    payment_method: event.paymentMethod?.slice(0, 40) ?? null,
    reason: event.reason?.slice(0, 500) ?? null,
    test: Boolean(event.test),
    country: event.country?.slice(0, 2) ?? null
  };
  await admin.from("payment_events").insert(row).then(
    () => undefined,
    () => undefined
  );
  if (event.outcome === "failed" || event.outcome === "succeeded") await alertTeam(event).catch(() => undefined);
}

/** Records the result of a Stripe payment once, however many times it is checked. */
export async function logStripeOutcome({ status, changed, reason, row }: SettleResult) {
  if (!changed) return;
  const event = {
    reference: row.reference,
    method: "card" as const,
    provider: "stripe",
    paymentMethod: [row.method, row.card_brand].filter(Boolean).join(" ") || null,
    test: row.test,
    country: row.ip_country
  };
  if (status === "paid") await logPaymentEvent({ ...event, stage: "paid", outcome: "succeeded", reason: row.note });
  if (status === "review") await logPaymentEvent({ ...event, stage: "check", outcome: "failed", reason: reason ?? "Check this payment before shipping." });
  if (status === "failed") await logPaymentEvent({ ...event, stage: "bank", outcome: "failed", reason });
  if (status === "disputed") {
    await logPaymentEvent({ ...event, stage: "dispute", outcome: "failed", reason: "The buyer disputed this payment with their bank. Answer it in the Stripe dashboard before the deadline." });
  }
}

/**
 * Tells the team: a message in Admin → Inbox (with its chime), and a WhatsApp
 * message to PAYMENT_ALERT_PHONE when the WhatsApp Cloud API is set up.
 * At most one failure alert per order every 10 minutes.
 */
async function alertTeam(event: PaymentEvent) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  if (event.outcome === "failed") {
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count } = await admin
      .from("payment_events")
      .select("id", { count: "exact", head: true })
      .eq("reference", event.reference)
      .eq("outcome", "failed")
      .gte("created_at", since);
    if ((count ?? 0) > 1) return;
  }

  const { data: order } = await admin
    .from("order_intents")
    .select("customer_name, phone, total_local, currency")
    .eq("reference", event.reference)
    .maybeSingle();
  const who = order ? `${order.customer_name} (${order.phone})` : "the buyer";
  const how = [event.method === "usdc" ? "USDC" : "Online", event.provider, event.paymentMethod].filter(Boolean).join(" · ");
  const prefix = event.test ? "[TEST] " : "";
  const text =
    event.outcome === "succeeded"
      ? `${prefix}Payment received for ${event.reference} from ${who} via ${how}. ${event.reason ?? "Confirm delivery with the customer."}`
      : ["check", "dispute", "refund"].includes(event.stage)
        ? `${prefix}Needs attention: ${event.reference}, ${who}, via ${how}. ${event.reason ?? ""}`.trim()
        : `${prefix}Payment problem on ${event.reference}: ${who} could not pay via ${how} (${event.stage}). Reason: ${event.reason ?? "not given"}. Message them to help them finish.`;

  const thread = await ensureThread({
    visitorName: `${prefix}${event.outcome === "succeeded" ? "Paid" : "Payment problem"} · ${event.reference}`,
    subject: "Payment alert"
  });
  await postMessage({ threadId: thread.id, senderType: "system", body: text, metadata: { kind: "payment-alert", reference: event.reference } });

  const phone = process.env.PAYMENT_ALERT_PHONE;
  if (phone && !event.test) await sendWhatsAppTemplate(phone, "team", text);
}
