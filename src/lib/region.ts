import { cookies, headers } from "next/headers";
import { COUNTRIES, DEFAULT_COUNTRY, FALLBACK_COUNTRY, getCountry } from "./constants";

export const REGION_COOKIE = "mts-region";
export const CITY_COOKIE = "mts-city";

/**
 * Detection order (per approved architecture):
 * manual cookie override → Vercel geolocation header → default Kenya → rest-of-world USD.
 * A private IP fallback is intentionally absent: we never call a third-party IP
 * service in the request path.
 */
export async function getServerRegion() {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const manual = cookieStore.get(REGION_COOKIE)?.value?.toUpperCase();
  const ipCountry = headerStore.get("x-vercel-ip-country")?.toUpperCase();
  const ipCity = headerStore.get("x-vercel-ip-city");
  const cityCookie = cookieStore.get(CITY_COOKIE)?.value;

  const known = (code?: string | null) => (code && COUNTRIES.some((c) => c.code === code ? true : false) ? code : null);
  const countryCode = known(manual) ?? known(ipCountry) ?? DEFAULT_COUNTRY;
  const country = getCountry(countryCode);
  const fallback = getCountry(FALLBACK_COUNTRY);

  const city = cityCookie
    ? decodeURIComponent(cityCookie)
    : ipCity
      ? decodeURIComponent(ipCity)
      : country.cities[0] ?? "";

  return {
    country,
    city,
    currency: country.currency,
    source: manual ? ("manual" as const) : ipCountry ? ("geo" as const) : ("default" as const),
    fallbackCountry: fallback
  };
}
