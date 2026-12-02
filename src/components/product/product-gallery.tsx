"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { CatalogProduct } from "@/lib/types";

export function ProductGallery({ product }: { product: CatalogProduct }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 90, damping: 20 });
  const y = useSpring(pointerY, { stiffness: 90, damping: 20 });
  const rotateY = useTransform(x, [-1, 1], [-4, 4]);
  const rotateX = useTransform(y, [-1, 1], [3, -3]);
  const [activeIndex, setActiveIndex] = useState(0);
  const images = product.gallery.length > 1 ? product.gallery : [product.image, product.image];

  return (
    <div className="lg:sticky lg:top-24">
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
            src={images[activeIndex] ?? product.image}
            alt={`${product.name} in ${product.variants[0]?.color ?? "selected finish"}`}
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

      <div className="mt-3 grid grid-cols-4 gap-2">
        {[
          { label: "Finish", image: images[0] ?? product.image },
          { label: "Body", image: images[1] ?? images[0] ?? product.image }
        ].map((thumb, index) => (
          <button
            key={thumb.label}
            type="button"
            onClick={() => setActiveIndex(index)}
            aria-label={`View ${thumb.label}`}
            className={`relative aspect-square overflow-hidden rounded-xl border transition-colors ${
              activeIndex === index ? "border-champagne/60" : "border-white/10 hover:border-white/25"
            }`}
          >
            <Image src={thumb.image} alt="" fill sizes="90px" className="object-cover" />
          </button>
        ))}
        <div className="col-span-2 flex flex-col justify-center rounded-xl border border-white/8 bg-white/[0.02] px-4">
          <p className="text-[10px] uppercase tracking-[0.18em] text-ivory/30">Spec highlights</p>
          <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ivory/55">{product.highlights.join(" · ")}</p>
        </div>
      </div>
    </div>
  );
}