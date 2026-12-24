import "server-only";
import { createHash } from "node:crypto";
import type Stripe from "stripe";
import { getSupabaseAdminClient } from "../supabase/admin";
import { getVariantById } from "../data/catalog";
import { AFRICAN_COUNTRIES, countryName } from "../geo";
import { FALLBACK_COUNTRY, LOGISTICS } from "../constants";
import { siteOrigin } from "../utils";
import { orderUsdAmount, TEST_ORDER_NOTE } from "../usdc-shared";
import { hasStripeKey, requireStripe, stripeClient } from "../stripe/client";
import {
  buildStripeLines,
  conditionLabel,
  installmentShareCents,
  publicImage,
  refundAmountMinor,
  resolveStatus,
  sessionUsdCents,
  type StripeLine,
  type StripeMode,
  type StripePaymentStatus
} from "../stripe/core";

/**
 * Online payment through Stripe Checkout, Stripe's own hosted payment page.
 *
 * Stripe is always asked for the true result; neither the browser nor the body
 * of a webhook is trusted. An order becomes paid only when Stripe says the full
 * amount was paid.
 */

const modeOf = (test: boolean): StripeMode => (test ? "test" : "live");

export function isStripeConfigured({ test = false }: { test?: boolean } = {}) {
  return Boolean(hasStripeKey(modeOf(test)) && getSupabaseAdminClient());
}

export type StripePaymentRow = {
  id: string;
  order_id: string;
  reference: string;
  session_id: string;
  payment_intent_id: string | null;
  charge_id: string | null;
  test: boolean;
  amount_usd_cents: number;
  buyer_amount_minor: number | null;
  buyer_currency: string | null;
  status: StripePaymentStatus;
  method: string | null;
  card_brand: string | null;
  card_country: string | null;
  ip_country: string | null;
  shipping: { name?: string | null; address?: Record<string, string | null> | null } | null;
  refunded_usd_cents: number;
  refund_reason: string | null;
  note: string | null;
  paid_at: string | null;
  created_at: string;
};

type OrderRow = {
  id: string;
  reference: string;
  status: string;
  email: string | null;
  country_code: string;
  currency: string;
  purchase_type: string;
  total_local: number;
  total_usd_cents: number;
  shipping_usd_cents: number;
  notes: string | null;
};

type OrderItemRow = {
  variant_id: string | null;
  quantity: number;
  unit_price_usd_cents: number;
  purchase_type: string | null;
  configuration: {
    installment?: { depositPercent?: number; months?: number } | null;
    tradeIn?: { model?: string; estimatedCreditUsdCents?: number } | null;
  } | null;
  product_snapshot: { name?: string; image?: string } | null;
  variant_snapshot: { storage?: string; color?: string; condition?: string; sku?: string } | null;
};

const MONEY_TAKEN: StripePaymentStatus[] = ["paid", "review", "partially_refunded", "refunded", "disputed"];

function db() {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error("The database is not configured");
  return admin;
}

async function rowsFor(reference: string): Promise<StripePaymentRow[]> {
  const { data, error } = await db()
    .from("stripe_payments")
    .select("*")
    .eq("reference", reference)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  return (data ?? []) as StripePaymentRow[];
}

