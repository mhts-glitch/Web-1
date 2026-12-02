import "server-only";
import { FALLBACK_RATES } from "./constants";
import type { ExchangeRates } from "./types";
import type { RateSettings } from "./currency";

type CachedRates = RateSettings & { fetchedAt: number };

let cache: CachedRates | null = null;
const TTL_MS = 1000 * 60 * 60 * 6;

function parseRatePayload(payload: unknown): Partial<ExchangeRates> | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  const container =
    (record.rates as Record<string, unknown> | undefined) ??
    (record.conversion_rates as Record<string, unknown> | undefined) ??
    (record.data as Record<string, unknown> | undefined);
  if (!container || typeof container !== "object") return null;

  const parsed: Partial<ExchangeRates> = {};
  for (const code of ["KES", "UGX", "RWF", "ZMW", "MWK", "TZS"] as const) {
    const value = Number(container[code]);
    if (Number.isFinite(value) && value > 0) parsed[code] = value;
  }
  parsed.USD = 1;
  return Object.keys(parsed).length > 1 ? parsed : null;
}

/**
 * Live FX is best-effort and never blocks a page render. Any failure returns the
 * last known good rates, then the bundled reference rates, so pricing always resolves.
 */
export async function getRateSettings(): Promise<RateSettings> {
  const now = Date.now();
  if (cache && now - cache.fetchedAt < TTL_MS) return stripCache(cache);

  const url = process.env.EXCHANGE_RATE_API_URL;
  if (!url) return { ...defaultSettings(), source: "fallback" };

  try {
    const response = await fetch(url, {
      next: { revalidate: 60 * 60 * 6 },
      headers: process.env.EXCHANGE_RATE_API_KEY
        ? { Authorization: `Bearer ${process.env.EXCHANGE_RATE_API_KEY}` }
        : {}
    });
    if (!response.ok) throw new Error(`FX provider responded ${response.status}`);
    const payload = await response.json();
    const parsed = parseRatePayload(payload);
    if (!parsed) throw new Error("FX provider payload missing rates");

    const rates: ExchangeRates = { ...FALLBACK_RATES, ...parsed, USD: 1 };
    cache = {
      rates,
      markupBps: Number(process.env.CURRENCY_MARKUP_BPS ?? 0),
      source: "live",
      updatedAt: new Date().toISOString(),
      fetchedAt: now
    };
    return stripCache(cache);
  } catch (error) {
    console.warn("[mahandi] FX refresh failed, using last known rates", error);
    if (cache) return stripCache(cache);
    return { ...defaultSettings(), source: "fallback" };
  }
}

function defaultSettings(): RateSettings {
  return {
    rates: FALLBACK_RATES,
    markupBps: Number(process.env.CURRENCY_MARKUP_BPS ?? 0),
    source: "fallback",
    updatedAt: new Date().toISOString()
  };
}

function stripCache(value: CachedRates): RateSettings {
  return {
    rates: value.rates,
    markupBps: value.markupBps,
    source: value.source,
    updatedAt: value.updatedAt
  };
}
