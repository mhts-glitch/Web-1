import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { ReviewForm } from "@/components/tools/review-form";
import { ReviewSlider } from "@/components/reviews/review-slider";
import { SEED_REVIEWS, averageRating, countryBreakdown, timelineMonths, timelineSpanMonths } from "@/lib/data/reviews";
import { Star } from "lucide-react";

export const metadata: Metadata = {
  title: "Verified reviews",
  description: `Verified client reviews of MAHANDI TECH SUPPLIERS across Kenya and the region — ${SEED_REVIEWS.length} stories from real orders.`
};

export default function ReviewsPage() {
  const breakdown = countryBreakdown();
  const average = averageRating();
  const months = timelineMonths(SEED_REVIEWS).reverse();
  const span = timelineSpanMonths(SEED_REVIEWS);
  const range = months.length ? `${months[0]!.label} – ${months[months.length - 1]!.label}` : "";

  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Client stories"
        title="Trust, in their words."
        description="Reviews are published only after we match them to a completed order reference. Submit yours below."
      />

      <section className="container-luxury py-8">
        <div className="surface flex flex-wrap items-center justify-between gap-6 p-6">
          <div className="flex items-center gap-5">
            <div>
              <p className="display text-[2.4rem] leading-none text-ivory">{average.toFixed(1)}</p>
              <div className="mt-1.5 flex gap-0.5">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} className="size-3.5 fill-champagne text-champagne" />
                ))}
              </div>
            </div>
            <div className="h-12 w-px bg-white/10" />
            <div>
              <p className="text-[13px] text-ivory/70">{SEED_REVIEWS.length} verified reviews</p>
              <p className="mt-0.5 text-[11.5px] text-ivory/35">Every one matched to a completed order</p>
              <p className="mt-0.5 text-[11.5px] text-ivory/35">
                {span} months of deliveries · {range}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {breakdown.map((entry) => (
              <div key={entry.country} className="flex items-center gap-1.5 text-[11.5px] text-ivory/45">
                <span aria-hidden>{entry.flag}</span>
                <span className="text-ivory/70">{entry.count}</span>
                <span>{entry.country}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-luxury grid gap-8 pb-16 lg:grid-cols-[1.45fr_1fr]">
        <div className="min-w-0">
          <ReviewSlider reviews={SEED_REVIEWS} perView={2} />
        </div>
        <ReviewForm />
      </section>
    </div>
  );
}
