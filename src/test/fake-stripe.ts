import Stripe from "stripe";
import { STRIPE_API_VERSION } from "../lib/stripe/core";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** "line_items[0][price_data][currency]=usd" → nested objects, as Stripe reads them. */
export function parseForm(body: string): Json {
  const root: Json = {};
  for (const [key, value] of new URLSearchParams(body)) {
    const path = key.replace(/\]/g, "").split("[");
    let node = root;
    path.forEach((part, index) => {
      if (index === path.length - 1) node[part] = value;
      else node = node[part] ??= {};
    });
  }
  return root;
}

/** A small in-memory Stripe that the real Stripe SDK talks to. */
export class FakeStripe {
  sessions = new Map<string, Json>();
  products = new Map<string, Json>();
  prices = new Map<string, Json>();
  endpoints = new Map<string, Json>();
  /** Methods Stripe refuses to switch on. */
  refuses = new Set(["zip"]);
  /** When set, checkout sessions whose body it flags are refused like an unknown parameter. */
  refuseSessionWhen: ((body: Json) => string | null) | null = null;
  config: Json = { id: "pmc_1", object: "payment_method_configuration", is_default: true, active: true, application: null };
  requests: { method: string; path: string; body: Json }[] = [];
  private replies = new Map<string, Json>();
  private counter = 0;

  constructor() {
    for (const [name, on] of Object.entries({ card: true, klarna: false, ideal: false, zip: false })) this.setMethod(name, on);
  }
  private setMethod(name: string, on: boolean) {
    this.config[name] = { available: on, display_preference: { overridable: null, preference: on ? "on" : "none", value: on ? "on" : "off" } };
  }
  private id(prefix: string) {
    this.counter += 1;
    return `${prefix}_${this.counter}`;
  }

  client(test: boolean) {
    return new Stripe(test ? "sk_test_fake" : "sk_live_fake", {
      apiVersion: STRIPE_API_VERSION,
      maxNetworkRetries: 0,
      httpClient: Stripe.createFetchHttpClient(((url: string | URL, init: RequestInit) => this.fetch(String(url), init)) as typeof fetch)
    });
  }

  private async fetch(url: string, init: RequestInit) {
    const { pathname } = new URL(url);
    const headers = new Headers(init.headers);
    const body = parseForm(typeof init.body === "string" ? init.body : "");
    const key = headers.get("idempotency-key");
    if (key && this.replies.has(key)) return Response.json(this.replies.get(key));
    this.requests.push({ method: init.method ?? "GET", path: pathname, body });
    try {
      const reply = this.handle(init.method ?? "GET", pathname.replace("/v1/", ""), body);
      if (key) this.replies.set(key, structuredClone(reply));
      return Response.json(reply);
    } catch (error) {
      const { status = 400, message, code } = error as { status?: number; message: string; code?: string };
      return Response.json({ error: { type: "invalid_request_error", message, code } }, { status });
    }
  }

  private fail(message: string, code?: string, status = 400): never {
    throw Object.assign(new Error(message), { code, status });
  }

  private handle(method: string, path: string, body: Json): Json {
    const [resource, id, action] = path.startsWith("checkout/sessions") ? ["sessions", path.split("/")[2], path.split("/")[3]] : path.split("/");
    const post = method === "POST";
    if (resource === "sessions" && !id) return this.createSession(body);
    if (resource === "sessions") {
      const session = this.sessions.get(id!) ?? this.fail("No such session", "resource_missing", 404);
      if (action === "expire") Object.assign(session, { status: "expired", url: null });
      return session;
    }
    if (resource === "refunds") return this.refund(body);
    if (resource === "account") {
      return { id: "acct_1", object: "account", country: "US", default_currency: "usd", charges_enabled: true, payouts_enabled: true, business_profile: { name: "MAHANDI" }, requirements: { currently_due: [] } };
    }
    if (resource === "webhook_endpoints") {
      if (!id && !post) return { object: "list", data: [...this.endpoints.values()], has_more: false, url: "/v1/webhook_endpoints" };
      if (method === "DELETE") return this.endpoints.delete(id!), { id, object: "webhook_endpoint", deleted: true };
      if (id) return Object.assign(this.endpoints.get(id)!, { status: "enabled" });
      const endpoint = { id: this.id("we"), object: "webhook_endpoint", url: body.url, metadata: body.metadata, status: "enabled" };
      this.endpoints.set(endpoint.id, endpoint);
      return { ...endpoint, secret: "whsec_from_setup" };
    }
    if (resource === "payment_method_configurations") {
      if (!id) return { object: "list", data: [this.config], has_more: false, url: "/v1/payment_method_configurations" };
      if (post) {
        for (const name of Object.keys(body)) {
          if (this.refuses.has(name)) this.fail(`${name} needs an invitation`);
          this.setMethod(name, true);
        }
      }
      return this.config;
    }
    if (resource === "products") {
      if (post && !id) {
        if (this.products.has(body.id)) this.fail("Product already exists", "resource_already_exists");
        const price = this.createPrice({ product: body.id, ...body.default_price_data });
        const product = { object: "product", active: true, ...body, default_price: price.id };
        this.products.set(body.id, product);
        return product;
      }
      const product = this.products.get(id!) ?? this.fail("No such product", "resource_missing", 404);
      if (post) Object.assign(product, body, "active" in body ? { active: body.active === "true" } : {});
      return post ? product : { ...product, default_price: this.prices.get(product.default_price) };
    }
    if (resource === "prices") {
      if (!id) return this.createPrice(body);
      return Object.assign(this.prices.get(id)!, { active: body.active !== "false" });
    }
    return this.fail(`The fake has no ${method} ${path}`, undefined, 404);
  }

