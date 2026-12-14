/**
 * USDC checkout: settings and pure helpers shared by the browser and the server.
 *
 * Buyers in the US and Europe can pay in USDC on Base. They sign in with
 * Privy, top up with a card or Apple Pay if needed, and send USDC from their
 * own wallet to ours. The server marks an order paid only after it finds that
 * transfer on the blockchain (see usdc-verify.ts).
 */

/** Base mainnet. */
export const USDC_CHAIN_ID = 8453;
export const USDC_CHAIN_CAIP2 = "eip155:8453" as const;
/** Circle's native USDC on Base. */
export const USDC_TOKEN_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as const;
export const USDC_DECIMALS = 6;
export const USDC_EXPLORER_TX = "https://basescan.org/tx/";

/** The payment method name stored on orders. */
export const USDC_METHOD_ID = "usdc";
export const USDC_METHOD_NAME = "USDC (card, Apple Pay or crypto wallet)";
export const USDC_METHOD_INSTRUCTIONS =
  "Pay now in USDC, a digital US dollar. No crypto needed: top up with a card or Apple Pay, or pay from your own wallet. Processed securely as USDC on Base via Privy and Stripe.";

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

/** The visitor's region must be priced in USD (our "Rest of World" region) and their IP in a USDC country. */
export function usdcRegionAllowed(input: { ipCountry: string | null | undefined; currency: string }) {
  return input.currency === "USD" && Boolean(input.ipCountry && USDC_COUNTRIES.has(input.ipCountry.toUpperCase()));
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
