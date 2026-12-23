import { describe, expect, it } from "vitest";
import { averageRating, countryBreakdown, monthKey, relativeDate, reviewCount, timelineMonths, timelineOrder, timelineSpanMonths } from "./data/reviews";
import { SAMPLE_REVIEWS } from "./data/reviews.fixture";
import { COUNTRIES, DELIVERY_PROMISE, LOGISTICS } from "./constants";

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

describe("review summary", () => {
  it("counts each country, busiest first", () => {
    expect(countryBreakdown(SAMPLE_REVIEWS).map((entry) => [entry.country, entry.count])).toEqual([
      ["Kenya", 14],
      ["Germany", 7],
      ["Uganda", 7]
    ]);
  });

  it("averages every rating and never invents one", () => {
    expect(averageRating(SAMPLE_REVIEWS.slice(0, 2).map((review, index) => ({ ...review, rating: index ? 2 : 5 })))).toBe(3.5);
    expect(averageRating([])).toBeNull();
    expect(countryBreakdown([])).toEqual([]);
    expect(reviewCount(1)).toBe("1 review");
  });
});

describe("review timeline", () => {
  it("groups by month, newest first", () => {
    const months = timelineMonths(SAMPLE_REVIEWS);
    expect(months).toHaveLength(7);
    expect(months[0]).toMatchObject({ label: "Dec 2026", count: 4 });
    expect(months[6]).toMatchObject({ label: "Jun 2026", count: 4 });
    expect(timelineSpanMonths(SAMPLE_REVIEWS)).toBe(6);
    expect(timelineSpanMonths([])).toBe(0);
  });

  it("labels ages in plain words", () => {
    const now = Date.parse("2026-12-22T09:00:00Z");
    expect(relativeDate("2026-12-21T09:00:00Z", now)).toBe("1 day ago");
    expect(relativeDate("2026-05-25T09:00:00Z", now)).toBe("7 months ago");
  });

  it("opens with one review from every month and keeps them all", () => {
    const ordered = timelineOrder(SAMPLE_REVIEWS);
    expect(new Set(ordered.map((review) => review.id)).size).toBe(SAMPLE_REVIEWS.length);
    expect(new Set(ordered.slice(0, 7).map((review) => monthKey(review.createdAt))).size).toBe(7);
  });
});