  private createPrice(body: Json) {
    const price = { id: this.id("price"), object: "price", active: true, currency: body.currency, unit_amount: Number(body.unit_amount), product: body.product };
    this.prices.set(price.id, price);
    return price;
  }

  private createSession(body: Json) {
    const refusal = this.refuseSessionWhen?.(body);
    if (refusal) this.fail(refusal, "parameter_unknown");
    let total = Number(body.shipping_options[0].shipping_rate_data.fixed_amount.amount);
    for (const line of Object.values(body.line_items) as Json[]) {
      const { product, unit_amount } = line.price_data;
      if (product && !this.products.get(product)?.active) this.fail(`No such product: '${product}'`, "resource_missing");
      total += Number(unit_amount) * Number(line.quantity);
    }
    const id = this.id("cs_test");
    const session: Json = {
      id,
      object: "checkout.session",
      url: `https://checkout.stripe.com/c/pay/${id}`,
      status: "open",
      payment_status: "unpaid",
      amount_total: total,
      currency: "usd",
      payment_intent: null,
      metadata: body.metadata
    };
    this.sessions.set(id, session);
    return session;
  }

  /** The buyer finishes Stripe's page. `delayed` is a bank debit that clears later; `eur` is Adaptive Pricing. */
  pay(id: string, options: { delayed?: boolean; eur?: number; cardCountry?: string; method?: string; amount?: number } = {}) {
    const session = this.sessions.get(id)!;
    const intent = this.id("pi");
    const usd = options.amount ?? session.amount_total;
    const type = options.method ?? (options.delayed ? "us_bank_account" : "card");
    Object.assign(session, {
      status: "complete",
      url: null,
      payment_status: options.delayed ? "unpaid" : "paid",
      ...(options.eur ? { currency: "eur", amount_total: options.eur, currency_conversion: { source_currency: "usd", amount_total: usd, amount_subtotal: usd, fx_rate: "0.9" } } : { amount_total: usd }),
      collected_information: {
        shipping_details: { name: "Anna Schmidt", address: { line1: "Hauptstr. 1", line2: null, city: "Berlin", state: null, postal_code: "10115", country: "DE" } }
      },
      payment_intent: {
        id: intent,
        object: "payment_intent",
        status: options.delayed ? "processing" : "succeeded",
        last_payment_error: null,
        latest_charge: {
          id: this.id("ch"),
          object: "charge",
          amount: options.eur ?? usd,
          amount_refunded: 0,
          disputed: false,
          payment_method_details: { type, ...(type === "card" ? { card: { brand: "visa", country: options.cardCountry ?? "DE", wallet: null } } : {}) }
        }
      }
    });
    return intent;
  }

  private refund(body: Json) {
    const session = [...this.sessions.values()].find((entry) => entry.payment_intent?.id === body.payment_intent)!;
    const charge = session.payment_intent.latest_charge;
    if (charge.amount_refunded + Number(body.amount) > charge.amount) this.fail("Refund is greater than the unrefunded amount");
    charge.amount_refunded += Number(body.amount);
    return { id: this.id("re"), object: "refund", amount: Number(body.amount), status: "succeeded" };
  }
}
