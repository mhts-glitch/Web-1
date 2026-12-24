// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeStripe } from "../../test/fake-stripe";
import { pgliteSupabase } from "../../test/pglite-supabase";
import { CATALOG } from "../data/catalog";
import { TEST_ORDER_NOTE } from "../usdc-shared";

const world = vi.hoisted(() => ({ db: null as unknown, stripe: null as unknown, headers: {} as Record<string, string> }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(world.headers),
  cookies: async () => ({ get: () => undefined })
}));
vi.mock("../auth", () => ({ getSessionUser: async () => null, isAllowedAdmin: () => false }));
vi.mock("@/lib/rate-limit", () => ({ trackRateLimit: async () => null }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (work: unknown) => work, revalidateTag: () => undefined }));
vi.mock("../supabase/admin", () => ({ getSupabaseAdminClient: () => world.db }));
vi.mock("./client", () => {
  const client = (mode: string) => (world.stripe as FakeStripe).client(mode === "test");
  return { hasStripeKey: () => true, stripeClient: client, requireStripe: client };
});

const stripeRepo = await import("../repository/stripe");
const adminRepo = await import("../repository/stripe-admin");
const engagement = await import("../repository/engagement");
const payRoute = await import("../../app/api/payments/stripe/route");
const webhookRoute = await import("../../app/api/payments/stripe/webhook/route");