/** Opens Stripe's payment page for an order, or returns the page that is already open. */
export async function startStripePayment(input: {
  reference: string;
  email?: string | null;
  test: boolean;
  origin: string;
  ipCountry: string | null;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const admin = db();
  const { data } = await admin
    .from("order_intents")
    .select("id, reference, status, email, country_code, currency, purchase_type, total_local, total_usd_cents, shipping_usd_cents, notes")
    .eq("reference", input.reference)
    .maybeSingle();
  const order = data as OrderRow | null;
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status === "cancelled") return { ok: false, error: "This order was cancelled." };
  if (order.status !== "pending-contact" && order.status !== "awaiting-payment") return { ok: false, error: "This order is already paid." };

  // Test money must never pay a real order, and real money must never pay a test one.
  const isTestOrder = (order.notes ?? "").includes(TEST_ORDER_NOTE);
  if (isTestOrder !== input.test) {
    return {
      ok: false,
      error: input.test
        ? "Test mode is on, but this is a real order. Turn test mode off in Admin → Payments, or place a new test order."
        : "This is a test order. Turn test mode on in Admin → Payments to pay it."
    };
  }
  if (!input.test && order.country_code !== FALLBACK_COUNTRY) {
    return { ok: false, error: "Online payment is for deliveries outside Africa. Our team will send you the payment details for your country." };
  }
  // Full, trade-in (net of the estimated credit already in the order total) and
  // installment (deposit due today, computed below) orders can all pay online.
  if (!["full", "installment", "trade-in"].includes(order.purchase_type)) {
    return { ok: false, error: "This order cannot be paid online. Please message us on WhatsApp." };
  }

  const email = (input.email || order.email || "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "Enter your email address. Your receipt is sent there." };

  // Never leave two payment pages open for one order: reuse, or stop if money is already moving.
  const earlier = await rowsFor(order.reference);
  for (const row of earlier) {
    if (row.status === "failed" || row.status === "expired") continue;
    const { status, session } = await settleStripePayment(row);
    if (MONEY_TAKEN.includes(status)) return { ok: false, error: "This order is already paid." };
    if (status === "processing") return { ok: false, error: "Your payment is already being processed. You do not need to pay again." };
    if (status === "open" && session?.url) return { ok: true, url: session.url };
  }

  const stripe = requireStripe(modeOf(input.test));
  const { data: itemData, error: itemError } = await admin
    .from("order_items")
    .select("variant_id, quantity, unit_price_usd_cents, purchase_type, configuration, product_snapshot, variant_snapshot")
    .eq("order_id", order.id);
  if (itemError) throw new Error(itemError.message);

  const totalCents = Math.round(
    orderUsdAmount({ currency: order.currency, totalLocal: Number(order.total_local), totalUsdCents: order.total_usd_cents }) * 100
  );
  const shippingCents = Math.min(order.shipping_usd_cents, totalCents - 1);
  const items = (itemData ?? []) as OrderItemRow[];
  const sourceLines = items.map((item) => {
    const found = item.variant_id ? getVariantById(item.variant_id) : null;
    const variant = item.variant_snapshot ?? {};
    const parts = [variant.storage, variant.color, variant.condition ? conditionLabel(variant.condition) : null].filter(Boolean);
    return {
      variantId: item.variant_id,
      name: item.product_snapshot?.name || "Device",
      description: [parts.join(" · "), variant.sku ? `SKU ${variant.sku}` : null].filter(Boolean).join(" · ") || "MAHANDI TECH SUPPLIERS",
      image: publicImage(found?.product.colorImages[found.variant.color] ?? item.product_snapshot?.image, siteOrigin()),
      unitCents: item.unit_price_usd_cents,
      quantity: item.quantity
    };
  });

  // What is due in this Stripe session today. Full and trade-in orders pay the
  // order total (trade-in already has its estimated credit deducted there);
  // installment orders pay only each line's deposit share now, so the balance
  // stays outstanding instead of charging the whole price at once.
  const installmentItem = items.find((item) => item.purchase_type === "installment");
  const tradeInCreditCents = items.reduce(
    (sum, item) =>
      sum + (item.purchase_type === "trade-in" ? Math.max(0, item.configuration?.tradeIn?.estimatedCreditUsdCents ?? 0) : 0),
    0
  );
  let lines: StripeLine[];
  let payableNowCents = totalCents;
  if (installmentItem) {
    const desired = items.map((item) => {
      const gross = item.unit_price_usd_cents * item.quantity;
      if (item.purchase_type === "installment") return installmentShareCents(gross, item.configuration?.installment?.depositPercent);
      if (item.purchase_type === "trade-in") {
        return Math.max(0, gross - Math.max(0, item.configuration?.tradeIn?.estimatedCreditUsdCents ?? 0));
      }
      return gross;
    });
    const desiredTotal = desired.reduce((sum, value) => sum + value, 0);
    if (desiredTotal <= 0) return { ok: false, error: "There is nothing to pay online for this order. Please message us on WhatsApp." };
    lines = buildStripeLines(
      sourceLines.map((line, index) => ({ ...line, unitCents: Math.floor(desired[index]! / line.quantity) })),
      desiredTotal
    );
    payableNowCents = desiredTotal + shippingCents;
  } else {
    lines = buildStripeLines(sourceLines, totalCents - shippingCents);
  }
  const installment = installmentItem
    ? {
        depositPercent: Math.min(
          90,
          Math.max(10, Math.round(installmentItem.configuration?.installment?.depositPercent ?? 40))
        ),
        months: Math.min(24, Math.max(3, Math.round(installmentItem.configuration?.installment?.months ?? 6)))
      }
    : undefined;

  const { data: synced } = await admin
    .from("stripe_catalog")
    .select("variant_id, product_id")
    .eq("test", input.test)
    .eq("active", true)
    .in("variant_id", lines.map((line) => line.variantId ?? ""));
  const products = new Map((synced ?? []).map((row) => [row.variant_id as string, row.product_id as string]));

  const create = (useCatalog: boolean, fallbackLevel: 0 | 1 | 2 = 0) => {
    const params = sessionParams({
      order,
      email,
      lines,
      shippingCents,
      test: input.test,
      origin: input.origin,
      products: useCatalog ? products : new Map(),
      purchaseType: order.purchase_type,
      installment,
      tradeInCreditCents,
      fallbackLevel
    });
    // Two quick taps send identical requests, which Stripe then answers with the same page.
    // A new try after a failed one counts one more attempt, so it gets a new page.
    const fingerprint = createHash("sha256").update(JSON.stringify(params)).digest("hex").slice(0, 24);
    return stripe.checkout.sessions.create(params, { idempotencyKey: `mts-${order.reference}-${earlier.length}-${Math.floor(Date.now() / 300_000)}-${fingerprint}` });
  };
  const isInvalidRequest = (error: unknown) => (error as { type?: string }).type === "StripeInvalidRequestError";
  let session: Stripe.Checkout.Session;
  try {
    session = await create(true);
  } catch (error) {
    if (!isInvalidRequest(error)) throw error;
    // A product deleted or archived in the Stripe dashboard must not stop a sale:
    // retry with the product details sent inline instead of by catalog ID.
    console.warn("[mahandi] Stripe catalog product unusable, sending details inline", error);
    try {
      session = await create(false);
    } catch (inlineError) {
      if (!isInvalidRequest(inlineError)) throw inlineError;
      // The account may reject an optional Checkout Studio parameter (saved
      // payment methods, integration identifiers) in this mode. Step down to
      // the core parameters rather than losing the sale; each step is logged
      // so the rejected parameter stays visible in the function logs.
      console.warn("[mahandi] Stripe rejected optional checkout parameters, retrying without saved-payment/integration fields", inlineError);
      try {
        session = await create(false, 1);
      } catch (coreError) {
        if (!isInvalidRequest(coreError)) throw coreError;
        console.warn("[mahandi] Stripe rejected checkout options again, retrying with core parameters only", coreError);
        session = await create(false, 2);
      }
    }
  }
  if (!session.url) throw new Error("Stripe did not return a payment page");

  const { error: saveError } = await admin.from("stripe_payments").upsert(
    {
      order_id: order.id,
      reference: order.reference,
      session_id: session.id,
      test: input.test,
      amount_usd_cents: payableNowCents,
      ip_country: input.ipCountry
    },
    { onConflict: "session_id", ignoreDuplicates: true }
  );
  if (saveError) {
    // Without a record the payment could not be matched, so do not let it happen.
    await stripe.checkout.sessions.expire(session.id).catch(() => undefined);
    throw new Error(saveError.message);
  }
  if (!order.email) await admin.from("order_intents").update({ email }).eq("id", order.id);
  return { ok: true, url: session.url };
}

export function sessionParams(input: {
  order: { reference: string };
  email: string;
  lines: StripeLine[];
  shippingCents: number;
  test: boolean;
  origin: string;
  products: Map<string, string>;
  /** Full, trade-in (net of estimated credit) or installment (deposit due today). */
  purchaseType?: string;
  installment?: { depositPercent: number; months: number };
  tradeInCreditCents?: number;
  /** 1 drops the saved-payment/integration fields, 2 keeps core parameters only (retry ladder in startStripePayment). */
  fallbackLevel?: 0 | 1 | 2;
}): Stripe.Checkout.SessionCreateParams {
  const { order, origin } = input;
  const level = input.fallbackLevel ?? 0;
  const metadata: Record<string, string> = { order_reference: order.reference, test: String(input.test) };
  if (input.purchaseType) metadata.purchase_type = input.purchaseType;
  if (input.installment) {
    metadata.installment_deposit_percent = String(input.installment.depositPercent);
    metadata.installment_months = String(input.installment.months);
  }
  if (input.tradeInCreditCents && input.tradeInCreditCents > 0) {
    metadata.trade_in_credit_usd_cents = String(input.tradeInCreditCents);
  }
  const purchaseNote =
    input.purchaseType === "installment" && input.installment
      ? ` You pay the ${input.installment.depositPercent}% deposit today; the balance follows your ${input.installment.months}-month installment schedule agreed with our team.`
      : input.purchaseType === "trade-in"
        ? " Your trade-in credit is confirmed after inspection; if the final value differs, we settle the difference with you before dispatch."
        : "";
  return {
    // Checkout parameters set in Stripe's Checkout Studio (see STRIPE_INTEGRATION_TODO.md).
    // stripe@23.4.0 (>= 21.0.0) names the hosted page ui_mode "hosted_page".
    ...(level < 2
      ? {
          ui_mode: "hosted_page" as const,
          billing_address_collection: "required" as const,
          phone_number_collection: { enabled: true },
          automatic_tax: { enabled: false },
          allow_promotion_codes: true,
          // payment_method_collection ("always" in Checkout Studio) applies only to
          // subscription mode; this shop sells one-time payments, so it is not sent.
          submit_type: "auto" as const,
          name_collection: { individual: { enabled: true, optional: true } }
        }
      : {}),
    ...(level === 0
      ? {
          saved_payment_method_options: { payment_method_save: "enabled" as const },
          integration_identifier: "hosted_web_0001",
          origin_context: "web" as const
        }
      : {}),
    mode: "payment",
    // No list of payment methods here: Stripe offers every method switched on in
    // the account that fits the buyer's country, currency and amount.
    adaptive_pricing: { enabled: true },
    line_items: input.lines.map((line) => {
      const product = line.variantId ? input.products.get(line.variantId) : undefined;
      return {
        quantity: line.quantity,
        price_data: {
          currency: "usd",
          unit_amount: line.unitCents,
          ...(product
            ? { product }
            : { product_data: { name: line.name, description: line.description, ...(line.image ? { images: [line.image] } : {}) } })
        }
      };
    }),
    customer_email: input.email,
    client_reference_id: order.reference,
    metadata,
    payment_intent_data: {
      description: `Order ${order.reference}${input.purchaseType === "installment" ? " installment deposit" : ""}`,
      metadata,
      receipt_email: input.email
    },
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: `${input.shippingCents ? "Express" : "Free express"} delivery (DHL or FedEx)`,
          fixed_amount: { amount: input.shippingCents, currency: "usd" },
          delivery_estimate: { minimum: { unit: "business_day", value: 2 }, maximum: { unit: "business_day", value: 5 } }
        }
      }
    ],
    ...(level < 2
      ? {
          custom_text: {
            submit: {
              message: `We pay import duty, so there is nothing to pay on delivery. You can ask for a refund within 3 days of receiving your order. Delivery takes ${LOGISTICS.restOfWorldEta}.${purchaseNote}`
            }
          }
        }
      : {}),
    success_url: `${origin}/pay/${order.reference}?card=return`,
    cancel_url: `${origin}/pay/${order.reference}?card=cancelled`
  };
}

