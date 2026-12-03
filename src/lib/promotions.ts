/**
 * Promotions & bulk discounts — one pure module shared by the server (which
 * prices orders authoritatively) and the browser (which only displays).
 *
 * Rules, applied in this order:
 *  1. Each device gets the single best live promotion that covers it
 *     (highest percentage wins; promotions never stack with each other).
 *  2. A bulk discount is applied to the promoted subtotal, chosen by the total
 *     number of devices in the bag (e.g. 3+ devices → 8% off).
 *  3. Trade-in credit is subtracted after discounts.
 *
 * Everything is in USD cents; local currency is derived later, as before.
 */

export type PromotionTheme = "festive" | "gold" | "flash";
export type PromotionScope = "all" | "brand" | "products";

export type Promotion = {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  discountPercent: number;
  scope: PromotionScope;
  brand: "Apple" | "Samsung" | null;
  productSlugs: string[];
  startsAt: string;
  endsAt: string;
  active: boolean;
  theme: PromotionTheme;
  showBanner: boolean;
  priority: number;
};

export type BulkTier = { minQuantity: number; percent: number };

import type { BackgroundConfig } from "./backgrounds";

/** "Spin for an extra %" — a reward wheel for WhatsApp subscribers. */
export type SpinWheelConfig = {
  enabled: boolean;
  /** The percentages on the wheel, e.g. [2, 3, 4, 5]. Smaller values are more likely. */
  segments: number[];
  /** How long a won bonus can be used. */
  validDays: number;
};

export type PromoConfig = {
  promotions: Promotion[];
  bulkTiers: BulkTier[];
  spinWheel?: SpinWheelConfig;
  backgrounds?: BackgroundConfig;
};

export const EMPTY_PROMO_CONFIG: PromoConfig = { promotions: [], bulkTiers: [] };

/** A personal bonus a customer won on the wheel. */
export type PersonalBonus = { percent: number; expiresAt: string };

export const MAX_SPIN_PERCENT = 10;
export const SPIN_COOLDOWN_DAYS = 30;
export const DEFAULT_SPIN_WHEEL: SpinWheelConfig = { enabled: true, segments: [2, 3, 4, 5], validDays: 7 };

export function sanitizeSpinWheel(value: Partial<SpinWheelConfig> | null | undefined): SpinWheelConfig {
  const segments = Array.from(
    new Set((value?.segments ?? DEFAULT_SPIN_WHEEL.segments).map((entry) => clampPercent(Number(entry), MAX_SPIN_PERCENT)).filter((entry) => entry > 0))
  )
    .sort((a, b) => a - b)
    .slice(0, 8);
  return {
    enabled: Boolean(value?.enabled ?? DEFAULT_SPIN_WHEEL.enabled) && segments.length > 0,
    segments: segments.length ? segments : DEFAULT_SPIN_WHEEL.segments,
    validDays: Math.min(30, Math.max(1, Math.round(Number(value?.validDays ?? DEFAULT_SPIN_WHEEL.validDays)) || 7))
  };
}

/**
 * Weighted draw: the smallest prize is the most likely (weights n, n-1, … 1).
 * `random` is injectable for tests; the server uses crypto randomness.
 */
export function drawSpin(segments: number[], random: number): { percent: number; index: number } {
  const weights = segments.map((_, index) => segments.length - index);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = Math.min(0.999999, Math.max(0, random)) * total;
  for (let index = 0; index < segments.length; index += 1) {
    roll -= weights[index]!;
    if (roll < 0) return { percent: segments[index]!, index };
  }
  return { percent: segments[segments.length - 1]!, index: segments.length - 1 };
}

export function isBonusActive(bonus: PersonalBonus | null | undefined, now: Date = new Date()): bonus is PersonalBonus {
  return Boolean(bonus && bonus.percent > 0 && Date.parse(bonus.expiresAt) > now.getTime());
}

/** Hard ceilings so a typo in the console can never give a device away. */
export const MAX_PROMO_PERCENT = 70;
export const MAX_BULK_PERCENT = 25;

type ProductLike = { slug: string; brand: string };

export function isPromotionLive(promotion: Promotion, now: Date = new Date()): boolean {
  if (!promotion.active) return false;
  const start = Date.parse(promotion.startsAt);
  const end = Date.parse(promotion.endsAt);
  if (Number.isFinite(start) && now.getTime() < start) return false;
  if (Number.isFinite(end) && now.getTime() > end) return false;
  return promotion.discountPercent > 0;
}

export function promotionCovers(promotion: Promotion, product: ProductLike): boolean {
  if (promotion.scope === "all") return true;
  if (promotion.scope === "brand") return promotion.brand === product.brand;
  return promotion.productSlugs.includes(product.slug);
}

export function livePromotions(config: PromoConfig, now: Date = new Date()): Promotion[] {
  return config.promotions
    .filter((promotion) => isPromotionLive(promotion, now))
    .sort((a, b) => b.priority - a.priority || b.discountPercent - a.discountPercent);
}

