import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/page-hero";
import { getOrderByReference } from "@/lib/repository/orders";
import { ORDER_STATUS_LABELS, COMPANY } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/currency";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Follow your MAHANDI order intent from reservation to delivery using your MTS reference."
};

const STAGES = ["pending-contact", "awaiting-payment", "paid", "shipped", "delivered"] as const;

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const found = ref ? await getOrderByReference(ref.trim().toUpperCase()).catch(() => null) : null;

  return (
    <div className="pt-[68px]">
      <PageHero
        eyebrow="Order tracking"
        title="Where is my device?"
        description="Enter the MTS reference from your reservation confirmation. Every order is confirmed personally before dispatch."
      />
      <section className="container-luxury py-10">
        <form action="/track" method="get" className="flex max-w-lg gap-2">
          <input
            name="ref"
            defaultValue={ref ?? ""}
            placeholder="MTS-ORD-2601-XXXXXXXX"
            aria-label="Order reference"
            className="h-12 flex-1 rounded-2xl border border-white/12 bg-white/[0.035] px-4 font-mono text-[13px] text-ivory placeholder:text-ivory/25 focus:border-champagne/50 focus:outline-none"
          />
          <Button type="submit" variant="primary" size="lg">
            Track
          </Button>
        </form>

        {ref && !found ? (
          <div className="mt-8 max-w-lg rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-5 text-[13px] leading-relaxed text-amber-100/70">
            No order found for <span className="font-mono">{ref}</span>. Check the reference, or message our team on WhatsApp and
            we will locate it.
          </div>
        ) : null}

        {found ? (
          <div className="mt-8 max-w-2xl space-y-4">
            <div className="surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-ivory/35">Reference</p>
                  <p className="mt-1 font-mono text-[15px] text-ivory">{found.order.reference}</p>
                  <p className="mt-1 text-[11.5px] text-ivory/35">
                    Placed {formatDate(found.order.createdAt)} · {found.order.city}, {found.order.countryCode}
                  </p>
                </div>
                <Badge variant={found.order.status === "delivered" ? "success" : found.order.status === "cancelled" ? "danger" : "gold"}>
                  {ORDER_STATUS_LABELS[found.order.status] ?? found.order.status}
                </Badge>
              </div>

              <ol className="mt-6 space-y-4">
                {STAGES.map((stage, index) => {
                  const currentIndex = STAGES.indexOf(found.order.status as (typeof STAGES)[number]);
                  const complete = currentIndex >= index;
                  return (
                    <li key={stage} className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 grid size-5 place-items-center rounded-full border text-[9px] ${
                          complete ? "border-champagne bg-champagne text-ink" : "border-white/20 text-ivory/30"
                        }`}
                      >
                        {complete ? "✓" : index + 1}
                      </span>
                      <div>
                        <p className={`text-[13px] ${complete ? "text-ivory" : "text-ivory/40"}`}>{ORDER_STATUS_LABELS[stage]}</p>
                        {stage === found.order.status && found.order.trackingNote ? (
                          <p className="mt-0.5 text-[11.5px] text-champagne/80">{found.order.trackingNote}</p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-6 space-y-2 border-t border-white/8 pt-4">
                {found.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-[12.5px]">
                    <span className="text-ivory/60">
                      {item.productSnapshot.name} · {item.variantSnapshot.storage} · {item.variantSnapshot.color} × {item.quantity}
                    </span>
                    <span className="text-ivory/40">
                      {formatMoney(item.unitPriceLocal * item.quantity, found.order.currency)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-white/8 pt-3 text-[13.5px]">
                  <span className="text-ivory/50">Total</span>
                  <span className="text-ivory">{formatMoney(found.order.totalLocal, found.order.currency)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="primary" className="flex-1">
                <a href={`/api/orders/${found.order.reference}/invoice`} target="_blank" rel="noopener noreferrer">
                  Pro-forma invoice (PDF)
                </a>
              </Button>
              <Button asChild variant="whatsapp" className="flex-1">
                <a href={`${COMPANY.whatsappBase}?text=${encodeURIComponent(`Hello MAHANDI, following up on ${found.order.reference}.`)}`} target="_blank" rel="noopener noreferrer">
                  Ask about this order
                </a>
              </Button>
              <Button asChild variant="outline" className="flex-1">
                <a href={COMPANY.callUrl}>Call {COMPANY.phoneDisplay}</a>
              </Button>
            </div>
          </div>
        ) : null}

        {!ref ? (
          <div className="mt-10 grid max-w-2xl gap-3 sm:grid-cols-2">
            {[
              { title: "Lost your reference?", copy: "Message our team with your name and phone number and we will retrieve it.", href: "/account/orders", cta: "Open my account" },
              { title: "Have an account?", copy: "All order intents, trade-ins and messages live in your dashboard.", href: "/login", cta: "Sign in" }
            ].map((item) => (
              <div key={item.title} className="surface p-5">
                <p className="text-[13px] text-ivory">{item.title}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-ivory/40">{item.copy}</p>
                <Link href={item.href} className="mt-3 inline-block text-[12px] text-champagne hover:text-champagne-light">
                  {item.cta}
                </Link>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}