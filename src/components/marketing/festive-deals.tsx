"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Gift, Layers, Sparkles } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import { getStartingPrice } from "@/lib/data/catalog";
import { usePromotions } from "@/store/promotions";
import { useRegion } from "@/store/region";
import { ProductCard } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { CountdownTiles } from "./countdown";
import { SpinWheelLauncher } from "./spin-wheel";
import { cn } from "@/lib/utils";

/** Deterministic pseudo-random so server and client render the same flakes. */
const FLAKES = Array.from({ length: 26 }, (_, index) => {
  const r = (seed: number) => ((Math.sin(index * 97.13 + seed) + 1) / 2) % 1;
  return {
    left: `${Math.round(r(1) * 100)}%`,
    size: 2 + Math.round(r(2) * 4),
    delay: `${(r(3) * 9).toFixed(2)}s`,
    duration: `${(7 + r(4) * 9).toFixed(2)}s`,
    drift: `${Math.round((r(5) - 0.5) * 80)}px`
  };
});

/**
 * The headline sale, front and centre on the home page: countdown, the deepest
 * discount, bulk-buy tiers and the devices with the biggest savings.
 */
export function FestiveDeals({ products }: { products: CatalogProduct[] }) {
  const { headline, priceFor, tiers } = usePromotions();
  const { price } = useRegion();
  const reduce = useReducedMotion();

  if (!headline) return tiers.length ? <BulkStrip /> : null;

  const deals = products
    .map((product) => {
      const list = getStartingPrice(product);
      const quote = priceFor(product, list);
      return { product, quote };
    })
    .filter((entry) => entry.quote.promotion)
    .sort((a, b) => b.quote.savingsUsdCents - a.quote.savingsUsdCents)
    .slice(0, 4);

  const festive = headline.theme === "festive";

  return (
    <section className="container-luxury py-16 sm:py-24" aria-labelledby="deals-heading">
      <div
        className={cn(
          "relative overflow-hidden rounded-[32px] border border-champagne/25 p-6 sm:p-12",
          festive ? "festive-card" : headline.theme === "flash" ? "flash-card" : "gold-card"
        )}
      >
        {/* Falling sparkles */}
        {!reduce ? (
          <div aria-hidden className="pointer-events-none absolute inset-0">
            {FLAKES.map((flake, index) => (
              <span
                key={index}
                className="snowflake"
                style={
                  {
                    left: flake.left,
                    width: flake.size,
                    height: flake.size,
                    animationDelay: flake.delay,
                    animationDuration: flake.duration,
                    "--drift": flake.drift
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        ) : null}
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-[420px] rounded-full bg-champagne/20 blur-[120px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 size-[380px] rounded-full bg-rose-500/10 blur-[120px]" />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <motion.span
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 rounded-full border border-champagne/40 bg-champagne/10 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-champagne-light"
            >
              <Sparkles className="size-3.5" /> {headline.badge || "Limited offer"}
            </motion.span>
            <h2 id="deals-heading" className="display mt-5 text-balance text-[clamp(2.3rem,6vw,4.6rem)]">
              {headline.title}
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ivory/65">{headline.subtitle}</p>

            <div className="mt-7 flex flex-wrap items-end gap-6">
              <motion.div
                initial={reduce ? undefined : { scale: 0.6, opacity: 0, rotate: -8 }}
                whileInView={{ scale: 1, opacity: 1, rotate: 0 }}
                viewport={{ once: true }}
                transition={{ type: "spring", stiffness: 160, damping: 14 }}
                className="discount-medal grid size-[116px] shrink-0 place-items-center rounded-full text-center text-ink sm:size-[132px]"
              >
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">Up to</p>
                  <p className="text-[38px] font-semibold leading-none tracking-tight sm:text-[44px]">{headline.discountPercent}%</p>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">off</p>
                </div>
              </motion.div>
              <div>
                <p className="mb-2 text-[10.5px] uppercase tracking-[0.22em] text-ivory/45">Offer ends in</p>
                <CountdownTiles endsAt={headline.endsAt} />
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" variant="gold" className="group" data-magnetic="8">
                <Link href="/shop?offer=1">
                  Shop the sale <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/cart">
                  <Gift className="size-4" /> Free cover + screen protector
                </Link>
              </Button>
            </div>
            <SpinWheelLauncher className="mt-4" />

            {tiers.length ? (
              <div className="mt-8 rounded-2xl border border-white/10 bg-ink/40 p-4 backdrop-blur-md">
                <p className="flex items-center gap-2 text-[12px] font-medium text-ivory">
                  <Layers className="size-4 text-champagne" /> Buy more, save more — stacks on top of the sale
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {tiers.map((tier) => (
                    <span key={tier.minQuantity} className="rounded-full border border-champagne/30 bg-champagne/[0.08] px-3 py-1.5 text-[12px] text-champagne-light">
                      {tier.minQuantity}+ devices · extra {tier.percent}% off
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {deals.map(({ product, quote }, index) => (
              <div key={product.id} className="relative">
                <ProductCard product={product} index={index} />
                <p className="sr-only">
                  {product.name} from {price(quote.finalUsdCents)}, was {price(quote.listUsdCents)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function BulkStrip() {
  const { tiers } = usePromotions();
  return (
    <section className="container-luxury py-10">
      <div className="surface flex flex-wrap items-center gap-3 p-5">
        <Layers className="size-5 text-champagne" />
        <p className="text-[13px] text-ivory">Bulk discounts:</p>
        {tiers.map((tier) => (
          <span key={tier.minQuantity} className="rounded-full border border-champagne/30 px-3 py-1 text-[12px] text-champagne-light">
            {tier.minQuantity}+ devices · {tier.percent}% off
          </span>
        ))}
      </div>
    </section>
  );
}
