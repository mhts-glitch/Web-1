import { describe, expect, it } from "vitest";
import {
  MAX_SPIN_PERCENT,
  drawSpin,
  sanitizeSpinWheel,
  applyPercent,
  bestPromotionFor,
  bulkTierFor,
  defaultDecemberPromotion,
  discountCart,
  nextBulkTier,
  type PromoConfig,
  type Promotion
} from "./promotions";

const dec = defaultDecemberPromotion(2026);
const mid = new Date("2026-12-15T12:00:00Z");

const samsungOnly: Promotion = {
  ...dec,
  id: "galaxy",
  title: "Galaxy week",
  discountPercent: 40,
  scope: "brand",
  brand: "Samsung",
  priority: 1
};

const config: PromoConfig = {
  promotions: [dec, samsungOnly],
  bulkTiers: [
    { minQuantity: 2, percent: 5 },
    { minQuantity: 3, percent: 8 },
    { minQuantity: 5, percent: 12 }
  ]
};

describe("promotions", () => {
  it("only applies inside the date window", () => {
    expect(bestPromotionFor({ slug: "x", brand: "Apple" }, config, mid)?.id).toBe("december-festive");
    expect(bestPromotionFor({ slug: "x", brand: "Apple" }, config, new Date("2027-01-02T00:00:00Z"))).toBeNull();
    expect(bestPromotionFor({ slug: "x", brand: "Apple" }, config, new Date("2026-11-30T12:00:00Z"))).toBeNull();
  });

  it("picks the deepest covering promotion and never stacks", () => {
    expect(bestPromotionFor({ slug: "s", brand: "Samsung" }, config, mid)?.discountPercent).toBe(40);
    expect(bestPromotionFor({ slug: "a", brand: "Apple" }, config, mid)?.discountPercent).toBe(30);
  });

  it("ignores inactive promotions", () => {
    const off = { ...config, promotions: [{ ...dec, active: false }] };
    expect(bestPromotionFor({ slug: "a", brand: "Apple" }, off, mid)).toBeNull();
  });

  it("caps runaway percentages", () => {
    expect(applyPercent(100_000, 95)).toBe(30_000);
  });

  it("chooses bulk tiers by quantity", () => {
    expect(bulkTierFor(1, config.bulkTiers)).toBeNull();
    expect(bulkTierFor(2, config.bulkTiers)?.percent).toBe(5);
    expect(bulkTierFor(4, config.bulkTiers)?.percent).toBe(8);
    expect(bulkTierFor(9, config.bulkTiers)?.percent).toBe(12);
    expect(nextBulkTier(3, config.bulkTiers)?.minQuantity).toBe(5);
  });

  it("applies promotion then bulk discount", () => {
    const result = discountCart(
      [
        { slug: "a", brand: "Apple", listUnitUsdCents: 100_000, quantity: 2 },
        { slug: "s", brand: "Samsung", listUnitUsdCents: 50_000, quantity: 1 }
      ],
      config,
      mid
    );
    // Apple 30% → 70,000 × 2; Samsung 40% → 30,000
    expect(result.promoSubtotalUsdCents).toBe(170_000);
    expect(result.promoSavingsUsdCents).toBe(80_000);
    expect(result.bulkTier?.percent).toBe(8);
    expect(result.bulkDiscountUsdCents).toBe(13_600);
    expect(result.discountedSubtotalUsdCents).toBe(156_400);
  });

  it("applies a live spin bonus after the bulk tier, and ignores an expired one", () => {
    const lines = [{ slug: "a", brand: "Apple", listUnitUsdCents: 100_000, quantity: 3 }];
    const live = discountCart(lines, config, mid, { percent: 5, expiresAt: new Date(mid.getTime() + 86_400_000).toISOString() });
    // 3 × 70,000 = 210,000 → bulk 8% = 193,200 → spin 5% = 183,540
    expect(live.bonusPercent).toBe(5);
    expect(live.bonusDiscountUsdCents).toBe(9_660);
    expect(live.discountedSubtotalUsdCents).toBe(183_540);
    const expired = discountCart(lines, config, mid, { percent: 5, expiresAt: new Date(mid.getTime() - 1).toISOString() });
    expect(expired.bonusDiscountUsdCents).toBe(0);
    const greedy = discountCart(lines, config, mid, { percent: 90, expiresAt: new Date(mid.getTime() + 1000).toISOString() });
    expect(greedy.bonusPercent).toBe(MAX_SPIN_PERCENT);
  });

  it("draws spin prizes with smaller prizes more likely", () => {
    expect(drawSpin([2, 3, 4, 5], 0)).toEqual({ percent: 2, index: 0 });
    expect(drawSpin([2, 3, 4, 5], 0.999).percent).toBe(5);
    const counts = new Map<number, number>();
    for (let i = 0; i < 1000; i += 1) {
      const { percent } = drawSpin([2, 3, 4, 5], i / 1000);
      counts.set(percent, (counts.get(percent) ?? 0) + 1);
    }
    expect(counts.get(2)).toBe(400);
    expect(counts.get(5)).toBe(100);
  });

  it("sanitises wheel settings", () => {
    expect(sanitizeSpinWheel({ enabled: true, segments: [50, 3, 3, -1], validDays: 99 })).toEqual({ enabled: true, segments: [3, MAX_SPIN_PERCENT], validDays: 30 });
  });
});