let pg: PGlite;
let fake: FakeStripe;
const variant = CATALOG[0]!.variants[0]!;
const CENTS = 129_900;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  `);
  const dir = join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".sql")).sort()) await pg.exec(readFileSync(join(dir, file), "utf8"));
  world.db = pgliteSupabase(pg);
}, 60_000);

beforeEach(async () => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://mahanditech.co.ke";
  fake = new FakeStripe();
  world.stripe = fake;
  await pg.exec("delete from order_intents; delete from stripe_catalog; delete from stripe_webhooks; delete from store_settings where key = 'stripe_live'");
});

let serial = 0;
async function order(
  over: {
    test?: boolean;
    country?: string;
    purchase?: string;
    total?: number;
    quantity?: number;
    unit?: number;
    shipping?: number;
    itemPurchase?: string;
    configuration?: Record<string, unknown>;
  } = {}
) {
  serial += 1;
  // Real references never use the easily confused 0, 1, I and O.
  const reference = `MTS-ORD-2026-${String(serial).replace(/\d/g, (digit) => "BCDEFGHJKL"[Number(digit)]!).padStart(8, "A")}`;
  const total = over.total ?? CENTS;
  const { rows } = await pg.query<{ id: string }>(
    `insert into order_intents (reference, customer_name, phone, country_code, city, currency, units_per_usd, subtotal_usd_cents, shipping_usd_cents,
       total_usd_cents, total_local, payment_method, purchase_type, notes)
     values ($1, 'Anna Schmidt', '+4915112345678', $2, 'Berlin', 'USD', 1, $3, $4, $3, $5, 'Card', $6, $7) returning id`,
    [reference, over.country ?? "US", total, over.shipping ?? 0, total / 100, over.purchase ?? "full", over.test === false ? null : TEST_ORDER_NOTE]
  );
  await pg.query(
    `insert into order_items (id, order_id, product_id, variant_id, product_snapshot, variant_snapshot, quantity, unit_price_usd_cents, unit_price_local, purchase_type, configuration)
     values ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, $10)`,
    [
      reference,
      rows[0]!.id,
      CATALOG[0]!.id,
      variant.id,
      { name: CATALOG[0]!.name, image: CATALOG[0]!.image },
      { ...variant },
      over.quantity ?? 1,
      over.unit ?? CENTS,
      over.itemPurchase ?? over.purchase ?? "full",
      over.configuration ? JSON.stringify(over.configuration) : null
    ]
  );
  return { reference, id: rows[0]!.id };
}
const start = (reference: string, test = true) =>
  stripeRepo.startStripePayment({ reference, email: "anna@example.de", test, origin: "https://mahanditech.co.ke", ipCountry: "DE" });
const orderRow = async (id: string) =>
  (await pg.query<{ status: string; address: string; final_paid_amount: string; tracking_note: string }>("select * from order_intents where id = $1", [id])).rows[0]!;
const settle = async (reference: string) => stripeRepo.settleStripePayment((await stripeRepo.currentStripePayment(reference))!);
const lastSession = () => [...fake.sessions.keys()].at(-1)!;
const creates = () => fake.requests.filter((request) => request.path === "/v1/checkout/sessions");

describe("paying an order", () => {
  it("opens Stripe for the exact total, takes payment and records the address", async () => {
    const { reference, id } = await order();
    const opened = await start(reference);
    expect(opened).toMatchObject({ ok: true, url: expect.stringContaining("checkout.stripe.com") });

    const body = creates()[0]!.body;
    expect(fake.sessions.get(lastSession())!.amount_total).toBe(CENTS);
    expect(body.payment_method_types).toBeUndefined();
    expect(body.adaptive_pricing.enabled).toBe("true");
    // Checkout Studio configuration (see STRIPE_INTEGRATION_TODO.md).
    expect(body.ui_mode).toBe("hosted_page");
    expect(body.billing_address_collection).toBe("required");
    expect(body.phone_number_collection.enabled).toBe("true");
    expect(body.automatic_tax.enabled).toBe("false");
    expect(body.allow_promotion_codes).toBe("true");
    expect(body.submit_type).toBe("auto");
    expect(body.name_collection.individual).toEqual({ enabled: "true", optional: "true" });
    expect(body.saved_payment_method_options.payment_method_save).toBe("enabled");
    expect(body.integration_identifier).toBe("hosted_web_0001");
    expect(body.origin_context).toBe("web");
    // One-time payments: payment_method_collection only applies to subscriptions.
    expect(body.payment_method_collection).toBeUndefined();
    // Studio leaves shipping-address collection unset, so it is not sent.
    expect(body.shipping_address_collection).toBeUndefined();
    expect((await settle(reference)).status).toBe("open");
    expect((await orderRow(id)).status).toBe("pending-contact");

    fake.pay(lastSession(), { eur: 111_000 });
    // The webhook and the buyer's browser arrive together: one of them reports the payment, once.
    const row = (await stripeRepo.currentStripePayment(reference))!;
    const results = await Promise.all([stripeRepo.settleStripePayment(row), stripeRepo.settleStripePayment(row)]);
    expect(results.map((result) => result.status)).toEqual(["paid", "paid"]);
    expect(results.filter((result) => result.changed)).toHaveLength(1);

    const paid = await orderRow(id);
    expect(paid.status).toBe("paid");
    expect(Number(paid.final_paid_amount)).toBe(1299);
    expect(paid.address).toBe("Anna Schmidt, Hauptstr. 1, Berlin, 10115, Germany");
    expect((await stripeRepo.currentStripePayment(reference))).toMatchObject({ buyer_currency: "EUR", buyer_amount_minor: 111_000, amount_usd_cents: CENTS });
    expect(await start(reference)).toMatchObject({ ok: false, error: expect.stringContaining("already paid") });
  });

  it("charges the discounted total and shipping to the cent", async () => {
    const { reference } = await order({ total: 380_001, quantity: 3, unit: CENTS, shipping: 2_500 });
    expect((await start(reference)).ok).toBe(true);
    expect(fake.sessions.get(lastSession())!.amount_total).toBe(380_001);
  });

  it("reuses the open page instead of leaving two", async () => {
    const { reference } = await order();
    const [first, second] = [await start(reference), await start(reference)];
    expect(second).toEqual(first);
    expect(creates()).toHaveLength(1);
  });

  it("keeps test money and real money apart, and refuses African deliveries", async () => {
    expect((await start((await order({ test: true })).reference, false)).ok).toBe(false);
    expect((await start((await order({ test: false })).reference, true)).ok).toBe(false);
    expect((await start((await order({ test: false, country: "KE" })).reference, false)).ok).toBe(false);
    expect((await start((await order({ test: false })).reference, false)).ok).toBe(true);
    expect(creates()).toHaveLength(1);
  });

  it("charges only the deposit for an installment order and leaves the balance outstanding", async () => {
    const { reference, id } = await order({
      purchase: "installment",
      shipping: 2_500,
      configuration: { installment: { depositPercent: 40, months: 6 } }
    });
    expect((await start(reference)).ok).toBe(true);
    // 40% of $1,299.00 plus delivery — the rest is not charged today.
    expect(fake.sessions.get(lastSession())!.amount_total).toBe(51_960 + 2_500);
    expect((await stripeRepo.currentStripePayment(reference))!.amount_usd_cents).toBe(51_960 + 2_500);
    const body = creates()[0]!.body;
    expect(body.metadata.purchase_type).toBe("installment");
    expect(body.metadata.installment_deposit_percent).toBe("40");
    expect(body.metadata.installment_months).toBe("6");
    expect(body.custom_text.submit.message).toContain("40% deposit today");
    expect(body.payment_intent_data.description).toContain("installment deposit");

    fake.pay(lastSession());
    expect((await settle(reference)).status).toBe("paid");
    const settled = await orderRow(id);
    // The deposit settles the payment, not the order: the balance is still owed.
    expect(settled.status).toBe("awaiting-payment");
    expect(settled.tracking_note).toContain("deposit paid");
    expect(settled.tracking_note).toContain("not fully paid");
    expect(settled.final_paid_amount).toBeNull();
  });

  it("charges a trade-in order net of its estimated credit and flags the inspection", async () => {
    const { reference, id } = await order({
      purchase: "trade-in",
      total: CENTS - 30_000,
      configuration: { tradeIn: { model: "iPhone 12 · 128GB", estimatedCreditUsdCents: 30_000 } }
    });
    expect((await start(reference)).ok).toBe(true);
    expect(fake.sessions.get(lastSession())!.amount_total).toBe(CENTS - 30_000);
    const body = creates()[0]!.body;
    expect(body.metadata.purchase_type).toBe("trade-in");
    expect(body.metadata.trade_in_credit_usd_cents).toBe("30000");
    expect(body.custom_text.submit.message).toContain("after inspection");

    fake.pay(lastSession());
    expect((await settle(reference)).status).toBe("paid");
    const settled = await orderRow(id);
    expect(settled.status).toBe("paid");
    expect(settled.tracking_note).toContain("Trade-in device still to be received and inspected");
  });

  it("steps down optional Checkout Studio parameters instead of failing the sale", async () => {
    const { reference } = await order();
    fake.refuseSessionWhen = (body) =>
      body.saved_payment_method_options ? "Received unknown parameter: saved_payment_method_options" : null;
    expect((await start(reference)).ok).toBe(true);
    // Catalog attempt, inline attempt, then the level-1 retry without the
    // saved-payment/integration fields — the Studio core stays.
    expect(creates()).toHaveLength(3);
    const retried = creates()[2]!.body;
    expect(retried.saved_payment_method_options).toBeUndefined();
    expect(retried.integration_identifier).toBeUndefined();
    expect(retried.ui_mode).toBe("hosted_page");
  });

  it("reaches core parameters when the account refuses them all", async () => {
    const { reference } = await order();
    fake.refuseSessionWhen = (body) => (body.ui_mode ? "Received unknown parameter: ui_mode" : null);
    expect((await start(reference)).ok).toBe(true);
    expect(creates()).toHaveLength(4);
    const retried = creates()[3]!.body;
    expect(retried.ui_mode).toBeUndefined();
    expect(retried.custom_text).toBeUndefined();
    // Core parameters still carry the sale.
    expect(retried.metadata.order_reference).toBe(reference);
    expect(retried.shipping_options[0].shipping_rate_data.fixed_amount.amount).toBe("0");
  });

  it("does not release an order until a bank debit clears, and reports one that fails", async () => {
    const { reference, id } = await order();
    await start(reference);
    fake.pay(lastSession(), { delayed: true });
    expect((await settle(reference)).status).toBe("processing");
    expect((await orderRow(id)).status).toBe("awaiting-payment");
    expect(await start(reference)).toMatchObject({ ok: false, error: expect.stringContaining("already being processed") });

    const session = fake.sessions.get(lastSession())!;
    session.payment_intent.status = "requires_payment_method";
    session.payment_intent.last_payment_error = { message: "Insufficient funds" };
    expect(await settle(reference)).toMatchObject({ status: "failed", reason: "Insufficient funds" });
    expect((await orderRow(id)).status).toBe("awaiting-payment");

    // The buyer can try again, and this time it clears.
    expect((await start(reference)).ok).toBe(true);
    fake.pay(lastSession());
    expect((await settle(reference)).status).toBe("paid");
    expect((await orderRow(id)).status).toBe("paid");
  });

  it("holds an underpayment and a payment for a cancelled order for a person to check", async () => {
    const short = await order();
    await start(short.reference);
    fake.pay(lastSession(), { amount: 100 });
    expect((await settle(short.reference)).status).toBe("review");
    expect((await orderRow(short.id)).status).toBe("pending-contact");

    const gone = await order();
    await start(gone.reference);
    await pg.query("update order_intents set status = 'cancelled' where id = $1", [gone.id]);
    fake.pay(lastSession());
    expect((await settle(gone.reference)).status).toBe("review");
    expect((await settle(gone.reference)).status).toBe("review");
    expect((await orderRow(gone.id)).status).toBe("cancelled");
  });

  it("flags a card issued in Africa", async () => {
    const { reference } = await order();
    await start(reference);
    fake.pay(lastSession(), { cardCountry: "KE" });
    expect((await settle(reference)).row.note).toContain("issued in Kenya");
  });
});

describe("the payment routes", () => {
  const post = async (body: object) => {
    const response = await payRoute.POST(
      new Request("https://mahanditech.co.ke/api/payments/stripe", {
        method: "POST",
        headers: { origin: "https://mahanditech.co.ke", host: "mahanditech.co.ke" },
        body: JSON.stringify(body)
      })
    );
    return { status: response.status, body: await response.json() };
  };
  const from = (country: string, continent: string) => (world.headers = { "x-vercel-ip-country": country, "x-vercel-ip-continent": continent });
  const goLive = () => pg.query("insert into store_settings (key, value) values ('stripe_live', '{\"enabled\": true}')");
  const begin = (reference: string, timeZone = "Europe/Berlin") => post({ action: "start", reference, email: "anna@example.de", timeZone });

  it("lets only buyers abroad start a real payment, and only once live is on", async () => {
    const { reference } = await order({ test: false });
    from("DE", "EU");
    expect((await begin(reference)).status).toBe(403);
    await goLive();
    from("KE", "AF");
    expect((await begin(reference)).status).toBe(403);
    world.headers = {};
    expect((await begin(reference)).status).toBe(403);
    from("DE", "EU");
    expect((await begin(reference, "Africa/Nairobi")).status).toBe(403);
    expect(creates()).toHaveLength(0);
    expect(await begin(reference)).toMatchObject({ status: 200, body: { ok: true, url: expect.stringContaining("stripe.com") } });
    expect(creates()[0]!.body.success_url).toBe(`https://mahanditech.co.ke/pay/${reference}?card=return`);
    expect(await post({ action: "verify", reference })).toMatchObject({ body: { ok: true, state: "open" } });
  });

  it("marks the order paid from a signed webhook, alerts the team once and ignores forgeries", async () => {
    await goLive();
    from("DE", "EU");
    await adminRepo.setUpStripe("live");
    const { reference, id } = await order({ test: false });
    await begin(reference);
    fake.pay(lastSession());

    const payload = JSON.stringify({
      id: "evt_1",
      object: "event",
      livemode: true,
      type: "checkout.session.completed",
      data: { object: { id: lastSession(), object: "checkout.session" } }
    });
    const deliver = (secret: string) =>
      webhookRoute.POST(
        new Request("https://mahanditech.co.ke/api/payments/stripe/webhook", {
          method: "POST",
          headers: { "stripe-signature": fake.client(false).webhooks.generateTestHeaderString({ payload, secret }) },
          body: payload
        })
      );
    expect((await deliver("whsec_forged")).status).toBe(401);
    expect((await orderRow(id)).status).toBe("pending-contact");
    expect((await deliver("whsec_from_setup")).status).toBe(200);
    expect((await deliver("whsec_from_setup")).status).toBe(200);
    expect((await orderRow(id)).status).toBe("paid");
    const { rows } = await pg.query("select outcome from payment_events where reference = $1 and outcome = 'succeeded'", [reference]);
    expect(rows).toHaveLength(1);
    expect(await post({ action: "verify", reference })).toMatchObject({ body: { state: "paid", test: false } });
  });
});

