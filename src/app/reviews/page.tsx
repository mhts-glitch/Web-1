import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { ReviewForm } from "@/components/tools/review-form";
import { ReviewSlider } from "@/components/reviews/review-slider";
import { AnimatedStars } from "@/components/reviews/review-marquee";
import { averageRating, countryBreakdown, reviewCount } from "@/lib/data/reviews";
import { listPublishedReviews } from "@/lib/repository/engagement";

export const metadata: Metadata = {
  title: "Client reviews",
  description: "What customers say about buying from MAHANDI TECH SUPPLIERS. Write your own review with your order reference."
};

export default async function ReviewsPage() {
  const reviews = await listPublishedReviews();
  const average = averageRating(reviews);
  const verified = reviews.filter((review) => review.verified).length;

  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Client stories"
        title="Trust, in their words."
        description="Written by customers. A review marked Verified matches an order we delivered."
      />

      {average !== null ? (
        <section className="container-luxury py-8">
          <div className="surface flex flex-wrap items-center justify-between gap-6 p-6">
            <div className="flex items-center gap-5">
              <div>
                <p className="display text-[2.4rem] leading-none text-ivory">{average.toFixed(1)}</p>
                <AnimatedStars rating={average} className="mt-1.5" />
              </div>
              <div className="h-12 w-px bg-white/10" />
              <div>
                <p className="text-[13px] text-ivory/70">{reviewCount(reviews.length)}</p>
                <p className="mt-0.5 text-[11.5px] text-ivory/35">{verified} matched to a delivered order</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {countryBreakdown(reviews).map((entry) => (
                <div key={entry.country} className="flex items-center gap-1.5 text-[11.5px] text-ivory/45">
                  <span aria-hidden>{entry.flag}</span>
                  <span className="text-ivory/70">{entry.count}</span>
                  <span>{entry.country}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="container-luxury grid gap-8 py-8 pb-16 lg:grid-cols-[1.45fr_1fr]">
        <div className="min-w-0">
          <ReviewSlider reviews={reviews} perView={2} />
        </div>
        <ReviewForm />
      </section>
    </div>
  );
}
