/**
 * Who may pay online: visitors abroad, meaning on any continent except Africa.
 *
 * The decision uses the visitor's IP location, which Vercel adds to every
 * request and a visitor cannot edit. The country picker (a cookie) only changes
 * the currency shown and never unlocks online payment.
 */

/** Every country and territory on the African continent, including its islands (ISO 3166-1). */
export const AFRICAN_COUNTRIES: ReadonlySet<string> = new Set([
  "DZ", "AO", "BJ", "BW", "BF", "BI", "CV", "CM", "CF", "TD", "KM", "CG", "CD", "CI", "DJ", "EG", "GQ", "ER", "SZ", "ET",
  "GA", "GM", "GH", "GN", "GW", "KE", "LS", "LR", "LY", "MG", "MW", "ML", "MR", "MU", "MA", "MZ", "NA", "NE", "NG", "RW",
  "ST", "SN", "SC", "SL", "SO", "ZA", "SS", "SD", "TZ", "TG", "TN", "UG", "ZM", "ZW",
  // Territories: Western Sahara, Réunion, Mayotte, Saint Helena, Ascension and Tristan da Cunha.
  "EH", "RE", "YT", "SH", "AC", "TA"
]);

/**
 * Countries Stripe Checkout can take a delivery address for, except African
 * ones. Taken from Stripe's API schema (2026-12-16). Countries missing here,
 * such as Cuba, Iran, North Korea and Syria, are ones Stripe does not serve.
 */
export const ABROAD_COUNTRIES = [
  "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AQ", "AR", "AT", "AU", "AW", "AX", "AZ", "BA", "BB", "BD", "BE", "BG", "BH",
  "BL", "BM", "BN", "BO", "BQ", "BR", "BS", "BT", "BV", "BY", "BZ", "CA", "CH", "CK", "CL", "CN", "CO", "CR", "CW", "CY",
  "CZ", "DE", "DK", "DM", "DO", "EC", "EE", "ES", "FI", "FJ", "FK", "FO", "FR", "GB", "GD", "GE", "GF", "GG", "GI", "GL",
  "GP", "GR", "GS", "GT", "GU", "GY", "HK", "HN", "HR", "HT", "HU", "ID", "IE", "IL", "IM", "IN", "IO", "IQ", "IS", "IT",
  "JE", "JM", "JO", "JP", "KG", "KH", "KI", "KN", "KR", "KW", "KY", "KZ", "LA", "LB", "LC", "LI", "LK", "LT", "LU", "LV",
  "MC", "MD", "ME", "MF", "MK", "MM", "MN", "MO", "MQ", "MS", "MT", "MV", "MX", "MY", "NC", "NI", "NL", "NO", "NP", "NR",
  "NU", "NZ", "OM", "PA", "PE", "PF", "PG", "PH", "PK", "PL", "PM", "PN", "PR", "PS", "PT", "PY", "QA", "RO", "RS", "RU",
  "SA", "SB", "SE", "SG", "SI", "SJ", "SK", "SM", "SR", "SV", "SX", "TC", "TF", "TH", "TJ", "TK", "TL", "TM", "TO", "TR",
  "TT", "TV", "TW", "UA", "US", "UY", "UZ", "VA", "VC", "VE", "VG", "VN", "VU", "WF", "WS", "XK", "YE"
] as const;

export type AbroadCountry = (typeof ABROAD_COUNTRIES)[number];
const ABROAD_SET: ReadonlySet<string> = new Set(ABROAD_COUNTRIES);

export type VisitorLocation = {
  /** Vercel's x-vercel-ip-country. */
  ipCountry: string | null | undefined;
  /** Vercel's x-vercel-ip-continent: AF, AN, AS, EU, NA, OC or SA. */
  ipContinent?: string | null | undefined;
};

/**
 * True only when the visitor is clearly outside Africa. An unknown location
 * (no header, "XX", or the Tor network's "T1") is treated as not abroad, and so
 * is any disagreement between the country and the continent.
 */
export function isAbroad({ ipCountry, ipContinent }: VisitorLocation): boolean {
  const country = ipCountry?.trim().toUpperCase();
  if (!country || !ABROAD_SET.has(country) || AFRICAN_COUNTRIES.has(country)) return false;
  return ipContinent?.trim().toUpperCase() !== "AF";
}

/** African time zones that are not named "Africa/…". */
const AFRICAN_ISLAND_ZONES = new Set([
  "Indian/Antananarivo",
  "Indian/Comoro",
  "Indian/Mahe",
  "Indian/Mauritius",
  "Indian/Mayotte",
  "Indian/Reunion",
  "Atlantic/Cape_Verde",
  "Atlantic/St_Helena"
]);

/** Zones named "Africa/…" that belong to Spain, which is in Europe. */
const EUROPEAN_AFRICA_ZONES = new Set(["Africa/Ceuta"]);

/**
 * A second check on the device itself. A phone still set to African time behind
 * a foreign IP address is almost always using a VPN.
 */
export function isAfricanTimeZone(timeZone: string | null | undefined): boolean {
  const zone = timeZone?.trim();
  if (!zone || EUROPEAN_AFRICA_ZONES.has(zone)) return false;
  return zone.startsWith("Africa/") || AFRICAN_ISLAND_ZONES.has(zone);
}

/** "DE" → "Germany". Falls back to the code. */
export function countryName(code: string | null | undefined): string {
  const upper = code?.toUpperCase();
  if (!upper || !/^[A-Z]{2}$/.test(upper)) return "";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(upper) ?? upper;
  } catch {
    return upper;
  }
}
