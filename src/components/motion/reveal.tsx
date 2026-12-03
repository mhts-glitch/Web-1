"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
  once = true
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  once?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once, margin: "-12% 0px -12% 0px" });
  const reduce = useReducedMotion();

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reduce ? undefined : { opacity: 0, y }}
      animate={inView || reduce ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.9, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Character-level masked reveal, adapted from the reference film's type treatment. */
export function SplitHeading({
  text,
  className,
  as: Tag = "h1",
  delay = 0
}: {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p";
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduce = useReducedMotion();
  const words = text.split(" ");

  const container: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.055, delayChildren: delay } }
  };
  const word: Variants = {
    hidden: { y: "112%", opacity: 0 },
    show: { y: "0%", opacity: 1, transition: { duration: 0.9, ease: EASE } }
  };

  return (
    <Tag className={cn(className)}>
      <motion.span
        ref={ref}
        variants={container}
        initial={reduce ? undefined : "hidden"}
        animate={inView || reduce ? "show" : "hidden"}
        className="flex flex-wrap"
        aria-label={text}
      >
        {words.map((item, index) => (
          <span key={`${item}-${index}`} className="mr-[0.26em] inline-block overflow-hidden pb-[0.06em]" aria-hidden>
            <motion.span variants={word} className="split-word inline-block will-change-transform">
              {item}
            </motion.span>
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}

export function MaskedMedia({
  children,
  className,
  delay = 0
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-8% 0px" });
  const reduce = useReducedMotion();

  return (
    <div ref={ref} className={cn("overflow-hidden", className)}>
      <motion.div
        initial={reduce ? undefined : { clipPath: "inset(14% 8% 14% 8% round 28px)", opacity: 0.25, scale: 1.04 }}
        animate={
          inView || reduce ? { clipPath: "inset(0% 0% 0% 0% round 28px)", opacity: 1, scale: 1 } : undefined
        }
        transition={{ duration: 1.25, delay, ease: EASE }}
        className="h-full w-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

export function Marquee({ items, className }: { items: string[]; className?: string }) {
  return (
    <div className={cn("relative flex overflow-hidden", className)}>
      <div className="flex min-w-full shrink-0 animate-marquee items-center gap-10">
        {[...items, ...items].map((item, index) => (
          <span key={`${item}-${index}`} className="flex items-center gap-10 whitespace-nowrap text-[12px] uppercase tracking-[0.24em] text-ivory/35">
            {item}
            <span className="size-1 rounded-full bg-champagne/50" />
          </span>
        ))}
      </div>
    </div>
  );
}