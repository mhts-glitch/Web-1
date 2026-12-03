"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  EMPTY_PROMO_CONFIG,
  bestPromotionFor,
  discountCart,
  livePromotions,
  promoPriceFor,
  sortedTiers,
  isBonusActive,
  type DiscountedLine,
  type PersonalBonus,
  type PromoConfig,
  type Promotion
} from "@/lib/promotions";

type PromoContextValue = {
  config: PromoConfig;
  live: Promotion[];
  /** The headline promotion: the live one with a banner and the highest priority. */
  headline: Promotion | null;
  priceFor: (product: { slug: string; brand: string }, listUsdCents: number) => ReturnType<typeof promoPriceFor>;
  promotionFor: (product: { slug: string; brand: string }) => Promotion | null;
  cart: (lines: DiscountedLine[]) => ReturnType<typeof discountCart>;
  tiers: PromoConfig["bulkTiers"];
  /** The signed-in customer's lucky-spin bonus, if one is usable now. */
  bonus: PersonalBonus | null;
  setBonus: (bonus: PersonalBonus | null) => void;
};

const PromoContext = createContext<PromoContextValue | null>(null);

/**
 * Display-only pricing. The server re-prices every order from the database, so
 * nothing here can change what a customer is actually charged.
 */
export function PromoProvider({
  config,
  bonus: initialBonus = null,
  children
}: {
  config: PromoConfig;
  bonus?: PersonalBonus | null;
  children: ReactNode;
}) {
  const [bonus, setBonus] = useState<PersonalBonus | null>(initialBonus);
  // A fresh server render (e.g. after an order used the bonus) wins.
  useEffect(() => setBonus(initialBonus), [initialBonus?.percent, initialBonus?.expiresAt]); // eslint-disable-line react-hooks/exhaustive-deps
  // Re-evaluate once a minute so a countdown that reaches zero drops the discount.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const value = useMemo<PromoContextValue>(() => {
    const live = livePromotions(config, now);
    const activeBonus = isBonusActive(bonus, now) ? bonus : null;
    return {
      config,
      live,
      headline: live.find((promotion) => promotion.showBanner) ?? null,
      priceFor: (product, listUsdCents) => promoPriceFor(product, listUsdCents, config, now),
      promotionFor: (product) => bestPromotionFor(product, config, now),
      cart: (lines) => discountCart(lines, config, now, activeBonus),
      tiers: sortedTiers(config.bulkTiers),
      bonus: activeBonus,
      setBonus
    };
  }, [config, now, bonus]);

  return <PromoContext.Provider value={value}>{children}</PromoContext.Provider>;
}

export function usePromotions(): PromoContextValue {
  const context = useContext(PromoContext);
  if (context) return context;
  // Outside the provider (tests, isolated renders): behave as "no promotions".
  return {
    config: EMPTY_PROMO_CONFIG,
    live: [],
    headline: null,
    priceFor: (product, listUsdCents) => promoPriceFor(product, listUsdCents, EMPTY_PROMO_CONFIG),
    promotionFor: () => null,
    cart: (lines) => discountCart(lines, EMPTY_PROMO_CONFIG),
    tiers: [],
    bonus: null,
    setBonus: () => undefined
  };
}
