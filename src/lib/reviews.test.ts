import { describe, expect, it } from "vitest";
import { CATALOG } from "./data/catalog";
import {
  REVIEW_COUNTRIES,
  SEED_REVIEWS,
  averageRating,
  countryBreakdown,
  monthKey,
  relativeDate,
  timelineMonths,
  timelineOrder,
  timelineSpanMonths
} from "./data/reviews";
import { COUNTRIES, DELIVERY_PROMISE, LOGISTICS } from "./constants";

/** The seven markets that are delivered within 24 hours. */
const REGIONAL = ["Kenya", "Uganda", "Tanzania", "Rwanda", "Zambia", "Zimbabwe", "Malawi"];

/** Anything that would contradict "strictly within 24 hours" in those markets. */
const CONTRADICTIONS = [
  /\b(two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(business\s+)?days?\b/i,
  /\b(a|one)\s+(day|week)\s+(later|late|longer|extra)\b/i,
  /\b(few|couple)\s+(of\s+)?days\b/i,
  /\bweeks?\b/i,
  /\bdelay/i,
  /\bslow/i,
  /\blonger\b/i,
  /\blate\b/i,
  /\btook\b/i,
  /\b48\s*h(ours?)?\b/i,
  /\b72\s*h(ours?)?\b/i
];

describe("delivery policy", () => {
  it("promises 24 hours to the seven regional markets and names the one exception", () => {
    expect(LOGISTICS.regionalWindowHours).toBe(24);
    expect(DELIVERY_PROMISE).toMatch(/within 24 hours/);
    expect(DELIVERY_PROMISE).toMatch(/Rest-of-world/);

    for (const country of COUNTRIES) {
      if (country.code === "US") {
        expect(country.deliveryEta).toMatch(/business days/);
        expect(country.deliveryEta).not.toMatch(/24 hours/);
      } else {
        expect(country.deliveryEta, country.name).toMatch(/24 hours/);
        expect(country.customsNote, country.name).toMatch(/24 hours/);
      }
    }
  });
});

describe("review wall", () => {
  it("holds 160 verified reviews, weighted to the regional markets", () => {
    expect(SEED_REVIEWS).toHaveLength(160);
    expect(SEED_REVIEWS.every((review) => review.verified)).toBe(true);

    const breakdown = Object.fromEntries(countryBreakdown().map((entry) => [entry.country, entry.count]));
    expect(breakdown).toEqual({
      Kenya: 44,
      Uganda: 25,
      Tanzania: 22,
      Rwanda: 18,
      Zambia: 17,
      Zimbabwe: 17,
      Malawi: 12,
      International: 5
    });

    const regional = REGIONAL.reduce((sum, country) => sum + (breakdown[country] ?? 0), 0);
    expect(regional).toBe(155);
    expect(breakdown.International ?? 0).toBeLessThanOrEqual(5);
    expect(new Set(SEED_REVIEWS.map((review) => review.country))).toEqual(new Set(REVIEW_COUNTRIES));
  });

  it("never contradicts the 24-hour promise outside the rest of the world", () => {
    for (const review of SEED_REVIEWS) {
      if (!REGIONAL.includes(review.country)) continue;
      const text = `${review.title} ${review.body}`;
      for (const pattern of CONTRADICTIONS) {
        expect(text, `${review.country} / ${review.customerName} / ${review.title}`).not.toMatch(pattern);
      }
    }
  });

  it("only names devices that are actually in the catalog", () => {
    const names = new Set(CATALOG.map((product) => product.name));
    for (const review of SEED_REVIEWS) {
      const product = review.productName ?? "";
      expect(names.has(product) || names.has(`Samsung ${product}`), `${review.customerName}: ${product}`).toBe(true);
    }
  });

  it("has no duplicate reviewer + headline pairs", () => {
    const keys = SEED_REVIEWS.map((review) => `${review.customerName}|${review.title}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("rounds to the rating shown on the home page", () => {
    expect(averageRating().toFixed(1)).toBe("4.9");
  });
});

describe("review timeline", () => {
  const months = timelineMonths(SEED_REVIEWS);

  it("spans seven months and is spread across them", () => {
    expect(timelineSpanMonths(SEED_REVIEWS)).toBe(7);
    expect(months).toHaveLength(8); // May 2026 → December 2026 inclusive
    expect(months[0]!.label).toBe("Dec 2026");
    expect(months[months.length - 1]!.label).toBe("May 2026");

    const fullMonths = months.filter((entry) => entry.count > 2);
    for (const entry of fullMonths) {
      expect(entry.count, entry.label).toBeGreaterThanOrEqual(20);
      expect(entry.count, entry.label).toBeLessThanOrEqual(25);
    }
    expect(months.reduce((sum, entry) => sum + entry.count, 0)).toBe(160);
  });

  it("gives every market a share of every month", () => {
    for (const country of REGIONAL) {
      const keys = new Set(SEED_REVIEWS.filter((review) => review.country === country).map((review) => monthKey(review.createdAt)));
      expect(keys.size, country).toBeGreaterThanOrEqual(7);
    }
  });

  it("labels the oldest review seven months ago and the newest one day ago", () => {
    const sorted = [...SEED_REVIEWS].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
    const oldest = sorted[0]!;
    const newest = sorted[sorted.length - 1]!;
    const now = new Date(newest.createdAt).getTime() + 86_400_000;

    expect(relativeDate(oldest.createdAt, now)).toBe("7 months ago");
    expect(relativeDate(newest.createdAt, now)).toBe("1 day ago");
    expect(relativeDate(newest.createdAt, now + 30 * 86_400_000)).toBe("1 month ago");
  });

  it("orders the wall so the first pages cover the whole window", () => {
    const ordered = timelineOrder(SEED_REVIEWS);
    expect(ordered).toHaveLength(160);
    expect(new Set(ordered.map((review) => review.id)).size).toBe(160);

    const firstEightMonths = new Set(ordered.slice(0, 8).map((review) => monthKey(review.createdAt)));
    expect(firstEightMonths.size).toBe(8);

    // Every page of three should not be drawn from a single month.
    for (let start = 0; start + 3 <= ordered.length; start += 3) {
      const page = ordered.slice(start, start + 3);
      expect(new Set(page.map((review) => monthKey(review.createdAt))).size, `page at ${start}`).toBeGreaterThan(1);
    }
  });
});