const formatAddress = (shipping: StripePaymentRow["shipping"]) => {
  const address = shipping?.address;
  if (!address) return null;
  const place = [address.city, [address.state, address.postal_code].filter(Boolean).join(" "), countryName(address.country)];
  return [shipping?.name, address.line1, address.line2, ...place].filter(Boolean).join(", ").slice(0, 400);
};

const PAID_TWICE_NOTE = "This order was already paid another way. Refund one of the two payments.";
const CANCELLED_NOTE = "This order was cancelled before the payment arrived. Refund it or reopen the order.";

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const METHOD_LABELS: Record<string, string> = {
  card: "Card",
  link: "Link",
  cashapp: "Cash App Pay",
  amazon_pay: "Amazon Pay",
  afterpay_clearpay: "Afterpay / Clearpay",
  us_bank_account: "US bank account",
  ideal: "iDEAL",
  eps: "EPS",
  p24: "Przelewy24",
  blik: "BLIK",
  sepa_debit: "SEPA debit",
  wechat_pay: "WeChat Pay",
  mb_way: "MB WAY",
  crypto: "Stablecoin",
  customer_balance: "Bank transfer",
  acss_debit: "Canadian bank account"
};
export const methodLabel = (method: string | null | undefined) =>
  method ? (METHOD_LABELS[method] ?? method.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase())) : "online";

