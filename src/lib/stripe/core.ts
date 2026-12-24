/**
 * Stripe rules with no network or database access, so they can be tested alone.
 * The server module that talks to Stripe is src/lib/repository/stripe.ts.
 */
import { createHash } from "node:crypto";
import type { CatalogProduct, ProductVariant } from "../types";

/** The version this integration is written against. Newer versions choose payment methods from the Stripe Dashboard. */
export const STRIPE_API_VERSION = "2026-12-16.endive" as const;

export const STRIPE_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
  "charge.refunded",
  "refund.failed",
  "charge.dispute.created",
  "charge.dispute.closed"
] as const;

export type StripeMode = "live" | "test";

/** The mode is written in the key itself, so a test key can never take real orders or the reverse. */
export function keyMode(key: string | null | undefined): StripeMode | null {
  const match = /^(?:sk|rk)_(live|test)_\S+$/.exec(key?.trim() ?? "");
  return match ? (match[1] as StripeMode) : null;
}

/**
 * Picks the key for a mode. STRIPE_SECRET_KEY may hold either kind; a separate
 * STRIPE_TEST_SECRET_KEY lets test mode keep working once the live key is in.
 */
export function pickKey(mode: StripeMode, env: { main?: string; test?: string }): string | null {
  const candidates = mode === "test" ? [env.test, env.main] : [env.main];
  return candidates.map((key) => key?.trim()).find((key) => keyMode(key) === mode) ?? null;
}

export type StripeLine = { variantId: string | null; name: string; description: string; image: string | null; unitCents: number; quantity: number };

type SourceLine = {
  variantId: string | null;
  name: string;
  description: string;
  image: string | null;
  unitCents: number;
  quantity: number;
};

/**
 * Turns order lines into Stripe lines that add up to exactly `totalCents`.
 *
 * Bulk and bonus discounts apply to the whole order, so the stored unit prices
 * can add up to more than the total. The difference is shared across the lines
 * in proportion, and a line that does not divide evenly is split in two.
 */
