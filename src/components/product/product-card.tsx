"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Heart } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import { getStartingPrice } from "@/lib/data/catalog";
import { useRegion } from "@/store/region";
import { usePromotions } from "@/store/promotions";
import { useWishlistStore } from "@/store/wishlist";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export function ProductCard({
  product,
  priority = false,
  index = 0
}: {
  product: CatalogProduct;
  priority?: boolean;
  index?: number;
}) {
  const { price } = useRegion();
  const { priceFor } = usePromotions();
  const quote = priceFor(product, getStartingPrice(product));
  const wishlist = useWishlistStore();
  const saved = wishlist.ids.includes(product.id);
  const inStock = product.variants.some((variant) => variant.stock > 0);

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.65, delay: Math.min(index * 0.05, 0.3), ease: [0.16, 1, 0.3, 1] }}
      className="group relative"
    >
      <Link href={`/product/${product.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] border border-white/8 bg-gradient-to-b from-white/[0.06] to-white/[0.01]">
          <Image
            src={product.image}
            alt={`${product.name} — ${product.brand}`}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.045]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent opacity-70" />

          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {quote.promotion ? (
              <span className="sale-ribbon rounded-full px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-ink shadow-glow">
                -{quote.promotion.discountPercent}%
              </span>
            ) : null}
            {product.newArrival ? <Badge variant="gold">New</Badge> : null}
            {!inStock ? <Badge variant="danger">Waitlist</Badge> : null}
          </div>

          <button
            type="button"
            aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            aria-pressed={saved}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              wishlist.toggle(product.id);
            }}
            className={cn(
              "absolute right-3 top-3 grid size-9 place-items-center rounded-full border backdrop-blur-md transition-colors",
              saved
                ? "border-champagne/50 bg-champagne/20 text-champagne-light"
                : "border-white/15 bg-ink/40 text-ivory/70 hover:text-ivory"
            )}
          >
            <Heart className={cn("size-4", saved && "fill-current")} />
          </button>

          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
            <span className="rounded-full border border-white/15 bg-ink/55 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-ivory/70 backdrop-blur-md">
              {product.variants.filter((v) => v.condition === "brand-new").length} configurations
            </span>
            <span className="grid size-8 place-items-center rounded-full border border-white/15 bg-ivory text-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              <ArrowUpRight className="size-3.5" />
            </span>
          </div>
        </div>

        <div className="mt-3.5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-ivory/35">{product.brand}</p>
            <h3 className="mt-1 truncate text-[15px] font-medium tracking-tight text-ivory/95">{product.name}</h3>
            <p className="mt-1 truncate text-[12px] text-ivory/40">{product.shortDescription}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] uppercase tracking-[0.14em] text-ivory/30">From</p>
            <p className="mt-0.5 text-[14px] font-medium text-champagne-light">{price(quote.finalUsdCents)}</p>
            {quote.promotion ? (
              <p className="text-[11px] text-ivory/35 line-through decoration-rose-400/70">{price(quote.listUsdCents)}</p>
            ) : null}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}