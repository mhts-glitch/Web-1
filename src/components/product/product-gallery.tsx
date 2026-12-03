"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { CatalogProduct } from "@/lib/types";
import { getColorImage } from "@/lib/data/catalog";

export function ProductGallery({
  product,
  color
}: {
  product: CatalogProduct;
  /** Selected finish name. When set, the main studio shot switches to that finish. */
  color?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 90, damping: 20 });
  const y = useSpring(pointerY, { stiffness: 90, damping: 20 });
  const rotateY = useTransform(x, [-1, 1], [-4, 4]);
  const rotateX = useTransform(y, [-1, 1], [3, -3]);
  const images = product.gallery.length > 0 ? product.gallery : [product.image];
  const selected = color ?? product.colors[0]?.name ?? "";
  const mainImage = getColorImage(product, selected) ?? images[0] ?? product.image;

  return (
    <div className="lg:sticky lg:top-[calc(96px+var(--promo-h,0px))]">
      <div
        ref={ref}
        onPointerMove={(event) => {
          if (reduce) return;
          const rect = event.currentTarget.getBoundingClientRect();
          pointerX.set(((event.clientX - rect.left) / rect.width) * 2 - 1);
          pointerY.set(((event.clientY - rect.top) / rect.height) * 2 - 1);
        }}
        onPointerLeave={() => {
          pointerX.set(0);
          pointerY.set(0);
        }}
        className="relative aspect-[4/5] overflow-hidden rounded-[28px] border border-white/8 bg-gradient-to-b from-white/[0.07] to-white/[0.01]"
        style={{ perspective: 1200 }}
      >
        <div className="pointer-events-none absolute -left-16 top-10 size-64 rounded-full bg-champagne/10 blur-[90px]" />
        <motion.div style={reduce ? undefined : { rotateX, rotateY }} className="absolute inset-0">
          <Image
            src={mainImage}
            alt={`${product.name} in ${selected ?? "selected finish"}`}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover transition-transform duration-700"
          />
        </motion.div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-ink/60 to-transparent" />
        <div className="absolute left-5 top-5 flex flex-col gap-1.5">
          <span className="rounded-full border border-white/15 bg-ink/50 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-ivory/70 backdrop-blur-md">
            360° studio view
          </span>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.18em] text-ivory/30">Finish</p>
          <p className="mt-1 text-[12px] text-ivory/70">{selected ?? "Selected finish"}</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.18em] text-ivory/30">Spec highlights</p>
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ivory/55">{product.highlights.slice(0, 2).join(" · ")}</p>
        </div>
      </div>
    </div>
  );
}
