/**
 * USDC checkout: settings and pure helpers shared by the browser and the server.
 *
 * Buyers in the US and Europe can pay in USDC on Base. They sign in with
 * Privy, top up with a card or bank transfer if needed, and send USDC from their
 * own wallet to ours. The server marks an order paid only after it finds that
 * transfer on the blockchain (see usdc-verify.ts).
 */

import { isAbroad, type VisitorLocation } from "./geo";

/** Base mainnet. */
export const USDC_CHAIN_ID = 8453;
export const USDC_CHAIN_CAIP2 = "eip155:8453" as const;
/** Circle's native USDC on Base. */
export const USDC_TOKEN_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as const;
export const USDC_DECIMALS = 6;
export const USDC_EXPLORER_TX = "https://basescan.org/tx/";

/**
 * Real payments use Base. Admin test payments use Base Sepolia, Base's free
 * test network, with Circle's test USDC (free from faucet.circle.com): the
 * whole flow runs for real, but no money moves.
 */
export type UsdcNetwork = "base" | "base-sepolia";
export const USDC_NETWORKS: Record<
  UsdcNetwork,
  { chainId: number; caip2: `eip155:${number}`; token: `0x${string}`; explorerTx: string; label: string }
> = {
  base: { chainId: USDC_CHAIN_ID, caip2: USDC_CHAIN_CAIP2, token: USDC_TOKEN_ADDRESS, explorerTx: USDC_EXPLORER_TX, label: "Base" },
  "base-sepolia": {
    chainId: 84532,
    caip2: "eip155:84532",
    token: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    explorerTx: "https://sepolia.basescan.org/tx/",
    label: "Base Sepolia (test)"
  }
};

/** The payment method name stored on orders. */
export const USDC_METHOD_ID = "usdc";
export const USDC_METHOD_NAME = "USDC (card, bank transfer or crypto wallet)";
export const USDC_METHOD_INSTRUCTIONS =
  "Pay now in USDC, a digital US dollar. No crypto needed: top up with a card or bank transfer, or pay from your own wallet. Processed securely as USDC on Base via Privy (Stripe, MoonPay).";

/**
 * Stripe Checkout. The stored id stays "card" so older orders and payment logs
 * keep their meaning, but Stripe offers far more than cards.
 */
export const CARD_METHOD_ID = "card";
export const CARD_METHOD_NAME = "Pay online: card, Apple Pay, Google Pay and more";
export const CARD_METHOD_INSTRUCTIONS =
  "Pay now on Stripe's secure page with Visa, Mastercard, Amex, Apple Pay, Google Pay, or a local method available in your country.";

/** Online payment methods (both pay immediately on this site). */
export function isOnlineMethod(name: string) {
  return name === USDC_METHOD_NAME || name === CARD_METHOD_NAME;
}

/** Cookie an admin sets on their own browser to run test payments. */
export const PAY_TEST_COOKIE = "mts-pay-test";
export const TEST_ORDER_NOTE = "[TEST ORDER - do not ship]";

/** Public Privy app ID (safe to ship to the browser). Override with NEXT_PUBLIC_PRIVY_APP_ID. */
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmxmk8i5a00420il5lyye27cg";

/**
 * Countries where the USDC option is offered, by the visitor's IP country:
 * the United States, the 27 EU member states, the rest of the EEA (Iceland,
 * Liechtenstein, Norway), the United Kingdom and Switzerland.
 */
export const USDC_COUNTRIES = new Set([
  "US",
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
  "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO",
  "GB", "CH"
]);

/** Stripe: the visitor is outside Africa and shopping in our "Rest of World" region, which is priced in USD. */
export function onlineRegionAllowed(input: VisitorLocation & { currency: string }) {
  return input.currency === "USD" && isAbroad(input);
}

/** The visitor's region must be priced in USD (our "Rest of World" region) and their IP in a USDC country. */
export function usdcRegionAllowed(input: VisitorLocation & { currency: string }) {
  return onlineRegionAllowed(input) && Boolean(input.ipCountry && USDC_COUNTRIES.has(input.ipCountry.toUpperCase()));
}

/** Whole USD amount (2 decimals) to USDC base units (6 decimals), without floating-point drift. */
export function usdToUnits(amountUsd: number): bigint {
  const cents = Math.round(amountUsd * 100);
  return BigInt(cents) * 10_000n;
}

export function unitsToUsd(units: bigint): number {
  return Number(units / 10_000n) / 100;
}

export function isEvmAddress(value: string | null | undefined): value is `0x${string}` {
  return typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value);
}

export function isTxHash(value: string | null | undefined): value is `0x${string}` {
  return typeof value === "string" && /^0x[0-9a-fA-F]{64}$/.test(value);
}

/** ERC-20 transfer(to, amount) calldata. */
export function encodeUsdcTransfer(to: `0x${string}`, units: bigint): `0x${string}` {
  const address = to.slice(2).toLowerCase().padStart(64, "0");
  const amount = units.toString(16).padStart(64, "0");
  return `0xa9059cbb${address}${amount}`;
}

/** The order total in US dollars, whatever currency it was priced in. */
export function orderUsdAmount(order: { currency: string; totalLocal: number; totalUsdCents: number }) {
  return order.currency === "USD" ? Math.round(order.totalLocal * 100) / 100 : order.totalUsdCents / 100;
}