/** The best live promotion for a product, or null. */
export function bestPromotionFor(product: ProductLike, config: PromoConfig, now: Date = new Date()): Promotion | null {
  let best: Promotion | null = null;
  for (const promotion of livePromotions(config, now)) {
    if (!promotionCovers(promotion, product)) continue;
    if (!best || promotion.discountPercent > best.discountPercent) best = promotion;
  }
  return best;
}

export function clampPercent(percent: number, max: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.min(Math.max(Math.round(percent * 100) / 100, 0), max);
}

/** Discounted unit price, rounded to whole cents. */
export function applyPercent(usdCents: number, percent: number, max = MAX_PROMO_PERCENT): number {
  return Math.round(usdCents * (1 - clampPercent(percent, max) / 100));
}

export function promoPriceFor(product: ProductLike, listUsdCents: number, config: PromoConfig, now: Date = new Date()) {
  const promotion = bestPromotionFor(product, config, now);
  const finalUsdCents = promotion ? applyPercent(listUsdCents, promotion.discountPercent) : listUsdCents;
  return { promotion, listUsdCents, finalUsdCents, savingsUsdCents: listUsdCents - finalUsdCents };
}

export function sortedTiers(tiers: BulkTier[]): BulkTier[] {
  return tiers
    .filter((tier) => tier.minQuantity >= 2 && tier.percent > 0)
    .map((tier) => ({ minQuantity: Math.round(tier.minQuantity), percent: clampPercent(tier.percent, MAX_BULK_PERCENT) }))
    .sort((a, b) => a.minQuantity - b.minQuantity);
}

/** The tier a bag of `quantity` devices qualifies for, or null. */
export function bulkTierFor(quantity: number, tiers: BulkTier[]): BulkTier | null {
  let match: BulkTier | null = null;
  for (const tier of sortedTiers(tiers)) if (quantity >= tier.minQuantity) match = tier;
  return match;
}

/** The next tier up, so the bag can say "add 1 more device to save 8%". */
export function nextBulkTier(quantity: number, tiers: BulkTier[]): BulkTier | null {
  return sortedTiers(tiers).find((tier) => tier.minQuantity > quantity) ?? null;
}

export type DiscountedLine = {
  slug: string;
  brand: string;
  listUnitUsdCents: number;
  quantity: number;
};

export function discountCart(lines: DiscountedLine[], config: PromoConfig, now: Date = new Date(), bonus?: PersonalBonus | null) {
  let listSubtotal = 0;
  let promoSubtotal = 0;
  const priced = lines.map((line) => {
    const { promotion, finalUsdCents } = promoPriceFor(line, line.listUnitUsdCents, config, now);
    listSubtotal += line.listUnitUsdCents * line.quantity;
    promoSubtotal += finalUsdCents * line.quantity;
    return { ...line, promotion, unitUsdCents: finalUsdCents };
  });
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const tier = bulkTierFor(quantity, config.bulkTiers);
  const bulkDiscountUsdCents = tier ? promoSubtotal - applyPercent(promoSubtotal, tier.percent, MAX_BULK_PERCENT) : 0;
  const afterBulk = promoSubtotal - bulkDiscountUsdCents;
  const bonusPercent = isBonusActive(bonus, now) && afterBulk > 0 ? clampPercent(bonus.percent, MAX_SPIN_PERCENT) : 0;
  const bonusDiscountUsdCents = bonusPercent ? afterBulk - applyPercent(afterBulk, bonusPercent, MAX_SPIN_PERCENT) : 0;
  return {
    lines: priced,
    quantity,
    listSubtotalUsdCents: listSubtotal,
    promoSavingsUsdCents: listSubtotal - promoSubtotal,
    promoSubtotalUsdCents: promoSubtotal,
    bulkTier: tier,
    bulkDiscountUsdCents,
    bonusPercent,
    bonusDiscountUsdCents,
    discountedSubtotalUsdCents: afterBulk - bonusDiscountUsdCents,
    nextTier: nextBulkTier(quantity, config.bulkTiers)
  };
}

/** Seed used by local mode and by migration 0008: a December sale and bulk tiers. */
export const DEFAULT_BULK_TIERS: BulkTier[] = [
  { minQuantity: 2, percent: 5 },
  { minQuantity: 3, percent: 8 },
  { minQuantity: 5, percent: 12 }
];

export function defaultDecemberPromotion(year = new Date().getUTCFullYear()): Promotion {
  return {
    id: "december-festive",
    title: "December Festive Sale",
    subtitle: "Up to 30% off flagship iPhone & Galaxy devices — this month only.",
    badge: "Festive -30%",
    discountPercent: 30,
    scope: "all",
    brand: null,
    productSlugs: [],
    startsAt: `${year}-12-01T00:00:00+03:00`,
    endsAt: `${year}-12-31T23:59:59+03:00`,
    active: true,
    theme: "festive",
    showBanner: true,
    priority: 10
  };
}