export type SettleResult = {
  status: StripePaymentStatus;
  /** True for the one call that moved the payment into its new state, so alerts are sent once. */
  changed: boolean;
  reason: string | null;
  row: StripePaymentRow;
  session: Stripe.Checkout.Session | null;
};

/**
 * Asks Stripe where a payment stands and brings our records in line with it.
 * Safe to run any number of times, and by the webhook and the buyer's browser
 * at the same moment.
 */
export async function settleStripePayment(row: StripePaymentRow): Promise<SettleResult> {
  const admin = db();
  const stripe = requireStripe(modeOf(row.test));
  const session = await stripe.checkout.sessions.retrieve(row.session_id, { expand: ["payment_intent.latest_charge"] });
  const intent = session.payment_intent && typeof session.payment_intent === "object" ? session.payment_intent : null;
  const charge = intent?.latest_charge && typeof intent.latest_charge === "object" ? intent.latest_charge : null;
  const paidUsdCents = sessionUsdCents(session);

  let status = resolveStatus({
    sessionStatus: session.status,
    paymentStatus: session.payment_status,
    intentStatus: intent?.status,
    paidUsdCents,
    expectedUsdCents: row.amount_usd_cents,
    chargeAmount: charge?.amount,
    refundedAmount: charge?.amount_refunded,
    disputed: charge?.disputed
  });

  const details = charge?.payment_method_details;
  const card = details?.card;
  const collected = session.collected_information?.shipping_details;
  const shipping = collected ? { name: collected.name, address: { ...collected.address } as Record<string, string | null> } : row.shipping;
  const presented = session.presentment_details ?? charge?.presentment_details;
  const refundedShare = charge && charge.amount > 0 ? charge.amount_refunded / charge.amount : 0;
  const notes: string[] = [];
  if (status === "review") notes.push("The amount paid does not match the order. Check it in Stripe before shipping.");
  if (card?.country && AFRICAN_COUNTRIES.has(card.country)) {
    notes.push(`The card was issued in ${countryName(card.country)}. Check the buyer and delivery address before shipping.`);
  }

  const now = new Date().toISOString();
  if (status === "paid") {
    const wallet = card?.wallet?.type ? ` with ${card.wallet.type.replace(/_/g, " ")}` : "";
    const how = `${methodLabel(details?.type)}${card?.brand ? ` (${card.brand})` : ""}${wallet}`;
    const address = formatAddress(shipping);
    // An installment deposit settles this payment, not the whole order: the
    // balance stays outstanding, so the order must not be marked paid.
    const { data: orderBefore } = await admin
      .from("order_intents")
      .select("purchase_type, total_usd_cents, total_local, currency")
      .eq("id", row.order_id)
      .maybeSingle();
    const orderTotalCents = orderBefore
      ? Math.round(
          orderUsdAmount({
            currency: String(orderBefore.currency ?? "USD"),
            totalLocal: Number(orderBefore.total_local ?? 0),
            totalUsdCents: Number(orderBefore.total_usd_cents ?? row.amount_usd_cents)
          }) * 100
        )
      : row.amount_usd_cents;
    const isInstallmentDeposit = orderBefore?.purchase_type === "installment" && row.amount_usd_cents < orderTotalCents;
    const tradeInNote =
      orderBefore?.purchase_type === "trade-in"
        ? " Trade-in device still to be received and inspected before dispatch; settle any credit difference with the buyer first."
        : "";
    const paidUpdate = isInstallmentDeposit
      ? {
          status: "awaiting-payment",
          tracking_note: `${row.test ? "TEST payment (no real money): " : ""}Installment deposit paid ${usd(row.amount_usd_cents)} of ${usd(orderTotalCents)} by ${how}. Stripe payment ${intent?.id ?? row.session_id}. Balance outstanding on the installment plan — this order is not fully paid.`,
          updated_at: now,
          ...(address ? { address, city: shipping?.address?.city || "See address" } : {})
        }
      : {
          status: "paid",
          final_paid_amount: row.amount_usd_cents / 100,
          final_paid_currency: "USD",
          tracking_note: `${row.test ? "TEST payment (no real money): " : ""}Paid ${usd(row.amount_usd_cents)} by ${how}. Stripe payment ${intent?.id ?? row.session_id}.${tradeInNote}`,
          updated_at: now,
          ...(address ? { address, city: shipping?.address?.city || "See address" } : {})
        };
    const { data: marked, error } = await admin
      .from("order_intents")
      .update(paidUpdate)
      .eq("id", row.order_id)
      .in("status", ["pending-contact", "awaiting-payment"])
      .select("id");
    if (error) throw new Error(error.message);
    if (!marked?.length && !row.paid_at) {
      // The order had already moved on. If it was not this payment that moved it, a person must look.
      const { data: order } = await admin.from("order_intents").select("status, tracking_note").eq("id", row.order_id).maybeSingle();
      if (!String(order?.tracking_note ?? "").includes(intent?.id ?? row.session_id)) {
        status = "review";
        notes.push(order?.status === "cancelled" ? CANCELLED_NOTE : PAID_TWICE_NOTE);
      }
    }
  } else if (status === "processing") {
    await admin
      .from("order_intents")
      .update({
        status: "awaiting-payment",
        tracking_note: "Payment started and being processed by the bank. Do not ship until it is confirmed.",
        updated_at: now
      })
      .eq("id", row.order_id)
      .eq("status", "pending-contact");
  } else if (status === "refunded" && row.status !== "refunded" && !row.note?.includes(PAID_TWICE_NOTE)) {
    // Also covers refunds made in the Stripe dashboard. Refunding a duplicate payment leaves the order alone.
    await admin
      .from("order_intents")
      .update({ status: "cancelled", tracking_note: `Refunded in full (${usd(row.amount_usd_cents)}).`, updated_at: now })
      .eq("id", row.order_id);
  }

  const reason =
    status === "failed"
      ? intent?.last_payment_error?.message ?? "The bank did not complete the payment."
      : status === "review"
        ? notes[0] ?? null
        : null;
  const patch = {
    status,
    payment_intent_id: intent?.id ?? row.payment_intent_id,
    charge_id: charge?.id ?? row.charge_id,
    buyer_amount_minor: presented?.presentment_amount ?? session.amount_total,
    buyer_currency: (presented?.presentment_currency ?? session.currency ?? "usd").toUpperCase(),
    method: details?.type ?? row.method,
    card_brand: card?.brand ?? row.card_brand,
    card_country: card?.country ?? row.card_country,
    shipping,
    refunded_usd_cents: Math.round(refundedShare * row.amount_usd_cents),
    note: notes.join(" ") || row.note,
    ...(MONEY_TAKEN.includes(status) && !row.paid_at ? { paid_at: now } : {}),
    updated_at: now
  };
  // A payment put aside for review stays there until a refund or a person changes it.
  if (row.status === "review" && status === "paid") {
    return { status: "review", changed: false, reason: row.note, row, session };
  }
  const { data: updated, error: saveError } = await admin.from("stripe_payments").update(patch).eq("id", row.id).neq("status", status).select("id");
  if (saveError) throw new Error(saveError.message);
  const changed = Boolean(updated?.length);
  if (!changed) await admin.from("stripe_payments").update(patch).eq("id", row.id);
  return { status, changed, reason, row: { ...row, ...patch } as StripePaymentRow, session };
}

