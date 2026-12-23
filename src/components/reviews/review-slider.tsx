"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BadgeCheck, ChevronLeft, ChevronRight, Pause, Play, Star } from "lucide-react";
import type { Review } from "@/lib/types";
import {
  countryBreakdown,
  monthKey,
  monthLabel,
  relativeDate,
  reviewCount,
  reviewFlag,
  timelineMonths,
  timelineOrder,
  timelineSpanMonths
} from "@/lib/data/reviews";
import { cn } from "@/lib/utils";

type Props = {
  reviews: Review[];
  /** How many cards are visible at once on desktop. */
  perView?: number;
  autoPlayMs?: number;
  showFilters?: boolean;
  className?: string;
};

type Order = "timeline" | "newest";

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

/**
 * Relative dates are rendered on the server and then refreshed on the client,
 * so a wall that is left open past midnight never shows a stale "x days ago".
 */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** A sliding window of page dots, so a 80-page wall stays readable. */
function pageWindow(current: number, total: number, span = 7) {
  if (total <= span) return Array.from({ length: total }, (_, index) => index);
  const half = Math.floor(span / 2);
  const start = Math.min(Math.max(0, current - half), total - span);
  return Array.from({ length: span }, (_, index) => start + index);
}

const byNewest = (a: { createdAt: string }, b: { createdAt: string }) => (a.createdAt < b.createdAt ? 1 : -1);