export function buildStripeLines(lines: SourceLine[], totalCents: number): StripeLine[] {
  const gross = lines.reduce((sum, line) => sum + line.unitCents * line.quantity, 0);
  if (!Number.isInteger(totalCents) || totalCents <= 0) throw new Error("The order total must be above zero");
  if (lines.length === 0 || gross <= 0 || lines.some((line) => line.quantity < 1 || line.unitCents < 0)) {
    throw new Error("The order has no payable lines");
  }

  const shares = lines.map((line) => {
    const exact = (line.unitCents * line.quantity * totalCents) / gross;
    return { cents: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let left = totalCents - shares.reduce((sum, share) => sum + share.cents, 0);
  const byRest = shares.map((share, index) => ({ index, rest: share.rest })).sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (let step = 0; left > 0; step += 1, left -= 1) shares[byRest[step % byRest.length]!.index]!.cents += 1;

  return lines.flatMap((line, index) => {
    const cents = shares[index]!.cents;
    const base = Math.floor(cents / line.quantity);
    const plusOne = cents - base * line.quantity;
    const make = (unitCents: number, quantity: number): StripeLine => ({ ...line, unitCents, quantity });
    return [...(line.quantity - plusOne > 0 ? [make(base, line.quantity - plusOne)] : []), ...(plusOne > 0 ? [make(base + 1, plusOne)] : [])];
  });
}

/** The share of an installment line due today: its deposit (10–90%, default 40%). */
export function installmentShareCents(grossCents: number, depositPercent: number | undefined): number {
  const percent = Math.min(90, Math.max(10, Math.round(depositPercent ?? 40)));
  return Math.round((grossCents * percent) / 100);
}

/**
 * What a session is worth in US cents. We always price in USD; when Stripe
 * showed the buyer another currency, older sessions report that currency in the
 * main fields and keep the USD amount under currency_conversion.
 */
export function sessionUsdCents(session: {
  amount_total: number | null;
  currency: string | null;
  currency_conversion?: { amount_total: number; source_currency: string } | null;
}): number | null {
  const conversion = session.currency_conversion;
  if (conversion?.source_currency?.toLowerCase() === "usd") return conversion.amount_total;
  return session.currency?.toLowerCase() === "usd" ? session.amount_total : null;
}

export type StripePaymentStatus =
  | "open"
  | "processing"
  | "paid"
  | "review"
  | "failed"
  | "expired"
  | "partially_refunded"
  | "refunded"
  | "disputed";

/** One answer for "where is this payment?", worked out from what Stripe reports. */
export function resolveStatus(input: {
  sessionStatus: string | null;
  paymentStatus: string;
  intentStatus?: string | null;
  paidUsdCents: number | null;
  expectedUsdCents: number;
  chargeAmount?: number;
  refundedAmount?: number;
  disputed?: boolean;
}): StripePaymentStatus {
  if (input.sessionStatus === "expired") return "expired";
  if (input.paymentStatus === "paid") {
    if (input.disputed) return "disputed";
    if (input.refundedAmount && input.chargeAmount) return input.refundedAmount >= input.chargeAmount ? "refunded" : "partially_refunded";
    return input.paidUsdCents !== null && input.paidUsdCents >= input.expectedUsdCents ? "paid" : "review";
  }
  if (input.sessionStatus === "complete") {
    // A bank payment that was started but failed later goes back to needing a payment method.
    return input.intentStatus === "requires_payment_method" || input.intentStatus === "canceled" ? "failed" : "processing";
  }
  return "open";
}

/** The refund for a share of the order, in whatever currency the charge was made in. */
export function refundAmountMinor(input: { usdCents: number; orderUsdCents: number; chargeAmount: number; alreadyRefunded: number }) {
  const left = input.chargeAmount - input.alreadyRefunded;
  if (left <= 0) throw new Error("This payment is already refunded in full.");
  if (!Number.isInteger(input.usdCents) || input.usdCents <= 0) throw new Error("Enter an amount above zero.");
  const amount = Math.round((input.usdCents / input.orderUsdCents) * input.chargeAmount);
  if (amount > left + 1) throw new Error("That is more than what is left to refund.");
  return Math.max(1, Math.min(amount, left));
}

export const REFUND_WINDOW_DAYS = 3;

/** The buyer has 3 days from delivery to ask for a refund. */
export function refundWindow(deliveredAt: string | null | undefined, now = Date.now()) {
  if (!deliveredAt) return { state: "not-delivered" as const, endsAt: null };
  const endsAt = new Date(new Date(deliveredAt).getTime() + REFUND_WINDOW_DAYS * 86_400_000);
  return { state: now <= endsAt.getTime() ? ("open" as const) : ("closed" as const), endsAt: endsAt.toISOString() };
}

export type StripeProductInput = {
  id: string;
  variantId: string;
  priceCents: number;
  name: string;
  description: string;
  images: string[];
  url: string;
  metadata: Record<string, string>;
  hash: string;
};

export const conditionLabel = (condition: string) => (condition === "brand-new" ? "New" : "Certified pre-owned");

/** Stripe fetches product pictures itself, so they need a public https address. */
export function publicImage(image: string | null | undefined, origin: string): string | null {
  if (!image) return null;
  const url = /^https?:\/\//.test(image) ? image : `${origin}${image.startsWith("/") ? "" : "/"}${image}`;
  return url.startsWith("https://") && url.length <= 2048 ? encodeURI(decodeURI(url)) : null;
}

/** One Stripe product per exact configuration (model, storage, colour, condition), as sold on the site. */
export function catalogToStripe(product: CatalogProduct, variant: ProductVariant, origin: string): StripeProductInput {
  const image = publicImage(product.colorImages[variant.color] ?? product.image, origin);
  const content = {
    id: `mts_${variant.id}`.replace(/[^A-Za-z0-9_-]/g, "_"),
    variantId: variant.id,
    priceCents: variant.priceUsdCents,
    name: `${product.name} ${variant.storage} · ${variant.color} · ${conditionLabel(variant.condition)}`,
    description: product.shortDescription || product.description,
    images: image ? [image] : [],
    url: `${origin}/product/${product.slug}`,
    metadata: {
      variant_id: variant.id,
      sku: variant.sku,
      brand: product.brand,
      model: product.name,
      storage: variant.storage,
      color: variant.color,
      condition: variant.condition,
      slug: product.slug
    }
  };
  return { ...content, hash: createHash("sha256").update(JSON.stringify(content)).digest("hex").slice(0, 32) };
}

/** Turns Stripe's answers into something the shop owner can act on. */
export function explainStripeError(error: unknown): string {
  const failure = error as { type?: string; code?: string; message?: string } | null;
  const type = failure?.type ?? "";
  if (type === "StripeAuthenticationError") return "Stripe rejected the secret key. Copy it again from Stripe → Developers → API keys into Vercel.";
  if (type === "StripePermissionError") return `This Stripe key is restricted and lacks a permission. ${failure?.message ?? ""}`.trim();
  if (type === "StripeConnectionError") return "Could not reach Stripe. Try again in a minute.";
  if (type === "StripeRateLimitError") return "Stripe is busy. Try again in a minute.";
  return failure?.message ?? "Something went wrong with Stripe.";
}