/** The attempt that best describes an order: one that took money, else the latest. */
export async function currentStripePayment(reference: string): Promise<StripePaymentRow | null> {
  const rows = await rowsFor(reference);
  return rows.find((row) => MONEY_TAKEN.includes(row.status) || row.status === "processing") ?? rows[0] ?? null;
}

export async function findStripePayment(where: { sessionId?: string; paymentIntentId?: string }): Promise<StripePaymentRow | null> {
  const [column, value] = where.sessionId ? ["session_id", where.sessionId] : ["payment_intent_id", where.paymentIntentId];
  if (!value) return null;
  const { data, error } = await db().from("stripe_payments").select("*").eq(column!, value).maybeSingle();
  if (error) throw new Error(error.message);
  return data as StripePaymentRow | null;
}

/** Checks a webhook's signature against the live and test secrets. Null means it did not come from Stripe. */
export async function readStripeWebhook(rawBody: string, signature: string | null): Promise<{ event: Stripe.Event; test: boolean } | null> {
  if (!signature) return null;
  for (const test of [false, true]) {
    const stripe = stripeClient(modeOf(test));
    if (!stripe) continue;
    for (const secret of await webhookSecrets(test)) {
      try {
        const event = stripe.webhooks.constructEvent(rawBody, signature, secret);
        if (event.livemode === !test) return { event, test };
      } catch {
        // Not signed with this secret; try the next.
      }
    }
  }
  return null;
}

