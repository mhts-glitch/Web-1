import { cookies, headers } from "next/headers";
import { COUNTRIES, DEFAULT_COUNTRY, FALLBACK_COUNTRY, getCountry } from "./constants";
import { isAbroad } from "./geo";

export const REGION_COOKIE = "mts-region";
export const CITY_COOKIE = "mts-city";

/**
 * Pure resolution, exported for tests.
 *
 * Order: manual selection (cookie) → the signed-in customer's saved country →
 * Vercel IP geolocation → Kenya when there is no geolocation at all (local dev).
 * A visitor whose IP resolves to a country we do not serve directly (UK, USA,
 * UAE…) gets Rest of World pricing in USD — never Kenyan shillings.
 */
export function resolveCountryCode(input: {
  manual?: string | null;
  profile?: string | null;
  ip?: string | null;
}): { code: string; source: "manual" | "profile" | "geo" | "default" } {
  const known = (code?: string | null) => {
    const upper = code?.toUpperCase();
    return upper && COUNTRIES.some((country) => country.code === upper) ? upper : null;
  };
  const manual = known(input.manual);
  if (manual) return { code: manual, source: "manual" };
  const profile = known(input.profile);
  if (profile) return { code: profile, source: "profile" };
  const ip = input.ip?.toUpperCase();
  if (ip && ip !== "XX") return { code: known(ip) ?? FALLBACK_COUNTRY, source: "geo" };
  return { code: DEFAULT_COUNTRY, source: "default" };
}

export async function getServerRegion(options: { profileCountry?: string | null } = {}) {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const manual = cookieStore.get(REGION_COOKIE)?.value;
  const ipCountry = headerStore.get("x-vercel-ip-country");
  const ipContinent = headerStore.get("x-vercel-ip-continent");
  const ipCity = headerStore.get("x-vercel-ip-city");
  const cityCookie = cookieStore.get(CITY_COOKIE)?.value;

  const resolved = resolveCountryCode({ manual, profile: options.profileCountry, ip: ipCountry });
  const country = getCountry(resolved.code);
  const fallback = getCountry(FALLBACK_COUNTRY);

  const safeDecode = (value: string) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  // Only trust the IP city when the IP country is the country being shown.
  const ipCityMatches = ipCountry?.toUpperCase() === country.code;
  const city = cityCookie
    ? safeDecode(cityCookie)
    : ipCity && ipCityMatches
      ? safeDecode(ipCity)
      : country.cities[0] ?? "";

  return {
    country,
    city,
    currency: country.currency,
    source: resolved.source,
    ipCountry: ipCountry?.toUpperCase() ?? null,
    ipContinent: ipContinent?.toUpperCase() ?? null,
    /** Where the visitor really is. Decides online payment; the country picker does not. */
    abroad: isAbroad({ ipCountry, ipContinent }),
    fallbackCountry: fallback
  };
}
