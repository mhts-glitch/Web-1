"use client";

import { useRef } from "react";
import { hasFinePointer } from "@/lib/motion-fx";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowRight, ShieldCheck, Truck } from "lucide-react";
import { Marquee, SplitHeading } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";
import { useRegion } from "@/store/region";
import { LiquidGold } from "@/components/backgrounds/liquid-gold";
import { useBackgrounds } from "@/components/backgrounds/use-backgrounds";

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
  const tiltX = useSpring(0, { stiffness: 70, damping: 18 });
  const tiltY = useSpring(0, { stiffness: 70, damping: 18 });
  const stageY = useTransform(scrollYProgress, [0, 1], ["0%", "12%"]);
  const { heroLiquid } = useBackgrounds();

  return (
    <section
      ref={ref}
      className="relative min-h-[100svh] overflow-hidden pt-[68px]"
      onPointerMove={(event) => {
        if (reduce || event.pointerType !== "mouse" || !hasFinePointer()) return;
        const rect = event.currentTarget.getBoundingClientRect();
        tiltY.set(((event.clientX - rect.left) / rect.width - 0.5) * 14);
        tiltX.set(-((event.clientY - rect.top) / rect.height - 0.5) * 10);
      }}
      onPointerLeave={() => {
        tiltX.set(0);
        tiltY.set(0);
      }}
    >
      {/* Phones & tablets: full-bleed studio shot behind the text */}
      <motion.div
        style={reduce ? undefined : { y: mediaY, scale: mediaScale }}
        className="absolute inset-0 will-change-transform lg:hidden"
      >
        <Image
          src="/images/hero-duo.webp"
          alt="iPhone 18 Pro Max and Samsung Galaxy S26 Ultra studio shot on a stone plinth"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[68%_center] sm:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/50" />
      </motion.div>

      {/* Molten gold: under the headline on desktop, a sheen over the photo on phones */}
      {heroLiquid ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-30 mix-blend-screen [mask-image:linear-gradient(to_bottom,#000_60%,transparent)] lg:opacity-60 lg:mix-blend-normal"
        >
          <LiquidGold />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-ink/75 via-ink/35 to-ink/10 lg:block" />
        </div>
      ) : null}

      {/* Desktop: the devices float on their own stage to the right of the headline */}
      <motion.div
        aria-hidden
        style={reduce ? undefined : { y: stageY, opacity: fade }}
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[54%] items-center justify-center lg:flex"
      >
        <div className="absolute left-1/2 top-1/2 size-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-champagne/[0.13] blur-[120px]" />
        <div className="absolute left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-champagne/10" />
        <div className="absolute left-1/2 top-1/2 size-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.04]" />
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 1.2, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
          style={reduce ? undefined : { rotateX: tiltX, rotateY: tiltY, transformPerspective: 1200 }}
          className="relative w-[min(640px,92%)]"
        >
          <div className={reduce ? "" : "hero-float"}>
            <div className="relative aspect-[1.12] w-full overflow-hidden [mask-image:radial-gradient(closest-side,#000_58%,transparent_100%)]">
              <Image
                src="/images/hero-duo.webp"
                alt=""
                fill
                priority
                sizes="(min-width: 1024px) 1400px, 0px"
                className="scale-[1.32] object-cover object-[27%_72%]"
              />
            </div>
          </div>
          <div className={`mx-auto -mt-6 h-6 w-[62%] rounded-[50%] bg-black/70 blur-xl ${reduce ? "" : "hero-shadow"}`} />
        </motion.div>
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
          className="display text-[clamp(3.2rem,9.6vw,7.6rem)] text-ivory lg:text-[clamp(3.6rem,6.4vw,6.6rem)]"
        />
        <SplitHeading
          text="delivered personally."
          className="display -mt-2 text-[clamp(3.2rem,9.6vw,7.6rem)] gold-text lg:max-w-[56%] lg:text-[clamp(3.6rem,6.4vw,6.6rem)]"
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
          <Button asChild size="lg" variant="primary" className="group" data-magnetic="10">
            <Link href="/shop">
              Explore the collection
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" data-magnetic="8">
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