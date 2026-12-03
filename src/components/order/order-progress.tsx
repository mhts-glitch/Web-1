"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check, CreditCard, MessageCircle, PackageCheck, Truck } from "lucide-react";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const ORDER_STAGES = ["pending-contact", "awaiting-payment", "paid", "shipped", "delivered"] as const;

const META: Record<(typeof ORDER_STAGES)[number], { icon: typeof Check; hint: string }> = {
  "pending-contact": { icon: MessageCircle, hint: "Our team confirms your order on WhatsApp or by phone." },
  "awaiting-payment": { icon: CreditCard, hint: "You receive verified payment instructions." },
  paid: { icon: Check, hint: "Payment received — your device is inspected and sealed." },
  shipped: { icon: Truck, hint: "On its way with a courier tracking number." },
  delivered: { icon: PackageCheck, hint: "In your hands, with warranty certificate." }
};

/**
 * Animated order timeline: completed steps fill in gold, the current one
 * pulses, the rest wait. Used after checkout and on the tracking page.
 */
export function OrderProgress({ status, note, className }: { status: string; note?: string | null; className?: string }) {
  const reduce = useReducedMotion();
  const current = Math.max(0, ORDER_STAGES.indexOf(status as (typeof ORDER_STAGES)[number]));
  const cancelled = status === "cancelled";

  return (
    <ol className={cn("relative space-y-5", className)}>
      <span aria-hidden className="absolute bottom-3 left-[15px] top-3 w-px bg-white/10" />
      {!cancelled ? (
        <motion.span
          aria-hidden
          initial={{ scaleY: 0 }}
          animate={{ scaleY: current / (ORDER_STAGES.length - 1) }}
          transition={{ duration: reduce ? 0 : 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          className="absolute bottom-3 left-[15px] top-3 w-px origin-top bg-gradient-to-b from-champagne to-champagne-light"
        />
      ) : null}
      {ORDER_STAGES.map((stage, index) => {
        const done = !cancelled && index < current;
        const active = !cancelled && index === current;
        const Icon = META[stage].icon;
        return (
          <motion.li
            key={stage}
            initial={reduce ? false : { opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 + index * 0.12, duration: 0.45 }}
            className="relative flex items-start gap-3.5"
            aria-current={active ? "step" : undefined}
          >
            <span
              className={cn(
                "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border transition-colors",
                done && "border-champagne bg-champagne text-ink",
                active && "border-champagne bg-ink text-champagne",
                !done && !active && "border-white/15 bg-ink text-ivory/30"
              )}
            >
              {active && !reduce ? <span className="absolute inset-0 animate-ping rounded-full border border-champagne/60" /> : null}
              {done ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
            </span>
            <div className="pt-1">
              <p className={cn("text-[13px]", done || active ? "text-ivory" : "text-ivory/40")}>
                {ORDER_STATUS_LABELS[stage]}
                {active ? <span className="ml-2 text-[10.5px] uppercase tracking-[0.16em] text-champagne">Now</span> : null}
              </p>
              <p className="mt-0.5 text-[11.5px] text-ivory/35">{active && note ? <span className="text-champagne/80">{note}</span> : META[stage].hint}</p>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
