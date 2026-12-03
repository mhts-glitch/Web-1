"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Heart } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import { getStartingPrice } from "@/lib/data/catalog";
import { useRegion } from "@/store/region";
import { usePromotions } from "@/store/promotions";
import { useWishlistStore } from "@/store/wishlist";
import { cn } from "@/lib/utils";
import { hasFinePointer, navigateWithMorph, prefersReducedMotion } from "@/lib/motion-fx";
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
  const router = useRouter();
  const { price } = useRegion();
  const { priceFor } = usePromotions();
  const quote = priceFor(product, getStartingPrice(product));
  const wishlist = useWishlistStore();
  const saved = wishlist.ids.includes(product.id);
  const inStock = product.variants.some((variant) => variant.stock > 0);
  const frame = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const [color, setColor] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const colors = product.colors.slice(0, 5);
  const activeColor = colors.find((entry) => entry.name === color) ?? null;
  const image = activeColor?.image ?? product.image;
  const href = `/product/${product.slug}${activeColor ? `?color=${encodeURIComponent(activeColor.name)}` : ""}`;

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const element = frame.current;
    if (!element || event.pointerType !== "mouse" || prefersReducedMotion() || !hasFinePointer()) return;
    const rect = element.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    element.style.setProperty("--ry", `${((px - 0.5) * 10).toFixed(2)}deg`);
    element.style.setProperty("--rx", `${((0.5 - py) * 8).toFixed(2)}deg`);
    element.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    element.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    element.setAttribute("data-tilting", "");
  }

  function onPointerLeave() {
    const element = frame.current;
    if (!element) return;
    element.removeAttribute("data-tilting");
    element.style.setProperty("--rx", "0deg");
    element.style.setProperty("--ry", "0deg");
  }

  function onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onPointerLeave();
    navigateWithMorph(router.push, href, media.current);
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.65, delay: Math.min(index * 0.05, 0.3), ease: [0.16, 1, 0.3, 1] }}
      className="group relative"
    >
      <Link href={href} onClick={onClick} className="block">
        <div
          ref={frame}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          className="tilt-card relative aspect-[4/5] overflow-hidden rounded-[22px] border border-white/8 bg-gradient-to-b from-white/[0.06] to-white/[0.01] transition-[border-color,box-shadow] duration-500 group-hover:border-champagne/25 group-hover:shadow-[0_30px_80px_-40px_rgba(200,171,116,0.55)]"
        >
          <div ref={media} className="img-shimmer absolute inset-0" data-loaded={loaded ? "" : undefined}>
            <AnimatePresence initial={false}>
              <motion.div
                key={image}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0"
              >
                <Image
                  src={image}
                  alt={`${product.name}${activeColor ? ` in ${activeColor.name}` : ""} — ${product.brand}`}
                  fill
                  priority={priority}
                  onLoad={() => setLoaded(true)}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.045]"
                />
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent opacity-70" />
          <div className="tilt-shine" />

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
            <motion.span key={String(saved)} initial={saved ? { scale: 0.4 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 12 }}>
              <Heart className={cn("size-4", saved && "fill-current")} />
            </motion.span>
          </button>

          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
            {colors.length > 1 ? (
              <div
                role="radiogroup"
                aria-label={`${product.name} finishes`}
                className="flex items-center gap-1.5 rounded-full border border-white/15 bg-ink/55 px-2 py-1.5 backdrop-blur-md"
              >
                {colors.map((entry) => {
                  const checked = (activeColor?.name ?? colors[0]?.name) === entry.name;
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      aria-label={entry.name}
                      title={entry.name}
                      onPointerEnter={(event) => {
                        if (event.pointerType === "mouse") setColor(entry.name);
                      }}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setColor(entry.name);
                      }}
                      className={cn(
                        "size-3.5 rounded-full border transition-transform duration-200 hover:scale-125",
                        checked ? "scale-110 border-ivory ring-1 ring-champagne/60 ring-offset-1 ring-offset-ink" : "border-white/30"
                      )}
                      style={{ backgroundColor: entry.hex }}
                    />
                  );
                })}
              </div>
            ) : (
              <span className="rounded-full border border-white/15 bg-ink/55 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-ivory/70 backdrop-blur-md">
                {product.variants.filter((v) => v.condition === "brand-new").length} configurations
              </span>
            )}
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/15 bg-ivory text-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              <ArrowUpRight className="size-3.5" />
            </span>
          </div>
        </div>

        <div className="mt-3.5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.2em] text-ivory/35">{product.brand}</p>
            <h3 className="mt-1 truncate text-[15px] font-medium tracking-tight text-ivory/95">{product.name}</h3>
            <p className="mt-1 truncate text-[12px] text-ivory/40">{activeColor ? activeColor.name : product.shortDescription}</p>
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