async function webhookSecrets(test: boolean): Promise<string[]> {
  const fromEnv = (test ? process.env.STRIPE_TEST_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET)?.trim();
  const { data } = await db().from("stripe_webhooks").select("secret").eq("test", test).maybeSingle();
  return [fromEnv, data?.secret as string | undefined].filter((secret): secret is string => Boolean(secret));
}

/** Refunds a payment in full, or part of it (in US dollars), back to the way the buyer paid. */
export async function refundStripePayment(input: { paymentId: string; usdCents: number | null; reason: string }) {
  const admin = db();
  const { data } = await admin.from("stripe_payments").select("*").eq("id", input.paymentId).maybeSingle();
  if (!data) throw new Error("Payment not found.");
  const { row, status, session } = await settleStripePayment(data as StripePaymentRow);
  if (!MONEY_TAKEN.includes(status)) throw new Error("This payment has not been completed, so there is nothing to refund.");
  if (status === "disputed") throw new Error("The buyer opened a dispute with their bank. Answer it in the Stripe dashboard instead of refunding.");
  const intent = session?.payment_intent;
  const charge = intent && typeof intent === "object" && typeof intent.latest_charge === "object" ? intent.latest_charge : null;
  if (!charge || !row.payment_intent_id) throw new Error("Stripe has no charge for this payment yet.");

  const left = charge.amount - charge.amount_refunded;
  if (left <= 0) throw new Error("This payment is already refunded in full.");
  const amount =
    input.usdCents === null
      ? left
      : refundAmountMinor({
          usdCents: input.usdCents,
          orderUsdCents: row.amount_usd_cents,
          chargeAmount: charge.amount,
          alreadyRefunded: charge.amount_refunded
        });

  const stripe = requireStripe(modeOf(row.test));
  await stripe.refunds.create(
    {
      payment_intent: row.payment_intent_id,
      amount,
      reason: "requested_by_customer",
      metadata: { order_reference: row.reference, reason: input.reason.slice(0, 400) }
    },
    // A double click repeats the same request instead of refunding twice.
    { idempotencyKey: `mts-refund-${charge.id}-${charge.amount_refunded}-${amount}` }
  );
  await admin.from("stripe_payments").update({ refund_reason: input.reason.slice(0, 400) }).eq("id", row.id);
  const result = await settleStripePayment({ ...row, refund_reason: input.reason });
  return { reference: row.reference, status: result.status, refundedUsdCents: result.row.refunded_usd_cents, test: row.test };
}

