import { ReviewModeration } from "@/components/admin/review-moderation";
import { listPendingReviews } from "@/lib/repository/engagement";
import { SEED_REVIEWS } from "@/lib/data/reviews";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Reviews", robots: { index: false, follow: false } };

export default async function AdminReviewsPage() {
  const pending = await listPendingReviews();
  const live = Boolean(getSupabaseAdminClient());

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-medium text-ivory">Review queue</h2>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-ivory/40">
            Publish only after the order reference matches a completed order. Publishing sends a pre-written WhatsApp update to
            the customer; rejecting asks them to confirm their reference.
          </p>
        </div>
        <Badge variant={live ? "success" : "warning"}>{live ? "Live database" : "Local mode"}</Badge>
      </div>

      {!live ? (
        <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-4 text-[11.5px] leading-relaxed text-amber-100/70">
          Without a Supabase service key, submissions are not persisted, so this queue is empty. The {SEED_REVIEWS.length}
          seeded reviews below are static and always visible on the storefront.
        </p>
      ) : null}

      <div className="mt-6">
        <ReviewModeration
          rows={pending.map((row) => ({
            id: String(row.id),
            customerName: String(row.customer_name ?? ""),
            country: String(row.country ?? ""),
            rating: Number(row.rating ?? 5),
            title: String(row.title ?? ""),
            body: String(row.body ?? ""),
            productName: (row.product_name as string | null) ?? null,
            orderReference: (row.order_reference as string | null) ?? null,
            email: (row.email as string | null) ?? null,
            createdAt: String(row.created_at ?? "")
          }))}
        />
      </div>

      <div className="mt-10">
        <h3 className="text-[14px] font-medium text-ivory">Published history</h3>
        <p className="mt-1 text-[11.5px] text-ivory/40">
          {SEED_REVIEWS.length} verified reviews are live, distributed across {new Set(SEED_REVIEWS.map((review) => review.country)).size} markets.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(
            SEED_REVIEWS.reduce<Record<string, number>>((acc, review) => {
              acc[review.country] = (acc[review.country] ?? 0) + 1;
              return acc;
            }, {})
          ).map(([country, count]) => (
            <span key={country} className="rounded-full border border-white/10 px-3 py-1 text-[11px] text-ivory/45">
              {country} <span className="text-ivory/70">{count}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
