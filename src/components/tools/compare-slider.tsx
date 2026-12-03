"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { MoveHorizontal } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";

/**
 * Before/after style slider: drag the handle (or use the arrow keys) to wipe
 * between the two devices, shown at the same scale on the same stage.
 */
export function CompareSlider({ left, right }: { left: CatalogProduct; right: CatalogProduct }) {
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  function moveTo(clientX: number) {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition(Math.min(96, Math.max(4, ((clientX - rect.left) / rect.width) * 100)));
  }

  return (
    <div className="surface mt-4 p-4 sm:p-5">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-ivory/40">
        <span className="truncate">{left.name}</span>
        <span className="hidden items-center gap-1.5 text-champagne/80 sm:flex">
          <MoveHorizontal className="size-3.5" /> Drag to compare
        </span>
        <span className="truncate text-right">{right.name}</span>
      </div>
      <div
        ref={stage}
        className="relative mt-3 aspect-[16/10] cursor-ew-resize touch-pan-y select-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-champagne/60 overflow-hidden rounded-2xl border border-white/8 bg-gradient-to-b from-white/[0.05] to-white/[0.01] sm:aspect-[16/8]"
        onPointerDown={(event) => {
          (event.target as Element).setPointerCapture?.(event.pointerId);
          setDragging(true);
          moveTo(event.clientX);
        }}
        onPointerMove={(event) => {
          if (dragging) moveTo(event.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <Image key={right.slug} src={right.image} alt={right.name} fill sizes="(max-width: 1024px) 100vw, 900px" className="pointer-events-none object-contain p-4" draggable={false} />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
          <div className="absolute inset-0 bg-graphite" />
          <Image key={left.slug} src={left.image} alt={left.name} fill sizes="(max-width: 1024px) 100vw, 900px" className="pointer-events-none object-contain p-4" draggable={false} />
        </div>

        <span className="pointer-events-none absolute left-3 top-3 rounded-full border border-white/15 bg-ink/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-ivory/70 backdrop-blur-md">A</span>
        <span className="pointer-events-none absolute right-3 top-3 rounded-full border border-white/15 bg-ink/60 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-ivory/70 backdrop-blur-md">B</span>

        <div className="pointer-events-none absolute inset-y-0" style={{ left: `${position}%` }}>
          <div className="absolute inset-y-0 -translate-x-1/2 w-[2px] bg-gradient-to-b from-transparent via-champagne to-transparent shadow-[0_0_14px_rgba(200,171,116,0.8)]" />
          <motion.div
            animate={{ scale: dragging ? 1.12 : 1 }}
            className="absolute top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-champagne/60 bg-ink/85 text-champagne shadow-luxury backdrop-blur-md"
          >
            <MoveHorizontal className="size-4" />
          </motion.div>
        </div>

        <input
          type="range"
          min={4}
          max={96}
          value={Math.round(position)}
          onChange={(event) => setPosition(Number(event.target.value))}
          aria-label={`Compare ${left.name} and ${right.name}`}
          className="peer sr-only"
        />
      </div>
    </div>
  );
}
