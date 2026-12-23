import "server-only";
import Stripe from "stripe";
import { pickKey, STRIPE_API_VERSION, type StripeMode } from "./core";

const keyFor = (mode: StripeMode) =>
  pickKey(mode, { main: process.env.STRIPE_SECRET_KEY, test: process.env.STRIPE_TEST_SECRET_KEY });

export function hasStripeKey(mode: StripeMode) {
  return keyFor(mode) !== null;
}

/** A Stripe client for one mode, or null when that mode has no key. */
export function stripeClient(mode: StripeMode): Stripe | null {
  const key = keyFor(mode);
  if (!key) return null;
  return new Stripe(key, {
    apiVersion: STRIPE_API_VERSION,
    maxNetworkRetries: 2,
    timeout: 20_000,
    appInfo: { name: "MAHANDI TECH SUPPLIERS storefront", url: "https://mahanditech.co.ke" }
  });
}

export function requireStripe(mode: StripeMode): Stripe {
  const client = stripeClient(mode);
  if (!client) {
    throw new Error(
      mode === "test"
        ? "No Stripe test key is set. Add STRIPE_TEST_SECRET_KEY (sk_test_…) in Vercel and redeploy."
        : "No live Stripe key is set. STRIPE_SECRET_KEY must hold a key that starts with sk_live_ or rk_live_."
    );
  }
  return client;
}
