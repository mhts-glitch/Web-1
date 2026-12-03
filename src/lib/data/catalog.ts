import type { Brand, CatalogProduct, Condition, ProductColor, ProductVariant } from "../types";
import { APPLE_SEEDS } from "./apple";
import { SAMSUNG_SEEDS } from "./samsung";
import type { ProductSeed } from "./seed-types";

/** The date this catalogue was verified against Apple and Samsung's US stores. */
export const CATALOG_AS_OF = "2026-12-03";

export function colorSlug(color: string) {
  return color
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Studio image for one finish. Every file is verified on disk by the catalogue test. */
export function productImagePath(slug: string, color: string) {
  return `/images/products/${slug}/${colorSlug(color)}.webp`;
}

function modelCode(seed: ProductSeed) {
  return seed.slug
    .replace(/^(iphone|samsung-galaxy)-/, "")
    .replace(/[^a-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 8);
}

function colorCode(color: string) {
  const words = color
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const [first = ""] = words;
  const code = words.length === 1 ? first.slice(0, 3) : words.map((word) => word[0]).join("");
  return code.toUpperCase();
}

function hash(input: string) {
  let value = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    value ^= input.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

/**
 * Certified pre-owned pricing as a share of the original US list price. The
 * older a model is, the larger the saving, which keeps our pre-owned prices in
 * line with what the device actually trades for.
 */
function preOwnedFactor(releaseDate: string) {
  const years = (Date.parse(CATALOG_AS_OF) - Date.parse(releaseDate)) / YEAR_MS;
  if (years < 2) return 0.78;
  if (years < 3) return 0.68;
  if (years < 4) return 0.56;
  if (years < 5) return 0.48;
  if (years < 6) return 0.44;
  return 0.4;
}

function availableConditions(seed: ProductSeed): Condition[] {
  const releaseYear = Number(seed.releaseDate.slice(0, 4));
  const brandNew = seed.brandNew ?? releaseYear >= 2025;
  const preOwned = seed.preOwned ?? releaseYear <= 2025;
  const conditions: Condition[] = [];
  if (brandNew) conditions.push("brand-new");
  if (preOwned) conditions.push("certified-pre-owned");
  return conditions;
}

function createVariants(seed: ProductSeed): ProductVariant[] {
  const variants: ProductVariant[] = [];
  const code = modelCode(seed);
  const factor = preOwnedFactor(seed.releaseDate);

  for (const condition of availableConditions(seed)) {
    for (const storage of seed.storage) {
      const listPrice = seed.storagePrices[storage];
      if (!listPrice) {
        throw new Error(`Missing US list price for ${seed.slug} ${storage}`);
      }
      for (const [colorIndex, color] of seed.colors.entries()) {
        const priceUsdCents =
          condition === "brand-new" ? listPrice : Math.round((listPrice * factor) / 100) * 100;
        const seedKey = `${seed.slug}|${condition}|${storage}|${color.name}`;
        const stock = condition === "brand-new" ? 4 + (hash(seedKey) % 9) : 1 + (hash(seedKey) % 4);
        variants.push({
          id: `${seed.slug}-${condition === "brand-new" ? "new" : "cpo"}-${storage.toLowerCase()}-${colorSlug(color.name)}`,
          productId: seed.slug,
          sku: `MTS-${seed.brand === "Apple" ? "APL" : "SAM"}-${code}-${storage
            .replace("GB", "")
            .replace("TB", "T")}-${colorIndex + 1}${colorCode(color.name)}-${
            condition === "brand-new" ? "N" : "C"
          }`,
          storage,
          color: color.name,
          colorHex: color.hex,
          condition,
          priceUsdCents,
          stock
        });
      }
    }
  }
  return variants;
}

const seeds: ProductSeed[] = [...APPLE_SEEDS, ...SAMSUNG_SEEDS].sort(
  (left, right) => Date.parse(right.releaseDate) - Date.parse(left.releaseDate)
);

export const CATALOG: CatalogProduct[] = seeds.map((seed) => {
  const colors: ProductColor[] = seed.colors.map((color) => ({
    name: color.name,
    hex: color.hex,
    image: productImagePath(seed.slug, color.name)
  }));
  const colorImages = Object.fromEntries(colors.map((color) => [color.name, color.image]));
  const [lead] = colors;
  if (!lead) throw new Error(`Product ${seed.slug} has no finishes`);
  return {
    id: seed.slug,
    slug: seed.slug,
    brand: seed.brand,
    name: seed.name,
    family: seed.family,
    shortDescription: seed.shortDescription,
    description: seed.description,
    image: lead.image,
    gallery: colors.map((color) => color.image),
    colors,
    colorImages,
    specs: seed.specs,
    highlights: seed.highlights,
    featured: seed.featured ?? false,
    newArrival: seed.newArrival ?? false,
    releaseDate: seed.releaseDate,
    createdAt: `${seed.releaseDate}T00:00:00.000Z`,
    variants: createVariants(seed)
  };
});

export function getProductBySlug(slug: string) {
  return CATALOG.find((product) => product.slug === slug);
}

export function getVariantById(id: string) {
  for (const product of CATALOG) {
    const variant = product.variants.find((item) => item.id === id);
    if (variant) return { product, variant };
  }
  return undefined;
}

/** Studio image for a finish; falls back to the lead image only for unknown names. */
export function getColorImage(product: Pick<CatalogProduct, "image" | "colorImages">, color: string) {
  return product.colorImages[color] ?? product.image;
}

export function getFeaturedProducts(limit = 8) {
  return CATALOG.filter((product) => product.featured).slice(0, limit);
}

export function getRelatedProducts(product: CatalogProduct, limit = 4) {
  const sameFamily = CATALOG.filter(
    (item) => item.id !== product.id && item.brand === product.brand && item.family === product.family
  );
  const sameBrand = CATALOG.filter(
    (item) => item.id !== product.id && item.brand === product.brand && item.family !== product.family
  );
  return [...sameFamily, ...sameBrand].slice(0, limit);
}

export function getStartingPrice(product: CatalogProduct) {
  return Math.min(...product.variants.map((variant) => variant.priceUsdCents));
}

/** Cheapest brand-new price, used when a "from" price must not quote pre-owned stock. */
export function getNewStartingPrice(product: CatalogProduct) {
  const prices = product.variants
    .filter((variant) => variant.condition === "brand-new")
    .map((variant) => variant.priceUsdCents);
  return prices.length ? Math.min(...prices) : undefined;
}

export function getTradeInBaseValue(slug: string) {
  const product = getProductBySlug(slug);
  if (!product) return 20000;
  const newest = Math.max(...product.variants.map((variant) => variant.priceUsdCents));
  return Math.round((newest * 0.56) / 100) * 100;
}

const TRADE_IN_SLUGS = [
  "iphone-18-pro-max",
  "iphone-18-pro",
  "iphone-duo",
  "iphone-17-pro-max",
  "iphone-17-pro",
  "iphone-17",
  "iphone-air",
  "iphone-17e",
  "iphone-16-pro-max",
  "iphone-16-pro",
  "iphone-16",
  "iphone-16e",
  "iphone-15-pro-max",
  "iphone-15",
  "iphone-14-pro-max",
  "iphone-14",
  "iphone-13-pro-max",
  "iphone-13",
  "iphone-12-pro-max",
  "iphone-12",
  "iphone-11-pro-max",
  "iphone-11",
  "iphone-se-2022",
  "samsung-galaxy-s26-ultra",
  "samsung-galaxy-s26-plus",
  "samsung-galaxy-s26",
  "samsung-galaxy-z-fold8-ultra",
  "samsung-galaxy-z-fold8",
  "samsung-galaxy-z-flip8",
  "samsung-galaxy-s26-fe",
  "samsung-galaxy-s25-ultra",
  "samsung-galaxy-s25-plus",
  "samsung-galaxy-s25",
  "samsung-galaxy-s25-edge",
  "samsung-galaxy-z-fold7",
  "samsung-galaxy-z-flip7",
  "samsung-galaxy-s24-ultra",
  "samsung-galaxy-s24",
  "samsung-galaxy-s23-ultra",
  "samsung-galaxy-s23",
  "samsung-galaxy-a57",
  "samsung-galaxy-a37",
  "samsung-galaxy-a56",
  "samsung-galaxy-a55",
  "samsung-galaxy-a36",
  "samsung-galaxy-a35",
  "samsung-galaxy-a26",
  "samsung-galaxy-a17",
  "samsung-galaxy-a16",
  "samsung-galaxy-a15",
  "samsung-galaxy-a07",
  "samsung-galaxy-z-fold6",
  "samsung-galaxy-z-flip6"
];

export const TRADE_IN_MODELS = CATALOG.filter((product) => TRADE_IN_SLUGS.includes(product.slug));

export type { Brand };
export { SEED_REVIEWS as REVIEWS } from "./reviews";
