import type { ReactNode } from "react";
import { SplitHeading } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

export function PageHero({
  eyebrow,
  title,
  description,
  children,
  className
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("relative overflow-hidden border-b border-white/8 pb-14 pt-14 sm:pb-16 sm:pt-20", className)}>
      <div className="pointer-events-none absolute -top-24 right-0 size-[520px] rounded-full bg-champagne/[0.06] blur-[140px]" />
      <div className="container-luxury relative">
        <p className="eyebrow">{eyebrow}</p>
        <SplitHeading text={title} className="display mt-5 max-w-4xl text-balance text-[clamp(2.3rem,6vw,4.6rem)]" />
        {description ? (
          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ivory/55">{description}</p>
        ) : null}
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
    </section>
  );
}