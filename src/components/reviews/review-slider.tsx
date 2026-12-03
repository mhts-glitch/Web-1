"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BadgeCheck, ChevronLeft, ChevronRight, Pause, Play, Star } from "lucide-react";
import type { SeedReview } from "@/lib/data/reviews";
import { REVIEW_COUNTRIES, REVIEW_FLAGS, relativeDate } from "@/lib/data/reviews";
import { cn } from "@/lib/utils";

type Props = {
  reviews: SeedReview[];
  /** How many cards are visible at once on desktop. */
  perView?: number;
  autoPlayMs?: number;
  showFilters?: boolean;
  className?: string;
};

function usePerView(fallback: number) {
  const [perView, setPerView] = useState(fallback);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setPerView(query.matches ? fallback : 1);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [fallback]);
  return perView;
}

export function ReviewSlider({ reviews, perView = 3, autoPlayMs = 6000, showFilters = true, className }: Props) {
  const visible = usePerView(perView);
  const [country, setCountry] = useState<string>("All");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [paused, setPaused] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);

  const pool = useMemo(
    () => (country === "All" ? reviews : reviews.filter((review) => review.country === country)),
    [reviews, country]
  );

  const pages = Math.max(1, Math.ceil(pool.length / visible));

  useEffect(() => {
    setIndex(0);
  }, [country, visible]);

  const next = useCallback(() => setIndex((current) => (current + 1) % pages), [pages]);
  const prev = useCallback(() => setIndex((current) => (current - 1 + pages) % pages), [pages]);

  useEffect(() => {
    if (!playing || paused || pages <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(next, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [playing, paused, pages, next, autoPlayMs]);

  const slice = pool.slice(index * visible, index * visible + visible);

  return (
    <div className={cn("relative", className)}>
      {showFilters ? (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {["All", ...REVIEW_COUNTRIES].map((entry) => {
            const count = entry === "All" ? reviews.length : reviews.filter((review) => review.country === entry).length;
            return (
              <button
                key={entry}
                type="button"
                onClick={() => setCountry(entry)}
                aria-pressed={country === entry}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-[11.5px] transition-colors",
                  country === entry
                    ? "border-champagne/60 bg-champagne/[0.1] text-champagne-light"
                    : "border-white/10 text-ivory/45 hover:border-white/25 hover:text-ivory/70"
                )}
              >
                {entry !== "All" ? <span className="mr-1.5">{REVIEW_FLAGS[entry]}</span> : null}
                {entry}
                <span className="ml-1.5 text-ivory/25">{count}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div
        ref={regionRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Verified client reviews"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className="relative"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${country}-${index}-${visible}`}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="grid gap-4 lg:grid-cols-3"
            aria-live="polite"
          >
            {slice.map((review) => (
              <article key={review.id} className="surface flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-0.5" aria-label={`${review.rating} out of 5`}>
                    {Array.from({ length: review.rating }).map((_, starIndex) => (
                      <Star key={starIndex} className="size-3.5 fill-champagne text-champagne" />
                    ))}
                  </div>
                  <span className="flex items-center gap-1 text-[10px] text-emerald-300/80">
                    <BadgeCheck className="size-3" /> Verified
                  </span>
                </div>
                <h3 className="mt-4 text-[15px] font-medium text-ivory">{review.title}</h3>
                <p className="mt-2 flex-1 text-[13px] leading-relaxed text-ivory/50">{review.body}</p>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/8 pt-4 text-[11px] text-ivory/40">
                  <span className="truncate">
                    {review.customerName} · {REVIEW_FLAGS[review.country] ?? ""} {review.city ?? review.country}
                  </span>
                  <span className="shrink-0 text-ivory/25">{review.productName}</span>
                </div>
                <p className="mt-1.5 text-[10.5px] text-ivory/20">{relativeDate(review.createdAt)}</p>
              </article>
            ))}
          </motion.div>
        </AnimatePresence>

        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prev}
              aria-label="Previous reviews"
              disabled={pages <= 1}
              className="grid size-9 place-items-center rounded-full border border-white/12 text-ivory/50 transition-colors hover:border-champagne/40 hover:text-champagne disabled:opacity-30"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next reviews"
              disabled={pages <= 1}
              className="grid size-9 place-items-center rounded-full border border-white/12 text-ivory/50 transition-colors hover:border-champagne/40 hover:text-champagne disabled:opacity-30"
            >
              <ChevronRight className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
              aria-label={playing ? "Pause slideshow" : "Play slideshow"}
              className="ml-1 grid size-9 place-items-center rounded-full border border-white/12 text-ivory/40 transition-colors hover:border-champagne/40 hover:text-champagne"
            >
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            </button>
          </div>

          <div className="flex flex-1 items-center gap-1.5">
            {Array.from({ length: pages }).map((_, pageIndex) => (
              <button
                key={pageIndex}
                type="button"
                onClick={() => setIndex(pageIndex)}
                aria-label={`Go to review page ${pageIndex + 1}`}
                aria-current={pageIndex === index}
                className={cn(
                  "h-1 rounded-full transition-all",
                  pageIndex === index ? "w-6 bg-champagne" : "w-2.5 bg-white/15 hover:bg-white/30"
                )}
              />
            ))}
          </div>

          <p className="text-[11px] tabular-nums text-ivory/30">
            {index * visible + 1}–{Math.min((index + 1) * visible, pool.length)} of {pool.length}
          </p>
        </div>
      </div>
    </div>
  );
}
