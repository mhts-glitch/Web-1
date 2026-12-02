import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { ReviewForm } from "@/components/tools/review-form";
import { REVIEWS } from "@/lib/data/catalog";
import { BadgeCheck, Star } from "lucide-react";

export const metadata: Metadata = {
  title: "Verified reviews",
  description: "Verified client reviews of MAHANDI TECH SUPPLIERS across Kenya and the region."
};

export default function ReviewsPage() {
  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Client stories"
        title="Trust, in their words."
        description="Reviews are published only after we match them to a completed order reference. Submit yours below."
      />
      <section className="container-luxury grid gap-8 py-10 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3">
          {REVIEWS.map((review) => (
            <article key={review.id} className="surface p-6">
              <div className="flex items-center justify-between">
                <div className="flex gap-0.5">
                  {Array.from({ length: review.rating }).map((_, index) => (
                    <Star key={index} className="size-3.5 fill-champagne text-champagne" />
                  ))}
                </div>
                <span className="flex items-center gap-1 text-[10.5px] text-emerald-300/80">
                  <BadgeCheck className="size-3" /> Verified order
                </span>
              </div>
              <h2 className="mt-3 text-[15px] font-medium text-ivory">{review.title}</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-ivory/55">{review.body}</p>
              <p className="mt-4 text-[11.5px] text-ivory/35">
                {review.customerName} · {review.country} · {review.productName}
              </p>
            </article>
          ))}
        </div>
        <ReviewForm />
      </section>
    </div>
  );
}