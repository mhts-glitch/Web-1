"use client";

import { useMemo, useState } from "react";
import { SlidersHorizontal, Sparkles } from "lucide-react";
import { usePromotions } from "@/store/promotions";
import { ProductCard } from "./product-card";
import type { Brand, CatalogProduct, Condition } from "@/lib/types";
import { getStartingPrice } from "@/lib/data/catalog";
import { cn } from "@/lib/utils";

type SortKey = "curated" | "price-asc" | "price-desc" | "newest";

const BRANDS: Array<Brand | "All"> = ["All", "Apple", "Samsung"];
const PRICE_BANDS = [
  { id: "all", label: "Any price", test: () => true },
  { id: "under-300", label: "Under $300", test: (p: CatalogProduct) => getStartingPrice(p) < 30000 },
  { id: "300-600", label: "$300 – $600", test: (p: CatalogProduct) => getStartingPrice(p) >= 30000 && getStartingPrice(p) < 60000 },
  { id: "600-1000", label: "$600 – $1,000", test: (p: CatalogProduct) => getStartingPrice(p) >= 60000 && getStartingPrice(p) < 100000 },
  { id: "1000+", label: "$1,000+", test: (p: CatalogProduct) => getStartingPrice(p) >= 100000 }
];

export function CatalogBrowser({
  products,
  initialBrand = "All",
  initialQuery = "",
  initialOffer = false
}: {
  products: CatalogProduct[];
  initialBrand?: Brand | "All";
  initialQuery?: string;
  initialOffer?: boolean;
}) {
  const { promotionFor, live } = usePromotions();
  const [onlyOffers, setOnlyOffers] = useState(initialOffer);
  const [brand, setBrand] = useState<Brand | "All">(initialBrand);
  const [band, setBand] = useState("all");
  const [condition, setCondition] = useState<Condition | "all">("all");
  const [sort, setSort] = useState<SortKey>("curated");
  const [query, setQuery] = useState(initialQuery);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filtered = useMemo(() => {
    const bandConfig = PRICE_BANDS.find((entry) => entry.id === band) ?? PRICE_BANDS[0]!;
    const term = query.trim().toLowerCase();
    const list = products.filter((product) => {
      if (brand !== "All" && product.brand !== brand) return false;
      if (onlyOffers && !promotionFor(product)) return false;
      if (!bandConfig.test(product)) return false;
      if (condition !== "all" && !product.variants.some((variant) => variant.condition === condition && variant.stock > 0))
        return false;
      if (term && !`${product.name} ${product.family} ${product.shortDescription}`.toLowerCase().includes(term)) return false;
      return true;
    });

    switch (sort) {
      case "price-asc":
        return [...list].sort((a, b) => getStartingPrice(a) - getStartingPrice(b));
      case "price-desc":
        return [...list].sort((a, b) => getStartingPrice(b) - getStartingPrice(a));
      case "newest":
        return [...list].sort((a, b) => Number(b.newArrival) - Number(a.newArrival) || (a.createdAt < b.createdAt ? 1 : -1));
      default:
        return list;
    }
  }, [products, brand, band, condition, sort, query, onlyOffers, promotionFor]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-white/8 pb-5">
        <div className="flex rounded-full border border-white/10 p-1">
          {BRANDS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setBrand(item)}
              className={cn(
                "rounded-full px-4 py-1.5 text-[12.5px] transition-colors",
                brand === item ? "bg-ivory text-ink" : "text-ivory/55 hover:text-ivory"
              )}
            >
              {item}
            </button>
          ))}
        </div>

        {live.length ? (
          <button
            type="button"
            aria-pressed={onlyOffers}
            onClick={() => setOnlyOffers((value) => !value)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[12.5px] transition-colors",
              onlyOffers
                ? "border-champagne bg-champagne text-ink"
                : "border-champagne/40 text-champagne-light hover:bg-champagne/10"
            )}
          >
            <Sparkles className="size-3.5" /> On offer
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setFiltersOpen((value) => !value)}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-[12.5px] text-ivory/60 transition-colors hover:text-ivory"
          aria-expanded={filtersOpen}
        >
          <SlidersHorizontal className="size-3.5" /> Filters
        </button>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-[12px] text-ivory/35 sm:block">{filtered.length} devices</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            aria-label="Sort products"
            className="rounded-full border border-white/10 bg-transparent px-3 py-2 text-[12.5px] text-ivory/70 focus:border-champagne/50 focus:outline-none"
          >
            <option value="curated" className="bg-graphite">Curated</option>
            <option value="newest" className="bg-graphite">Newest</option>
            <option value="price-asc" className="bg-graphite">Price: low to high</option>
            <option value="price-desc" className="bg-graphite">Price: high to low</option>
          </select>
        </div>
      </div>

      {filtersOpen ? (
        <div className="mt-5 grid gap-6 rounded-2xl border border-white/8 bg-white/[0.02] p-5 md:grid-cols-3">
          <div>
            <p className="mb-3 text-[10.5px] uppercase tracking-[0.2em] text-ivory/35">Price</p>
            <div className="flex flex-wrap gap-2">
              {PRICE_BANDS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setBand(entry.id)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[12px] transition-colors",
                    band === entry.id ? "border-champagne/50 bg-champagne/10 text-champagne-light" : "border-white/10 text-ivory/55"
                  )}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-3 text-[10.5px] uppercase tracking-[0.2em] text-ivory/35">Condition</p>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "all", label: "Any" },
                { id: "brand-new", label: "Brand new" },
                { id: "certified-pre-owned", label: "Certified pre-owned" }
              ].map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setCondition(entry.id as Condition | "all")}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[12px] transition-colors",
                    condition === entry.id ? "border-champagne/50 bg-champagne/10 text-champagne-light" : "border-white/10 text-ivory/55"
                  )}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-3 text-[10.5px] uppercase tracking-[0.2em] text-ivory/35">Search</p>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Model or family"
              className="h-9 w-full rounded-full border border-white/10 bg-transparent px-4 text-[12.5px] text-ivory placeholder:text-ivory/30 focus:border-champagne/50 focus:outline-none"
            />
          </div>
        </div>
      ) : null}

      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
        {filtered.map((product, index) => (
          <ProductCard key={product.id} product={product} index={index} priority={index < 4} />
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-[15px] text-ivory/50">No devices match those filters.</p>
          <button
            type="button"
            onClick={() => {
              setBrand("All");
              setBand("all");
              setCondition("all");
              setQuery("");
            }}
            className="mt-4 text-[13px] text-champagne underline-offset-4 hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : null}
    </div>
  );
}