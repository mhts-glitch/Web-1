import type { Review } from "../types";

/** Made-up reviews for the automated tests only. Never import this from the site. */
export const SAMPLE_REVIEWS: Review[] = Array.from({ length: 28 }, (_, index) => ({
  id: `sample-${index}`,
  customerName: `Reviewer ${index}`,
  country: ["Kenya", "Uganda", "Kenya", "Germany"][index % 4]!,
  rating: 5 - (index % 3),
  title: `Sample title ${index}`,
  body: `Sample body ${index}`,
  verified: index % 2 === 0,
  createdAt: `2026-${String(12 - (index % 7)).padStart(2, "0")}-${String(20 - Math.floor(index / 7)).padStart(2, "0")}T09:00:00Z`
}));
