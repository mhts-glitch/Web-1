import "server-only";
import type Stripe from "stripe";
import { getSupabaseAdminClient } from "../supabase/admin";
import { CATALOG } from "../data/catalog";
import { siteOrigin } from "../utils";
import { hasStripeKey, requireStripe } from "../stripe/client";
import { catalogToStripe, explainStripeError, STRIPE_API_VERSION, STRIPE_WEBHOOK_EVENTS, type StripeMode, type StripeProductInput } from "../stripe/core";
import { methodLabel } from "./stripe";

/** One-time setup and upkeep of the Stripe account, run by the owner from Admin → Payments. */

function db() {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error("The database is not configured");
  return admin;
}

async function inBatches<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += size) results.push(...(await Promise.all(items.slice(start, start + size).map(work))));
  return results;
}

export const stripeWebhookUrl = () => `${siteOrigin()}/api/payments/stripe/webhook`;

export type StripeSetupState = { key: boolean; webhook: boolean; synced: number; total: number };

/** What is already in place for a mode, from our own records only (no call to Stripe). */
export async function stripeSetupState(mode: StripeMode): Promise<StripeSetupState> {
  const total = CATALOG.reduce((sum, product) => sum + product.variants.length, 0);
  const admin = getSupabaseAdminClient();
  const test = mode === "test";
  const fromEnv = Boolean((test ? process.env.STRIPE_TEST_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET)?.trim());
  if (!admin) return { key: hasStripeKey(mode), webhook: fromEnv, synced: 0, total };
  const [{ data: webhook }, { count }] = await Promise.all([
    admin.from("stripe_webhooks").select("url").eq("test", test).maybeSingle(),
    admin.from("stripe_catalog").select("variant_id", { count: "exact", head: true }).eq("test", test).eq("active", true)
  ]);
  return { key: hasStripeKey(mode), webhook: fromEnv || webhook?.url === stripeWebhookUrl(), synced: count ?? 0, total };
}

export type StripeSetupReport = {
  account: { name: string; country: string; currency: string; chargesEnabled: boolean; payoutsEnabled: boolean; due: number };
  webhook: string;
  ready: string[];
  waiting: string[];
  refused: { name: string; reason: string }[];
};

/**
 * Checks the account, connects the webhook and switches on every payment method
 * the account can have. Safe to run again at any time.
 */
export async function setUpStripe(mode: StripeMode): Promise<StripeSetupReport> {
  const stripe = requireStripe(mode);
  const account = await stripe.accounts.retrieveCurrent();
  const webhook = await connectWebhook(stripe, mode);
  const methods = await enablePaymentMethods(stripe);
  return {
    account: {
      name: account.business_profile?.name || account.settings?.dashboard?.display_name || account.id,
      country: account.country ?? "",
      currency: (account.default_currency ?? "").toUpperCase(),
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      due: account.requirements?.currently_due?.length ?? 0
    },
    webhook,
    ...methods
  };
}

async function connectWebhook(stripe: Stripe, mode: StripeMode): Promise<string> {
  const test = mode === "test";
  const url = stripeWebhookUrl();
  if (!url.startsWith("https://")) return "Skipped: webhooks need the public https address of the site.";
  if ((test ? process.env.STRIPE_TEST_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET)?.trim()) {
    return `Using the signing secret from Vercel. In Stripe it must point to ${url}.`;
  }

  const admin = db();
  const [{ data: saved }, existing] = await Promise.all([
    admin.from("stripe_webhooks").select("endpoint_id, url").eq("test", test).maybeSingle(),
    stripe.webhookEndpoints.list({ limit: 100 })
  ]);
  const enabledEvents = [...STRIPE_WEBHOOK_EVENTS] as Stripe.WebhookEndpointCreateParams.EnabledEvent[];
  const current = existing.data.find((endpoint) => endpoint.id === saved?.endpoint_id && endpoint.url === url);
  if (current) {
    await stripe.webhookEndpoints.update(current.id, { enabled_events: enabledEvents, disabled: false });
    return "Connected.";
  }

  // Stripe shows a signing secret only once, at creation, so a lost one means a new endpoint.
  const created = await stripe.webhookEndpoints.create({
    url,
    enabled_events: enabledEvents,
    api_version: STRIPE_API_VERSION,
    description: "MAHANDI website orders",
    metadata: { created_by: "mahandi-site" }
  });
  const { error } = created.secret
    ? await admin.from("stripe_webhooks").upsert({ test, endpoint_id: created.id, url, secret: created.secret, created_at: new Date().toISOString() })
    : { error: { message: "Stripe did not return a signing secret" } };
  if (error) {
    await stripe.webhookEndpoints.del(created.id).catch(() => undefined);
    throw new Error(`The webhook could not be saved: ${error.message}`);
  }
  // Only remove endpoints this site made earlier, never ones added by hand.
  const stale = existing.data.filter((endpoint) => endpoint.url === url && endpoint.metadata?.created_by === "mahandi-site");
  await Promise.all(stale.map((endpoint) => stripe.webhookEndpoints.del(endpoint.id).catch(() => undefined)));
  return "Connected.";
}

