import { CURRENCY_META, FALLBACK_RATES } from "./constants";
import type { CurrencyCode, ExchangeRates } from "./types";
import { clamp } from "./utils";

export type RateSettings = {
  rates: ExchangeRates;
  markupBps: number;
  source: "fallback" | "live" | "admin";
  updatedAt: string;
};

export const DEFAULT_RATE_SETTINGS: RateSettings = {
  rates: FALLBACK_RATES,
  markupBps: 0,
  source: "fallback",
  updatedAt: new Date("2026-01-01T00:00:00Z").toISOString()
};

export function convertUsdCents(
  usdCents: number,
  currency: CurrencyCode,
  rates: ExchangeRates,
  markupBps = 0
): number {
  const rate = rates[currency] ?? rates.USD;
  const multiplier = 1 + clamp(markupBps, 0, 3000) / 10_000;
  const raw = (usdCents / 100) * rate * multiplier;
  const decimals = CURRENCY_META[currency].decimals;
  const factor = 10 ** decimals;
  return Math.round(raw * factor) / factor;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; showCode?: boolean }
): string {
  const meta = CURRENCY_META[currency];
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: options?.compact ? 0 : meta.decimals,
    maximumFractionDigits: options?.compact ? 1 : meta.decimals,
    notation: options?.compact ? "compact" : "standard"
  }).format(amount);
  return `${meta.symbol} ${formatted}${options?.showCode ? ` ${currency}` : ""}`;
}

export function formatUsdCents(
  usdCents: number,
  currency: CurrencyCode,
  rates: ExchangeRates = FALLBACK_RATES,
  markupBps = 0,
  options?: { compact?: boolean; showCode?: boolean }
) {
  return formatMoney(convertUsdCents(usdCents, currency, rates, markupBps), currency, options);
}

export function usdEquivalent(localAmount: number, currency: CurrencyCode, rates: ExchangeRates) {
  const rate = rates[currency] || 1;
  return localAmount / rate;
}

export function calculateInstallment(input: {
  priceUsdCents: number;
  depositPercent: number;
  months: number;
  annualAdminRateBps?: number;
}) {
  const price = input.priceUsdCents / 100;
  const depositPercent = clamp(input.depositPercent, 10, 90);
  const months = Math.max(1, Math.round(input.months));
  const deposit = price * (depositPercent / 100);
  const principal = Math.max(0, price - deposit);
  const adminRate = (input.annualAdminRateBps ?? 0) / 10_000;
  const financed = principal * (1 + adminRate * (months / 12));
  const monthly = financed / months;
  const weekly = financed / Math.max(1, months * 4.345);
  return {
    price,
    deposit,
    principal,
    financed,
    monthly,
    weekly,
    total: deposit + financed
  };
}

export function estimateTradeIn(input: {
  baseValueUsdCents: number;
  batteryHealth: number;
  screenCondition: "excellent" | "good" | "fair" | "poor";
  bodyCondition: "excellent" | "good" | "fair" | "poor";
}) {
  const batteryFactor =
    input.batteryHealth >= 90 ? 1 : input.batteryHealth >= 85 ? 0.94 : input.batteryHealth >= 80 ? 0.86 : 0.72;
  const screenFactors = { excellent: 1, good: 0.93, fair: 0.78, poor: 0.52 };
  const bodyFactors = { excellent: 1, good: 0.95, fair: 0.82, poor: 0.6 };
  const midpoint =
    input.baseValueUsdCents * batteryFactor * screenFactors[input.screenCondition] * bodyFactors[input.bodyCondition];
  const min = Math.round((midpoint * 0.9) / 100) * 100;
  const max = Math.round((midpoint * 1.08) / 100) * 100;
  return { minUsdCents: Math.max(0, min), maxUsdCents: Math.max(min, max) };
}

export function getRateDisclaimer(source: RateSettings["source"]) {
  if (source === "live") return "Converted at the latest available market rate. Final rate is confirmed before payment.";
  if (source === "admin") return "Converted using the store's confirmed rate. Final value is reconfirmed on WhatsApp.";
  return "Indicative conversion only. Your final local-currency total is confirmed before payment.";
}