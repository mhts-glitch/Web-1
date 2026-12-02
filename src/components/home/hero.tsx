"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ShieldCheck, Truck } from "lucide-react";
import { Marquee, SplitHeading } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { useRegion } from "@/store/region";

const TICKER = [
  "Apple Authorised Grade Devices",
  "Samsung Galaxy Flagships",
  "Nationwide & Regional Delivery",
  "Trade-In Accepted",
  "Installment Plans",
  "IMEI Verified"
];

export function Hero() {
  const { country, city } = useRegion();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const mediaY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const mediaScale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", "-24%"]);
  const fade = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  return (
    <section ref={ref} className="relative min-h-[100svh] overflow-hidden pt-[68px]">
      <motion.div
        style={reduce ? undefined : { y: mediaY, scale: mediaScale }}
        className="absolute inset-0 will-change-transform"
      >
        <Image
          src="/images/hero-duo.webp"
          alt="iPhone 16 Pro Max in Desert Titanium and Samsung Galaxy S25 Ultra in Titanium on a stone plinth"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[68%_center] sm:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/50" />
      </motion.div>

      <motion.div style={reduce ? undefined : { y: textY, opacity: fade }} className="relative container-luxury flex min-h-[calc(100svh-68px)] flex-col justify-center pb-24 pt-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15 }}
          className="mb-7 inline-flex w-fit items-center gap-2.5 rounded-full border border-white/12 bg-white/[0.03] px-3.5 py-1.5 backdrop-blur-md"
        >
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
          <span className="text-[11px] tracking-[0.14em] text-ivory/60">
            Delivering to <span className="text-ivory">{city || country.name}</span> · {country.currency}
          </span>
        </motion.div>

        <SplitHeading
          text="The flagship,"
          className="display text-[clamp(3.2rem,9.6vw,7.6rem)] text-ivory"
        />
        <SplitHeading
          text="delivered personally."
          className="display -mt-2 text-[clamp(3.2rem,9.6vw,7.6rem)] gold-text"
          delay={0.25}
        />

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.75 }}
          className="mt-7 max-w-md text-balance text-[15px] leading-relaxed text-ivory/60"
        >
          A curated collection of iPhone and Samsung Galaxy devices from Mombasa — inspected, IMEI-verified, and
          delivered to your door across East and Southern Africa.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.9 }}
          className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <Button asChild size="lg" variant="primary" className="group">
            <Link href="/shop">
              Explore the collection
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/trade-in">Value my trade-in</Link>
          </Button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.15 }}
          className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 text-[11.5px] text-ivory/40"
        >
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 text-champagne" /> IMEI & warranty certificate
          </span>
          <span className="flex items-center gap-2">
            <Truck className="size-3.5 text-champagne" /> {country.deliveryEta}
          </span>
          <span className="hidden items-center gap-2 sm:flex">
            <span className="size-1 rounded-full bg-ivory/25" /> Mombasa, Kenya
          </span>
        </motion.div>
      </motion.div>

      <div className="absolute inset-x-0 bottom-0 border-y border-white/8 bg-ink/60 py-3.5 backdrop-blur-md">
        <Marquee items={TICKER} />
      </div>
    </section>
  );
}