type MethodSetting = { available: boolean; display_preference: { preference: string; value: string } };
const isMethod = (value: unknown): value is MethodSetting => Boolean(value && typeof value === "object" && "display_preference" in value && "available" in value);

async function enablePaymentMethods(stripe: Stripe): Promise<Pick<StripeSetupReport, "ready" | "waiting" | "refused">> {
  const list = await stripe.paymentMethodConfigurations.list({ limit: 100 });
  // A configuration that belongs to a connected platform is not ours to change.
  const config = list.data.find((entry) => entry.is_default && !entry.application) ?? list.data.find((entry) => entry.active && !entry.application);
  if (!config) throw new Error("Stripe has no payment method settings for this account yet. Open Stripe → Settings → Payment methods once, then try again.");

  const off = Object.entries(config).filter(([, value]) => isMethod(value) && value.display_preference.value !== "on");
  // One at a time per method: some need an invitation or a contract, and one refusal must not block the rest.
  const attempts = await inBatches(off, 5, async ([name]) => {
    try {
      await stripe.paymentMethodConfigurations.update(config.id, { [name]: { display_preference: { preference: "on" } } });
      return null;
    } catch (error) {
      return { name: methodLabel(name), reason: explainStripeError(error) };
    }
  });
  const after = await stripe.paymentMethodConfigurations.retrieve(config.id);
  const methods = Object.entries(after).filter((entry): entry is [string, MethodSetting] => isMethod(entry[1]));
  return {
    ready: methods.filter(([, value]) => value.available).map(([name]) => methodLabel(name)).sort(),
    waiting: methods.filter(([, value]) => !value.available && value.display_preference.value === "on").map(([name]) => methodLabel(name)).sort(),
    refused: attempts.filter((entry): entry is { name: string; reason: string } => entry !== null)
  };
}

type CatalogRow = { variant_id: string; product_id: string; price_id: string | null; price_usd_cents: number; content_hash: string; active: boolean };

const SYNC_BATCH = 40;

export type CatalogSyncStep = { done: number; remaining: number; total: number; errors: string[] };

/**
 * Sends the next batch of configurations to Stripe: one product each, with its
 * price, picture, SKU, storage, colour and condition. Only new or changed ones
 * are sent, and ones no longer sold are archived. Call until `remaining` is 0.
 */
export async function syncCatalogStep(mode: StripeMode): Promise<CatalogSyncStep> {
  const stripe = requireStripe(mode);
  const admin = db();
  const test = mode === "test";
  const origin = siteOrigin();
  const wanted = CATALOG.flatMap((product) => product.variants.map((variant) => catalogToStripe(product, variant, origin)));

  const known = new Map<string, CatalogRow>();
  // PostgREST returns at most 1,000 rows at a time.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("stripe_catalog")
      .select("variant_id, product_id, price_id, price_usd_cents, content_hash, active")
      .eq("test", test)
      .order("variant_id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    (data as CatalogRow[]).forEach((row) => known.set(row.variant_id, row));
    if (data.length < 1000) break;
  }

  const wantedIds = new Set(wanted.map((item) => item.variantId));
  const toSend = wanted.filter((item) => {
    const row = known.get(item.variantId);
    return !row || !row.active || row.content_hash !== item.hash;
  });
  const toArchive = [...known.values()].filter((row) => row.active && !wantedIds.has(row.variant_id));
  const jobs: (() => Promise<void>)[] = [
    ...toSend.map((item) => async () => {
      const saved = await pushProduct(stripe, item);
      const { error } = await admin.from("stripe_catalog").upsert({
        variant_id: item.variantId,
        test,
        product_id: saved.productId,
        price_id: saved.priceId,
        price_usd_cents: item.priceCents,
        content_hash: item.hash,
        active: true,
        synced_at: new Date().toISOString()
      });
      if (error) throw new Error(error.message);
    }),
    ...toArchive.map((row) => async () => {
      await stripe.products.update(row.product_id, { active: false });
      const { error } = await admin.from("stripe_catalog").update({ active: false, synced_at: new Date().toISOString() }).eq("variant_id", row.variant_id).eq("test", test);
      if (error) throw new Error(error.message);
    })
  ];

  const errors: string[] = [];
  let done = 0;
  await inBatches(jobs.slice(0, SYNC_BATCH), 8, (job) =>
    job().then(
      () => void (done += 1),
      (error) => void errors.push(explainStripeError(error))
    )
  );
  return { done, remaining: jobs.length - done, total: wanted.length, errors: [...new Set(errors)].slice(0, 3) };
}

