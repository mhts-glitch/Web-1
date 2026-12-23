import type { Review } from "../types";

/**
 * Helpers for the public review wall. The reviews themselves come only from
 * customers, through the form on /reviews (`listPublishedReviews`).
 */

const FLAGS: Record<string, string> = {
  Kenya: "🇰🇪",
  Uganda: "🇺🇬",
  Tanzania: "🇹🇿",
  Rwanda: "🇷🇼",
  Zambia: "🇿🇲",
  Zimbabwe: "🇿🇼",
  Malawi: "🇲🇼"
};

export function reviewFlag(country: string) {
  return FLAGS[country] ?? "🌍";
}

/** Reviews per country, most first. */
export function countryBreakdown(reviews: Review[]) {
  const counts = new Map<string, number>();
  for (const review of reviews) counts.set(review.country, (counts.get(review.country) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([country, count]) => ({ country, count, flag: reviewFlag(country) }));
}

/** Mean rating, or null when there are no reviews to average. */
export function averageRating(reviews: Review[]) {
  if (reviews.length === 0) return null;
  return reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
}

export function reviewCount(count: number) {
  return `${count} review${count === 1 ? "" : "s"}`;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthName(month: number) {
  return MONTH_NAMES[month - 1] ?? "Jan";
}

/** "2026-05" — the month bucket a review belongs to. */
export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

/** "May 2026" — stable across server and client. */
export function monthLabel(iso: string) {
  const [year, month] = monthKey(iso).split("-").map(Number);
  return `${monthName(month || 1)} ${year}`;
}

/** Short month name only, for the timeline axis. */
export function monthShort(iso: string) {
  return monthName(Number(monthKey(iso).split("-")[1]) || 1);
}

export type TimelineMonth = { key: string; label: string; short: string; count: number };

/**
 * Month-by-month distribution of a review set, newest first. This is what the
 * timeline strip on /reviews renders and filters by.
 */
export function timelineMonths<T extends { createdAt: string }>(reviews: T[]): TimelineMonth[] {
  const counts = new Map<string, number>();
  for (const review of reviews) {
    const key = monthKey(review.createdAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, count]) => {
      const [year, month] = key.split("-").map(Number);
      return { key, label: `${monthName(month || 1)} ${year}`, short: monthName(month || 1), count };
    });
}

/** How many months the wall covers, from the oldest review to the newest. */
export function timelineSpanMonths<T extends { createdAt: string }>(reviews: T[]) {
  if (reviews.length === 0) return 0;
  let oldest = Infinity;
  let newest = -Infinity;
  for (const review of reviews) {
    const time = new Date(review.createdAt).getTime();
    if (time < oldest) oldest = time;
    if (time > newest) newest = time;
  }
  return Math.max(1, Math.round((newest - oldest) / (30.44 * 86_400_000)));
}

/**
 * Timeline order: one review from each month, newest month first, then the
 * second of each month, and so on. The first pages therefore span the whole
 * window instead of showing only the latest few weeks.
 */
export function timelineOrder<T extends { createdAt: string }>(reviews: T[]): T[] {
  const buckets = new Map<string, T[]>();
  for (const review of reviews) {
    const key = monthKey(review.createdAt);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(review);
    else buckets.set(key, [review]);
  }
  const keys = [...buckets.keys()].sort().reverse();
  for (const key of keys) buckets.get(key)!.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const ordered: T[] = [];
  for (let row = 0; ordered.length < reviews.length; row += 1) {
    for (const key of keys) {
      const item = buckets.get(key)![row];
      if (item) ordered.push(item);
    }
  }
  return ordered;
}

/** Deterministic "x months ago" style label, so SSR and client agree. */
export function relativeDate(iso: string, now = Date.now()) {
  const then = new Date(iso).getTime();
  const days = Math.round((now - then) / 86_400_000);
  if (days <= 0) return "today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.round(months / 12);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}
