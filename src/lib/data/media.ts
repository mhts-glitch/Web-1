/**
 * Verified media registry.
 *
 * Every entry maps to a file that exists in /public/images. The admin media
 * console reads this list to show which products still need photography, so a
 * broken or invented URL can never reach production unnoticed.
 */
export const MEDIA_ASSETS = [
  { path: "/images/hero-duo.webp", label: "Hero — iPhone & Galaxy on stone", ratio: "1584×672", status: "ready" },
  { path: "/images/iphone-16-pro-max.webp", label: "iPhone 16 Pro Max", ratio: "1408×768", status: "ready" },
  { path: "/images/iphone-16-pro.webp", label: "iPhone 16 Pro", ratio: "928×1152", status: "ready" },
  { path: "/images/iphone-16.webp", label: "iPhone 16", ratio: "928×1152", status: "ready" },
  { path: "/images/iphone-15-pro-max.webp", label: "iPhone 15 Pro Max", ratio: "928×1152", status: "ready" },
  { path: "/images/iphone-15.webp", label: "iPhone 15", ratio: "928×1152", status: "ready" },
  { path: "/images/iphone-14.webp", label: "iPhone 14", ratio: "928×1152", status: "ready" },
  { path: "/images/iphone-13.webp", label: "iPhone 13", ratio: "928×1152", status: "ready" },
  { path: "/images/iphone-11.webp", label: "iPhone 11", ratio: "928×1152", status: "ready" },
  { path: "/images/iphone-se.webp", label: "iPhone SE", ratio: "928×1152", status: "ready" },
  { path: "/images/samsung-s25-ultra.webp", label: "Galaxy S25 Ultra", ratio: "928×1152 · illustrative", status: "queued" },
  { path: "/images/samsung-s24-ultra.webp", label: "Galaxy S24 Ultra", ratio: "928×1152 · illustrative", status: "queued" },
  { path: "/images/samsung-z-fold-6.webp", label: "Galaxy Z Fold6", ratio: "928×1152 · illustrative", status: "queued" },
  { path: "/images/samsung-z-flip-6.webp", label: "Galaxy Z Flip6", ratio: "928×1152 · illustrative", status: "queued" },
  { path: "/images/samsung-a55.webp", label: "Galaxy A55 5G", ratio: "928×1152 · illustrative", status: "queued" },
  { path: "/images/samsung-a35.webp", label: "Galaxy A35 5G", ratio: "928×1152 · illustrative", status: "queued" },
  { path: "/images/samsung-a15.webp", label: "Galaxy A15", ratio: "928×1152 · illustrative", status: "queued" }
] as const;

export type MediaAsset = (typeof MEDIA_ASSETS)[number];

export const MEDIA_PENDING = MEDIA_ASSETS.filter((asset) => asset.status !== "ready");

export const IMAGE_CREDITS = [
  {
    title: "Product photography",
    note: "Studio renders generated for MAHANDI TECH SUPPLIERS to avoid unlicensed third-party imagery. Final retail photography is supplied by the supplier and verified in the admin media console."
  }
] as const;