async function pushProduct(stripe: Stripe, item: StripeProductInput): Promise<{ productId: string; priceId: string }> {
  const details = { name: item.name, description: item.description, images: item.images, url: item.url, metadata: item.metadata, shippable: true };
  const priceId = (price: string | Stripe.Price | null | undefined) => (typeof price === "string" ? price : price?.id ?? "");
  try {
    const created = await stripe.products.create({ id: item.id, ...details, default_price_data: { currency: "usd", unit_amount: item.priceCents } });
    return { productId: created.id, priceId: priceId(created.default_price) };
  } catch (error) {
    if ((error as { code?: string }).code !== "resource_already_exists") throw error;
  }

  // Already there: refresh the details, and replace the price only if it changed (Stripe prices cannot be edited).
  const existing = await stripe.products.retrieve(item.id, { expand: ["default_price"] });
  const price = existing.default_price as Stripe.Price | null;
  const same = Boolean(price?.active && price.currency === "usd" && price.unit_amount === item.priceCents);
  const next = same ? price! : await stripe.prices.create({ product: item.id, currency: "usd", unit_amount: item.priceCents });
  await stripe.products.update(item.id, { ...details, active: true, default_price: next.id });
  if (!same && price?.active) await stripe.prices.update(price.id, { active: false });
  return { productId: item.id, priceId: next.id };
}

const LIVE_KEY = "stripe_live";

/** Real payments are off until the owner switches them on. */
export async function isStripeLiveOn(): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) return false;
  const { data } = await admin.from("store_settings").select("value").eq("key", LIVE_KEY).maybeSingle();
  return (data?.value as { enabled?: boolean } | null)?.enabled === true;
}

export type GoLiveCheck = { label: string; ok: boolean; help: string };

/** Everything that must be true before real buyers can pay. */
export async function goLiveChecks(): Promise<GoLiveCheck[]> {
  const admin = getSupabaseAdminClient();
  const taken = ["paid", "partially_refunded", "refunded"];
  const count = async (statuses: string[], test: boolean) => {
    if (!admin) return 0;
    const { count: found } = await admin.from("stripe_payments").select("id", { count: "exact", head: true }).eq("test", test).in("status", statuses);
    return found ?? 0;
  };
  const [live, paid, refunded] = await Promise.all([
    stripeSetupState("live"),
    count(taken, true),
    count(["partially_refunded", "refunded"], true)
  ]);
  return [
    { label: "A test payment succeeded", ok: paid > 0, help: "Turn test mode on and pay a test order with card 4242 4242 4242 4242." },
    { label: "A test refund succeeded", ok: refunded > 0, help: "Refund that test order in the list below." },
    { label: "Live key is in Vercel", ok: live.key, help: "STRIPE_SECRET_KEY must start with sk_live_ or rk_live_. Redeploy after changing it." },
    { label: "Live webhook is connected", ok: live.webhook, help: "Press Set up in the Live column." },
    { label: "Live catalog is synced", ok: live.synced >= live.total, help: "Press Sync catalog in the Live column." }
  ];
}

export async function setStripeLive(enabled: boolean, actorId: string) {
  if (enabled) {
    const missing = (await goLiveChecks()).filter((check) => !check.ok);
    if (missing.length > 0) throw new Error(`Not ready yet: ${missing.map((check) => check.label.toLowerCase()).join(", ")}.`);
    const account = await requireStripe("live").accounts.retrieveCurrent();
    if (!account.charges_enabled) throw new Error("Stripe has not approved this account to take payments yet. Finish the steps shown in the Stripe dashboard.");
  }
  const { error } = await db()
    .from("store_settings")
    .upsert({ key: LIVE_KEY, value: { enabled }, updated_by: actorId, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
