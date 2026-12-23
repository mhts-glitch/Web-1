"use client";

import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Star } from "lucide-react";
import type { Review } from "@/lib/types";
import { reviewFlag } from "@/lib/data/reviews";
import { cn } from "@/lib/utils";

/** Stars that pop in one after another the first time they scroll into view. */
export function AnimatedStars({ rating, className, size = "size-3.5" }: { rating: number; className?: string; size?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <span ref={ref} className={cn("inline-flex gap-0.5", className)} role="img" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={cn(size, index < Math.round(rating) ? "fill-champagne text-champagne" : "text-ivory/20", visible ? "star-pop" : "opacity-0")}
          style={{ animationDelay: `${index * 90}ms` }}
        />
      ))}
    </span>
  );
}

/** Counts up to a number once visible, e.g. 4.9. */
export function CountUp({ value, decimals = 0, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setShown(0);
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (time: number) => {
        const progress = Math.min(1, (time - start) / 1400);
        setShown(value * (1 - Math.pow(1 - progress, 3)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return (
    <span ref={ref} className="tabular-nums">
      {shown.toFixed(decimals)}
      {suffix}
    </span>
  );
}

function ReviewCard({ review }: { review: Review }) {
  return (
    <figure className="w-[300px] shrink-0 rounded-[22px] border border-white/8 bg-[#111113]/85 p-5 transition-colors hover:border-champagne/25 sm:w-[360px]">
      <div className="flex items-center justify-between">
        <AnimatedStars rating={review.rating} />
        {review.verified ? (
          <span className="flex items-center gap-1 text-[10.5px] text-emerald-300/80">
            <BadgeCheck className="size-3.5" /> Verified
          </span>
        ) : null}
      </div>
      <p className="mt-3 text-[13.5px] font-medium text-ivory">{review.title}</p>
      <blockquote className="mt-1.5 line-clamp-3 text-[12.5px] leading-relaxed text-ivory/55">{review.body}</blockquote>
      <figcaption className="mt-4 flex items-center gap-2.5 text-[11.5px] text-ivory/45">
        <span className="grid size-7 place-items-center rounded-full bg-champagne/15 text-[11px] font-semibold text-champagne-light">
          {review.customerName.charAt(0)}
        </span>
        <span className="min-w-0 truncate">
          {review.customerName} · {reviewFlag(review.country)} {review.city ?? review.country}
          {review.productName ? ` · ${review.productName}` : ""}
        </span>
      </figcaption>
    </figure>
  );
}

/**
 * Two rows of review cards drifting in opposite directions. Hover or focus
 * pauses a row; reduced motion turns it into a plain scrollable strip.
 */
export function ReviewMarquee({ reviews }: { reviews: Review[] }) {
  // The newest reviews whatever their rating: hiding low ones would mislead buyers.
  const shown = reviews.slice(0, 24);
  // A looping row needs enough cards to fill the screen, or the repeats sit side by side.
  if (shown.length < 12) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
        {shown.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
    );
  }
  const rows = [shown.filter((_, index) => index % 2 === 0), shown.filter((_, index) => index % 2 === 1)];
  return (
    <div className="relative -mx-5 space-y-4 overflow-hidden sm:-mx-8 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="marquee-pause overflow-x-auto no-scrollbar motion-safe:overflow-hidden">
          <div
            className="marquee-track flex w-max gap-4 px-2"
            style={{ "--marquee-duration": `${70 + rowIndex * 14}s`, animationDirection: rowIndex ? "reverse" : "normal" } as React.CSSProperties}
          >
            {[...row, ...row].map((review, index) => (
              <div key={`${review.id}-${index}`} aria-hidden={index >= row.length ? true : undefined}>
                <ReviewCard review={review} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
