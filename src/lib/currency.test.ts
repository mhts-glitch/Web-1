import { describe, expect, it } from "vitest";
import {
  calculateInstallment,
  convertUsdCents,
  estimateTradeIn,
  formatMoney,
  formatUsdCents,
  usdEquivalent
} from "./currency";
import { FALLBACK_RATES } from "./constants";

describe("convertUsdCents", () => {
  it("converts USD cents to KES at the given rate", () => {
    expect(convertUsdCents(100_000, "KES", FALLBACK_RATES)).toBe(129_500);
  });

  it("rounds to the currency's decimal places", () => {
    const value = convertUsdCents(99_999, "ZMW", FALLBACK_RATES);
    expect(Number.isInteger(value * 100)).toBe(true);
  });

  it("returns local units for USD (cents are divided by 100)", () => {
    expect(convertUsdCents(129_900, "USD", FALLBACK_RATES)).toBe(1299);
  });

  it("applies a basis-point margin", () => {
    const withMargin = convertUsdCents(100_000, "KES", FALLBACK_RATES, 200);
    expect(withMargin).toBeCloseTo(129_500 * 1.02, 2);
  });

  it("clamps an absurd margin to 30%", () => {
    const withMargin = convertUsdCents(100_000, "KES", FALLBACK_RATES, 999_999);
    expect(withMargin).toBeCloseTo(129_500 * 1.3, 2);
  });

  it("falls back to USD when the requested currency is missing", () => {
    expect(convertUsdCents(50_000, "KES", { USD: 1 } as typeof FALLBACK_RATES)).toBe(500);
  });
});

describe("formatMoney", () => {
  it("formats KES without decimals", () => {
    expect(formatMoney(129_500, "KES")).toBe("KSh 129,500");
  });

  it("formats USD with two decimals and optional code", () => {
    expect(formatMoney(1299.5, "USD", { showCode: true })).toBe("$ 1,299.50 USD");
  });

  it("supports compact notation", () => {
    expect(formatMoney(1_250_000, "KES", { compact: true })).toContain("M");
  });
});

describe("formatUsdCents", () => {
  it("converts and formats in one step", () => {
    expect(formatUsdCents(100_000, "KES", FALLBACK_RATES)).toBe("KSh 129,500");
  });
});

describe("usdEquivalent", () => {
  it("inverts the conversion", () => {
    expect(usdEquivalent(129_500, "KES", FALLBACK_RATES)).toBeCloseTo(1000, 5);
  });

  it("does not divide by zero", () => {
    expect(usdEquivalent(1000, "KES", { ...FALLBACK_RATES, KES: 0 })).toBe(1000);
  });
});

describe("calculateInstallment", () => {
  it("splits price into deposit and financed balance", () => {
    const plan = calculateInstallment({ priceUsdCents: 100_000, depositPercent: 40, months: 10 });
    expect(plan.deposit).toBe(400);
    expect(plan.principal).toBe(600);
    expect(plan.monthly).toBeCloseTo(60, 5);
  });

  it("includes the annual admin rate", () => {
    const plan = calculateInstallment({
      priceUsdCents: 100_000,
      depositPercent: 50,
      months: 12,
      annualAdminRateBps: 800
    });
    expect(plan.financed).toBeCloseTo(540, 5);
    expect(plan.total).toBeCloseTo(1040, 5);
  });

  it("clamps deposits outside the allowed band", () => {
    const low = calculateInstallment({ priceUsdCents: 100_000, depositPercent: 0, months: 6 });
    const high = calculateInstallment({ priceUsdCents: 100_000, depositPercent: 100, months: 6 });
    expect(low.deposit).toBe(100);
    expect(high.deposit).toBe(900);
  });

  it("never returns fewer than one month", () => {
    const plan = calculateInstallment({ priceUsdCents: 100_000, depositPercent: 50, months: 0 });
    expect(plan.monthly).toBeCloseTo(plan.financed, 5);
  });
});

describe("estimateTradeIn", () => {
  it("produces an ordered range for a mint device", () => {
    const estimate = estimateTradeIn({
      baseValueUsdCents: 100_000,
      batteryHealth: 95,
      screenCondition: "excellent",
      bodyCondition: "excellent"
    });
    expect(estimate.minUsdCents).toBeLessThanOrEqual(estimate.maxUsdCents);
    expect(estimate.maxUsdCents).toBeGreaterThan(90_000);
  });

  it("reduces value for poor condition and battery", () => {
    const good = estimateTradeIn({
      baseValueUsdCents: 100_000,
      batteryHealth: 95,
      screenCondition: "excellent",
      bodyCondition: "excellent"
    });
    const poor = estimateTradeIn({
      baseValueUsdCents: 100_000,
      batteryHealth: 70,
      screenCondition: "poor",
      bodyCondition: "poor"
    });
    expect(poor.maxUsdCents).toBeLessThan(good.minUsdCents);
  });

  it("never returns a negative value", () => {
    const estimate = estimateTradeIn({
      baseValueUsdCents: 0,
      batteryHealth: 50,
      screenCondition: "poor",
      bodyCondition: "poor"
    });
    expect(estimate.minUsdCents).toBeGreaterThanOrEqual(0);
  });
});