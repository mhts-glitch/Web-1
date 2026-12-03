import type { Brand, ProductSpecs } from "../types";

export type ColorSeed = {
  /** Official finish name exactly as the manufacturer writes it. */
  name: string;
  hex: string;
  /** Retailer spelling, when it differs from the official name (used only to source the studio image). */
  query?: string;
};

export type ProductSeed = {
  slug: string;
  brand: Brand;
  name: string;
  family: string;
  shortDescription: string;
  description: string;
  colors: ColorSeed[];
  specs: ProductSpecs;
  highlights: string[];
  storage: string[];
  /** Official US price for each storage tier, in USD cents. */
  storagePrices: Record<string, number>;
  /** First day the device went on sale (ISO date). */
  releaseDate: string;
  featured?: boolean;
  newArrival?: boolean;
  /** Brand-new sealed units. Defaults to models released in 2025 or later. */
  brandNew?: boolean;
  /** Certified pre-owned units are offered once a model has been on sale for a while. */
  preOwned?: boolean;
  /** Search phrase used to source the official studio render. */
  modelQuery?: string;
};

export const usd = (amount: number) => Math.round(amount * 100);
