"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { COUNTRIES, getCountry } from "@/lib/constants";
import { convertUsdCents, formatMoney, formatUsdCents, getRateDisclaimer } from "@/lib/currency";
import type { Country, CurrencyCode, ExchangeRates } from "@/lib/types";

type RegionContextValue = {
  country: Country;
  city: string;
  currency: CurrencyCode;
  rates: ExchangeRates;
  markupBps: number;
  rateSource: "fallback" | "live" | "admin";
  isFallback: boolean;
  setCountry: (code: string, city?: string) => void;
  setCity: (city: string) => void;
  price: (usdCents: number) => string;
  priceCompact: (usdCents: number) => string;
  convert: (usdCents: number) => number;
  formatLocal: (amount: number) => string;
  disclaimer: string;
};

const RegionContext = createContext<RegionContextValue | null>(null);

export function RegionProvider({
  children,
  initialCountry,
  initialCity,
  rates,
  markupBps,
  rateSource
}: {
  children: ReactNode;
  initialCountry: string;
  initialCity: string;
  rates: ExchangeRates;
  markupBps: number;
  rateSource: "fallback" | "live" | "admin";
}) {
  const [countryCode, setCountryCode] = useState(initialCountry);
  const [city, setCityState] = useState(initialCity);
  const country = useMemo(() => getCountry(countryCode), [countryCode]);

  const setCountry = useCallback((code: string, nextCity?: string) => {
    const next = getCountry(code);
    setCountryCode(next.code);
    setCityState(nextCity ?? next.cities[0] ?? "");
    document.cookie = `mts-region=${next.code}; path=/; max-age=31536000; samesite=lax`;
    document.cookie = `mts-city=${encodeURIComponent(nextCity ?? next.cities[0] ?? "")}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const setCity = useCallback((value: string) => {
    setCityState(value);
    document.cookie = `mts-city=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const currency = country.currency;
  const convert = useCallback(
    (usdCents: number) => convertUsdCents(usdCents, currency, rates, markupBps),
    [currency, rates, markupBps]
  );

  const value = useMemo<RegionContextValue>(
    () => ({
      country,
      city,
      currency,
      rates,
      markupBps,
      rateSource,
      isFallback: country.code !== "KE" && rateSource === "fallback",
      setCountry,
      setCity,
      price: (usdCents: number) => formatMoney(convert(usdCents), currency),
      priceCompact: (usdCents: number) => formatUsdCents(usdCents, currency, rates, markupBps, { compact: true }),
      convert,
      formatLocal: (amount: number) => formatMoney(amount, currency),
      disclaimer: getRateDisclaimer(rateSource)
    }),
    [country, city, currency, rates, markupBps, rateSource, setCountry, setCity, convert]
  );

  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
}

export function useRegion() {
  const context = useContext(RegionContext);
  if (!context) throw new Error("useRegion must be used inside RegionProvider");
  return context;
}

export const REGION_OPTIONS = COUNTRIES.map((country) => ({
  code: country.code,
  name: country.name,
  flag: country.flag,
  currency: country.currency
}));