/** Rechecks payments still open or processing, in case a webhook was missed. Runs with the daily job. */
export async function unsettledStripePayments(limit = 40): Promise<StripePaymentRow[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("stripe_payments")
    .select("*")
    .in("status", ["open", "processing"])
    .gte("created_at", new Date(Date.now() - 21 * 86_400_000).toISOString())
    .order("created_at", { ascending: true })
    .limit(limit);
  return ((data ?? []) as StripePaymentRow[]).filter((row) => hasStripeKey(modeOf(row.test)));
}

/** Recent payments with the delivery date, for the refund desk in Admin → Payments. */
export async function listStripePayments(limit = 40) {
  const admin = getSupabaseAdminClient();
  if (!admin) return { rows: [], ready: false };
  const { data, error } = await admin
    .from("stripe_payments")
    .select("*")
    .not("status", "in", "(open,expired)")
    .order("created_at", { ascending: false })
    .limit(limit);
  const payments = (data ?? []) as StripePaymentRow[];
  const ids = payments.map((payment) => payment.order_id);
  const [{ data: orders }, { data: history }] = ids.length
    ? await Promise.all([
        admin.from("order_intents").select("id, status, customer_name").in("id", ids),
        admin.from("order_status_history").select("order_id, created_at").eq("to_status", "delivered").in("order_id", ids).order("created_at", { ascending: true })
      ])
    : [{ data: [] }, { data: [] }];
  const orderById = new Map((orders ?? []).map((order) => [order.id as string, order]));
  const deliveredAt = new Map((history ?? []).map((entry) => [entry.order_id as string, entry.created_at as string]));
  return {
    ready: !error,
    rows: payments.map((payment) => ({
      ...payment,
      customerName: String(orderById.get(payment.order_id)?.customer_name ?? ""),
      orderStatus: String(orderById.get(payment.order_id)?.status ?? ""),
      deliveredAt: deliveredAt.get(payment.order_id) ?? null
    }))
  };
}