describe("refunds", () => {
  it("refunds part, then the rest, in the buyer's currency", async () => {
    const { reference, id } = await order();
    await start(reference);
    fake.pay(lastSession(), { eur: 111_000 });
    const paymentId = (await settle(reference)).row.id;

    const part = await stripeRepo.refundStripePayment({ paymentId, usdCents: CENTS / 2, reason: "Scratched box" });
    expect(part).toMatchObject({ status: "partially_refunded", refundedUsdCents: CENTS / 2 });
    expect(fake.sessions.get(lastSession())!.payment_intent.latest_charge.amount_refunded).toBe(55_500);
    expect((await orderRow(id)).status).toBe("paid");
    await expect(stripeRepo.refundStripePayment({ paymentId, usdCents: CENTS, reason: "Too much" })).rejects.toThrow("more than what is left");

    expect(await stripeRepo.refundStripePayment({ paymentId, usdCents: null, reason: "Returned" })).toMatchObject({ status: "refunded", refundedUsdCents: CENTS });
    expect((await orderRow(id)).status).toBe("cancelled");
    await expect(stripeRepo.refundStripePayment({ paymentId, usdCents: null, reason: "Again" })).rejects.toThrow("already refunded");
  });

  it("will not refund an unpaid order, and shows when a delivered one closes", async () => {
    const { reference, id } = await order();
    await start(reference);
    const paymentId = (await stripeRepo.currentStripePayment(reference))!.id;
    await expect(stripeRepo.refundStripePayment({ paymentId, usdCents: null, reason: "No" })).rejects.toThrow("not been completed");
    fake.pay(lastSession());
    await settle(reference);
    await pg.query("update order_intents set status = 'delivered' where id = $1", [id]);
    const list = await stripeRepo.listStripePayments();
    expect(list.rows).toHaveLength(1);
    expect(list.rows[0]).toMatchObject({ customerName: "Anna Schmidt", deliveredAt: expect.any(String) });
  });
});

