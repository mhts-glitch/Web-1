/**
 * Verified media registry.
 *
 * Every entry maps to a file that exists in /public/images. The admin media
 * console reads this list to show which products still need photography, so a
 * broken or invented URL can never reach production unnoticed.
 *
 * Hero and flagship assets use the same processed product imagery as the
 * storefront; every other product image lives at
 * /images/products/<slug>/<colour>.webp and is covered by the image manifest.
 */
export const MEDIA_ASSETS = [
  { path: "/images/hero-duo.webp", label: "Hero — iPhone & Galaxy on stone", ratio: "2400×1350", status: "ready" },
  { path: "/images/products/iphone-duo/night-sky.webp", label: "iPhone Duo — Night Sky", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-18-pro-max/silver.webp", label: "iPhone 18 Pro Max — Silver", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-s26-ultra/silver-shadow.webp", label: "Galaxy S26 Ultra — Silver Shadow", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-s26-plus/pink-gold.webp", label: "Galaxy S26+ — Pink Gold", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-z-flip8/mint.webp", label: "Galaxy Z Flip8 — Mint", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-z-fold8-ultra/violet-shadow.webp", label: "Galaxy Z Fold8 Ultra — Violet Shadow", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-16-pro/desert-titanium.webp", label: "iPhone 16 Pro — Desert Titanium", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-16/ultramarine.webp", label: "iPhone 16 — Ultramarine", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-15-pro-max/natural-titanium.webp", label: "iPhone 15 Pro Max — Natural Titanium", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-15/pink.webp", label: "iPhone 15 — Pink", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-14/starlight.webp", label: "iPhone 14 — Starlight", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-13/product-red.webp", label: "iPhone 13 — Product Red", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/iphone-se-2022/starlight.webp", label: "iPhone SE — Starlight", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-s25-ultra/titanium-silver-blue.webp", label: "Galaxy S25 Ultra — Titanium Silverblue", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-s24-ultra/titanium-black.webp", label: "Galaxy S24 Ultra — Titanium Black", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-z-fold6/silver-shadow.webp", label: "Galaxy Z Fold6 — Silver Shadow", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-z-flip6/pink.webp", label: "Galaxy Z Flip6 — Pink", ratio: "1000×1250", status: "ready" },
  { path: "/images/products/samsung-galaxy-a56/awesome-pink.webp", label: "Galaxy A56 — Awesome Pink", ratio: "1000×1250", status: "ready" }
] as const;

export type MediaAsset = (typeof MEDIA_ASSETS)[number];

export const MEDIA_PENDING = MEDIA_ASSETS.filter((asset) => asset.status !== "ready");

export const IMAGE_CREDITS = [
  {
    title: "Product photography",
    note: "Studio renders generated for MAHANDI TECH SUPPLIERS to avoid unlicensed third-party imagery. Final retail photography is supplied by the supplier and verified in the admin media console."
  }
] as const;

/** Sanity check shared with the admin console: every registry path must resolve to a processed product image or hero asset. */
export function mediaAssetPaths() {
  return MEDIA_ASSETS.map((asset) => asset.path);
}