export function ReviewSlider({ reviews, perView = 3, autoPlayMs = 6000, showFilters = true, className }: Props) {
  const visible = usePerView(perView);
  // One column on phones, `perView` from the lg breakpoint up.
  const desktopColumns = perView >= 3 ? "lg:grid-cols-3" : perView === 2 ? "lg:grid-cols-2" : "lg:grid-cols-1";
  const now = useNow();
  const [country, setCountry] = useState<string>("All");
  const [month, setMonth] = useState<string>("All");
  const [order, setOrder] = useState<Order>("timeline");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [paused, setPaused] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);

  const countryPool = useMemo(
    () => (country === "All" ? reviews : reviews.filter((review) => review.country === country)),
    [reviews, country]
  );

  /** Oldest month first, so the strip reads left to right like a timeline. */
  const months = useMemo(() => timelineMonths(countryPool).reverse(), [countryPool]);
  const busiestMonth = useMemo(() => months.reduce((max, entry) => Math.max(max, entry.count), 1), [months]);
  const spanMonths = useMemo(() => timelineSpanMonths(countryPool), [countryPool]);
  const rangeLabel = months.length ? `${months[0]!.label} – ${months[months.length - 1]!.label}` : "";

  const pool = useMemo(() => {
    const filtered = month === "All" ? countryPool : countryPool.filter((review) => monthKey(review.createdAt) === month);
    return order === "timeline" ? timelineOrder(filtered) : [...filtered].sort(byNewest);
  }, [countryPool, month, order]);

  const pages = Math.max(1, Math.ceil(pool.length / visible));

  useEffect(() => {
    setIndex(0);
  }, [country, month, order, visible]);

  const next = useCallback(() => setIndex((current) => (current + 1) % pages), [pages]);
  const prev = useCallback(() => setIndex((current) => (current - 1 + pages) % pages), [pages]);

  useEffect(() => {
    if (!playing || paused || pages <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(next, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [playing, paused, pages, next, autoPlayMs]);

  const slice = pool.slice(index * visible, index * visible + visible);

  if (reviews.length === 0) {
    return (
      <div className={cn("surface p-8 text-center", className)}>
        <p className="text-[14px] text-ivory">No reviews yet</p>
        <p className="mt-1.5 text-[12.5px] text-ivory/45">Bought from us? Your review can be the first.</p>
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      {showFilters ? (
        <div className="mb-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[{ country: "All", count: reviews.length }, ...countryBreakdown(reviews)].map(({ country: entry, count }) => {
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => {
                    setCountry(entry);
                    setMonth("All");
                  }}
                  aria-pressed={country === entry}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-[11.5px] transition-colors",
                    country === entry
                      ? "border-champagne/60 bg-champagne/[0.1] text-champagne-light"
                      : "border-white/10 text-ivory/45 hover:border-white/25 hover:text-ivory/70"
                  )}
                >
                  {entry !== "All" ? <span className="mr-1.5">{reviewFlag(entry)}</span> : null}
                  {entry}
                  <span className="ml-1.5 text-ivory/25">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10.5px] uppercase tracking-[0.2em] text-ivory/35">
                Review timeline · {spanMonths} month{spanMonths === 1 ? "" : "s"}
              </p>
              <div className="flex items-center gap-1 text-[11px]">
                {(["timeline", "newest"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setOrder(option)}
                    aria-pressed={order === option}
                    className={cn(
                      "rounded-full border px-2.5 py-1 transition-colors",
                      order === option
                        ? "border-champagne/50 bg-champagne/[0.1] text-champagne-light"
                        : "border-white/10 text-ivory/40 hover:border-white/25 hover:text-ivory/70"
                    )}
                  >
                    {option === "timeline" ? "Timeline mix" : "Newest first"}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="mt-3 grid items-end gap-1.5"
              style={{ gridTemplateColumns: `repeat(${Math.max(months.length, 1)}, minmax(0, 1fr))` }}
            >
              {months.map((entry) => {
                const active = month === entry.key;
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => setMonth(active ? "All" : entry.key)}
                    aria-pressed={active}
                    aria-label={`${entry.label}, ${reviewCount(entry.count)}`}
                    title={`${entry.label} · ${reviewCount(entry.count)}`}
                    className="group flex flex-col items-center gap-1"
                  >
                    <span className="flex h-14 w-full items-end justify-center">
                      <span
                        className={cn(
                          "w-full max-w-[36px] rounded-t-md transition-all",
                          active ? "bg-champagne" : "bg-white/12 group-hover:bg-champagne/50"
                        )}
                        style={{ height: `${Math.max(10, Math.round((entry.count / busiestMonth) * 100))}%` }}
                      />
                    </span>
                    <span className={cn("text-[10.5px]", active ? "text-champagne" : "text-ivory/45")}>{entry.short}</span>
                    <span className="text-[10px] tabular-nums text-ivory/30">{entry.count}</span>
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-[10.5px] leading-relaxed text-ivory/30">
              {month === "All"
                ? `${rangeLabel}. Select a month to read only that month.`
                : `Showing ${months.find((entry) => entry.key === month)?.label ?? month}. `}
              {month !== "All" ? (
                <button type="button" onClick={() => setMonth("All")} className="text-champagne hover:text-champagne-light">
                  Show all months
                </button>
              ) : null}
            </p>
          </div>
        </div>
      ) : null}

      <div
        ref={regionRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Client reviews"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className="relative"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${country}-${month}-${order}-${index}-${visible}`}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={cn("grid gap-4", desktopColumns)}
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
                  {review.verified ? (
                    <span className="flex items-center gap-1 text-[10px] text-emerald-300/80">
                      <BadgeCheck className="size-3" /> Verified
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-4 text-[15px] font-medium text-ivory">{review.title}</h3>
                <p className="mt-2 flex-1 text-[13px] leading-relaxed text-ivory/50">{review.body}</p>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/8 pt-4 text-[11px] text-ivory/40">
                  <span className="truncate">
                    {review.customerName} · {reviewFlag(review.country)} {review.city ?? review.country}
                  </span>
                  <span className="shrink-0 text-ivory/25">{review.productName}</span>
                </div>
                <p className="mt-1.5 text-[10.5px] text-ivory/20">
                  <time dateTime={review.createdAt} suppressHydrationWarning>
                    {relativeDate(review.createdAt, now)} · {monthLabel(review.createdAt)}
                  </time>
                </p>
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

          <div className="flex flex-1 items-center justify-center gap-1.5">
            {pageWindow(index, pages).map((pageIndex) => (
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