describe("setting up the account", () => {
  it("connects the webhook once and turns on every method Stripe allows", async () => {
    const report = await adminRepo.setUpStripe("test");
    expect(report.ready).toEqual(["Card", "iDEAL", "Klarna"].sort());
    expect(report.refused).toEqual([{ name: "Zip", reason: "zip needs an invitation" }]);
    await adminRepo.setUpStripe("test");
    expect(fake.endpoints.size).toBe(1);

    // An event signed with the stored secret is accepted; anything else is not.
    const body = JSON.stringify({ id: "evt_1", object: "event", livemode: false, type: "checkout.session.completed", data: { object: { id: "cs_1" } } });
    const sign = (secret: string) => fake.client(true).webhooks.generateTestHeaderString({ payload: body, secret });
    expect(await stripeRepo.readStripeWebhook(body, sign("whsec_from_setup"))).toMatchObject({ test: true });
    expect(await stripeRepo.readStripeWebhook(body, sign("whsec_wrong"))).toBeNull();
    expect(await stripeRepo.readStripeWebhook(`${body} `, sign("whsec_from_setup"))).toBeNull();
    expect(await stripeRepo.readStripeWebhook(body, null)).toBeNull();
  });

  it("sends every product and price once, then only what changed", async () => {
    const total = CATALOG.reduce((sum, product) => sum + product.variants.length, 0);
    let step = await adminRepo.syncCatalogStep("test");
    expect(step).toMatchObject({ done: 40, remaining: total - 40, total, errors: [] });
    while (step.remaining > 0) step = await adminRepo.syncCatalogStep("test");
    expect(fake.products.size).toBe(total);
    for (const product of CATALOG) {
      for (const item of product.variants) {
        const sent = fake.products.get(`mts_${item.id}`.replace(/[^A-Za-z0-9_-]/g, "_"))!;
        expect(fake.prices.get(sent.default_price)!.unit_amount, item.id).toBe(item.priceUsdCents);
        expect(sent.metadata.sku).toBe(item.sku);
        expect(sent.images[0]).toMatch(/^https:\/\/mahanditech\.co\.ke\//);
      }
    }
    expect(await adminRepo.syncCatalogStep("test")).toMatchObject({ done: 0, remaining: 0 });

    // A price that no longer matches is replaced, and a product removed from the site is archived.
    const row = (await pg.query<{ product_id: string }>("select product_id from stripe_catalog where variant_id = $1", [variant.id])).rows[0]!;
    fake.prices.get(fake.products.get(row.product_id)!.default_price)!.unit_amount = 1;
    await pg.query("update stripe_catalog set content_hash = 'old' where variant_id = $1", [variant.id]);
    fake.products.set("mts_gone", { id: "mts_gone", object: "product", active: true });
    await pg.query("insert into stripe_catalog (variant_id, test, product_id, price_usd_cents, content_hash) values ('gone', true, 'mts_gone', 1, 'x')");
    expect(await adminRepo.syncCatalogStep("test")).toMatchObject({ done: 2, remaining: 0 });
    expect(fake.prices.get(fake.products.get(row.product_id)!.default_price)!.unit_amount).toBe(variant.priceUsdCents);
    expect(fake.products.get("mts_gone")!.active).toBe(false);

    // Orders use the synced product, and still sell if it was archived by hand in Stripe.
    const { reference } = await order();
    await start(reference);
    expect(creates().at(-1)!.body.line_items[0].price_data.product).toBe(row.product_id);
    fake.products.get(row.product_id)!.active = false;
    expect((await start((await order()).reference)).ok).toBe(true);
    expect(creates().at(-1)!.body.line_items[0].price_data.product_data.name).toBe(CATALOG[0]!.name);
  }, 60_000);

  it("opens real payments only after a test payment, a test refund and the live setup", async () => {
    expect(await adminRepo.isStripeLiveOn()).toBe(false);
    await expect(adminRepo.setStripeLive(true, null as never)).rejects.toThrow("Not ready yet");

    const { reference } = await order();
    await start(reference);
    fake.pay(lastSession());
    const paymentId = (await settle(reference)).row.id;
    await stripeRepo.refundStripePayment({ paymentId, usdCents: null, reason: "Test" });
    await adminRepo.setUpStripe("live");
    await expect(adminRepo.setStripeLive(true, null as never)).rejects.toThrow("live catalog");
    let step = await adminRepo.syncCatalogStep("live");
    while (step.remaining > 0) step = await adminRepo.syncCatalogStep("live");
    await adminRepo.setStripeLive(true, null as never);
    expect(await adminRepo.isStripeLiveOn()).toBe(true);
    await adminRepo.setStripeLive(false, null as never);
    expect(await adminRepo.isStripeLiveOn()).toBe(false);
  }, 60_000);
});

describe("reviews", () => {
  it("publishes customers' reviews, verifies them against a delivered order, and keeps contact details private", async () => {
    // The wall starts with the operator-approved reviews seeded by 0015.
    const seeded = await engagement.listPublishedReviews();
    expect(seeded).toHaveLength(207);
    expect(seeded.every((review) => !review.verified)).toBe(true);
    const { reference, id } = await order({ test: false });
    const add = async (orderReference: string) => {
      await engagement.createReview({ customerName: "Anna", country: "Germany", rating: 2, title: "Late", body: "It arrived a week late.", orderReference, email: "anna@example.de" });
      return (await pg.query<{ id: string }>("select id from reviews where status = 'pending'")).rows[0]!.id;
    };
    expect(await engagement.publishReview(await add(reference))).toEqual({ verified: false });
    await pg.query("update order_intents set status = 'delivered' where id = $1", [id]);
    expect(await engagement.publishReview(await add(reference.toLowerCase()))).toEqual({ verified: true });

    const shown = await engagement.listPublishedReviews();
    expect(shown).toHaveLength(209);
    expect(shown.slice(0, 2).map((review) => review.verified)).toEqual([true, false]);
    expect(JSON.stringify(shown)).not.toMatch(/anna@example\.de|MTS-ORD/);
    // The public database keys cannot read the private columns either.
    await pg.exec("set role anon");
    await expect(pg.query("select email from reviews")).rejects.toThrow(/permission denied/);
    await pg.exec("reset role");
  });
});
