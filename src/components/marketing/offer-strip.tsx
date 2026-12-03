import { Truck, ShieldCheck, Gift } from "lucide-react";
import { LOGISTICS } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * The delivery + current-offer strip. Rendered under the header on key pages
 * so the free-courier and free-accessories promise is never more than a glance
 * away from a price.
 */
export function OfferStrip({ className, compact = false }: { className?: string; compact?: boolean }) {
  const items = [
    {
      icon: Truck,
      title: "Delivered within 24 hours",
      detail: `Same-day in Mombasa · all seven regional markets ${LOGISTICS.regionalWindowLabel}`
    },
    {
      icon: ShieldCheck,
      title: "Free express delivery",
      detail: LOGISTICS.courierLabel
    },
    {
      icon: Gift,
      title: "Free screen protector + back cover",
      detail: "Included with every device while the offer lasts"
    }
  ];

  return (
    <div className={cn("border-y border-white/8 bg-white/[0.02]", className)}>
      <div className="container-luxury grid gap-4 py-4 sm:grid-cols-3">
        {items.map((item) => (
          <div key={item.title} className="flex items-start gap-3">
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-champagne/25 bg-champagne/[0.07]">
              <item.icon className="size-3.5 text-champagne" />
            </span>
            <div className="min-w-0">
              <p className={cn("text-ivory", compact ? "text-[12px]" : "text-[12.5px] font-medium")}>{item.title}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ivory/40">{item.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
