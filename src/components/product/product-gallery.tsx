"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn } from "lucide-react";
import type { CatalogProduct } from "@/lib/types";
import { getColorImage } from "@/lib/data/catalog";
import { HERO_TRANSITION_NAME } from "@/lib/motion-fx";
import { cn } from "@/lib/utils";

/* ---------------- Full-screen viewer with pinch, double-tap and wheel zoom ---------------- */

function ZoomViewer({ src, alt, onClose, onPrev, onNext }: { src: string; alt: string; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const pan = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const lastTap = useRef(0);

  const clampScale = (value: number) => Math.min(4, Math.max(1, value));
  const reset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(reset, [src, reset]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onPrev?.();
      if (event.key === "ArrowRight") onNext?.();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, onPrev, onNext]);

  function distance() {
    const [a, b] = Array.from(pointers.current.values());
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${alt} — zoom view`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] bg-ink/97 backdrop-blur-xl"
    >
      <div
        className="absolute inset-0 touch-none select-none overflow-hidden"
        onWheel={(event) => setScale((value) => clampScale(value - event.deltaY * 0.0025))}
        onPointerDown={(event) => {
          (event.target as Element).setPointerCapture?.(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pointers.current.size === 2) pinch.current = { distance: distance(), scale };
          else pan.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
        }}
        onPointerMove={(event) => {
          if (!pointers.current.has(event.pointerId)) return;
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pinch.current && pointers.current.size === 2) {
            setScale(clampScale((pinch.current.scale * distance()) / Math.max(1, pinch.current.distance)));
          } else if (pan.current && scale > 1) {
            setOffset({ x: pan.current.ox + event.clientX - pan.current.x, y: pan.current.oy + event.clientY - pan.current.y });
          }
        }}
        onPointerUp={(event) => {
          const started = pan.current;
          pointers.current.delete(event.pointerId);
          if (pointers.current.size < 2) pinch.current = null;
          if (pointers.current.size === 0) {
            pan.current = null;
            // Swipe to change image when not zoomed.
            if (started && scale === 1) {
              const dx = event.clientX - started.x;
              if (dx > 70) onPrev?.();
              else if (dx < -70) onNext?.();
            }
            const now = Date.now();
            if (started && Math.abs(event.clientX - started.x) < 6 && now - lastTap.current < 300) {
              if (scale > 1) reset();
              else setScale(2.4);
            }
            lastTap.current = now;
            if (scale <= 1) setOffset({ x: 0, y: 0 });
          }
        }}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          pinch.current = null;
          pan.current = null;
        }}
      >
        <div
          className="absolute inset-0 transition-transform duration-150 ease-out"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        >
          <Image src={src} alt={alt} fill sizes="100vw" className="object-contain" priority />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4">
        <span className="rounded-full border border-white/12 bg-ink/60 px-3 py-1.5 text-[11px] text-ivory/60">
          {scale > 1 ? `${scale.toFixed(1)}×` : "Pinch, double-tap or scroll to zoom"}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close zoom view"
          className="pointer-events-auto grid size-11 place-items-center rounded-full border border-white/15 bg-ink/70 text-ivory"
        >
          <X className="size-5" />
        </button>
      </div>
      {onPrev ? (
        <button type="button" onClick={onPrev} aria-label="Previous finish" className="absolute left-3 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-ink/70 text-ivory sm:grid">
          <ChevronLeft className="size-5" />
        </button>
      ) : null}
      {onNext ? (
        <button type="button" onClick={onNext} aria-label="Next finish" className="absolute right-3 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-ink/70 text-ivory sm:grid">
          <ChevronRight className="size-5" />
        </button>
      ) : null}
    </motion.div>
  );
}

/* ---------------- Gallery ---------------- */

export function ProductGallery({
  product,
  color,
  onColorChange
}: {
  product: CatalogProduct;
  /** Selected finish name. The main studio shot follows it. */
  color?: string;
  /** Swiping or tapping a thumbnail selects that finish everywhere on the page. */
  onColorChange?: (color: string) => void;
}) {
  const reduce = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 90, damping: 20 });
  const y = useSpring(pointerY, { stiffness: 90, damping: 20 });
  const rotateY = useTransform(x, [-1, 1], [-4, 4]);
  const rotateX = useTransform(y, [-1, 1], [3, -3]);
  const [zoom, setZoom] = useState(false);
  const [direction, setDirection] = useState(0);

  const finishes = useMemo(
    () => (product.colors.length > 0 ? product.colors : [{ name: "", hex: "#888", image: product.image }]),
    [product.colors, product.image]
  );
  const selected = color ?? finishes[0]?.name ?? "";
  const currentIndex = Math.max(0, finishes.findIndex((entry) => entry.name === selected));
  const current = finishes[currentIndex];
  const mainImage = getColorImage(product, selected) ?? product.image;

  const go = useCallback(
    (step: number) => {
      if (finishes.length < 2) return;
      const next = finishes[(currentIndex + step + finishes.length) % finishes.length];
      if (!next) return;
      setDirection(step);
      onColorChange?.(next.name);
    },
    [currentIndex, finishes, onColorChange]
  );

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -60 || info.velocity.x < -400) go(1);
    else if (info.offset.x > 60 || info.velocity.x > 400) go(-1);
  }

  return (
    <div className="lg:sticky lg:top-[calc(96px+var(--promo-h,0px))]">
      <div
        onPointerMove={(event) => {
          if (reduce || event.pointerType !== "mouse") return;
          const rect = event.currentTarget.getBoundingClientRect();
          pointerX.set(((event.clientX - rect.left) / rect.width) * 2 - 1);
          pointerY.set(((event.clientY - rect.top) / rect.height) * 2 - 1);
        }}
        onPointerLeave={() => {
          pointerX.set(0);
          pointerY.set(0);
        }}
        data-product-media=""
        className="group relative aspect-[4/5] overflow-hidden rounded-[28px] border border-white/8 bg-gradient-to-b from-white/[0.07] to-white/[0.01]"
        style={{ perspective: 1200, viewTransitionName: HERO_TRANSITION_NAME } as React.CSSProperties}
      >
        {/* Ambient glow tinted by the selected finish */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/3 size-[70%] -translate-x-1/2 rounded-full opacity-30 blur-[90px] transition-colors duration-700"
          style={{ backgroundColor: current?.hex ?? "#c8ab74" }}
        />
        <motion.div
          drag={finishes.length > 1 ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          onDragEnd={onDragEnd}
          onTap={() => setZoom(true)}
          style={reduce ? undefined : { rotateX, rotateY }}
          className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
        >
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.div
              key={mainImage}
              custom={direction}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: direction >= 0 ? 60 : -60, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: direction >= 0 ? -60 : 60, scale: 0.97 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <Image
                src={mainImage}
                alt={`${product.name}${selected ? ` in ${selected}` : ""}`}
                fill
                priority
                draggable={false}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="pointer-events-none object-cover"
              />
            </motion.div>
          </AnimatePresence>
        </motion.div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-ink/60 to-transparent" />

        <div className="pointer-events-none absolute left-5 top-5 flex flex-col gap-1.5">
          <span className="rounded-full border border-white/15 bg-ink/50 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-ivory/70 backdrop-blur-md">
            {finishes.length > 1 ? `${currentIndex + 1} / ${finishes.length} · swipe finishes` : "Studio view"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setZoom(true)}
          aria-label="Open zoom view"
          className="absolute right-4 top-4 grid size-10 place-items-center rounded-full border border-white/15 bg-ink/55 text-ivory/80 backdrop-blur-md transition-colors hover:text-ivory"
        >
          <Expand className="size-4" />
        </button>

        {finishes.length > 1 ? (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous finish" className="absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-ink/55 text-ivory/80 opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100 sm:grid">
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next finish" className="absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-ink/55 text-ivory/80 opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100 sm:grid">
              <ChevronRight className="size-4" />
            </button>
            <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
              {finishes.map((entry, index) => (
                <span key={entry.name} className={cn("h-1.5 rounded-full transition-all duration-300", index === currentIndex ? "w-5 bg-champagne" : "w-1.5 bg-white/35")} />
              ))}
            </div>
          </>
        ) : null}
      </div>

      {finishes.length > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Finishes">
          {finishes.map((entry, index) => (
            <button
              key={entry.name}
              type="button"
              role="radio"
              aria-checked={index === currentIndex}
              aria-label={entry.name}
              onClick={() => {
                setDirection(index > currentIndex ? 1 : -1);
                onColorChange?.(entry.name);
              }}
              className={cn(
                "relative size-16 shrink-0 overflow-hidden rounded-2xl border transition-all duration-300",
                index === currentIndex ? "border-champagne shadow-[0_0_0_3px_rgba(200,171,116,0.18)]" : "border-white/10 opacity-60 hover:opacity-100"
              )}
            >
              <Image src={entry.image} alt="" fill sizes="64px" className="object-cover" />
              <span className="absolute bottom-1 right-1 size-3 rounded-full border border-white/50" style={{ backgroundColor: entry.hex }} />
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => setZoom(true)} className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 text-left transition-colors hover:border-champagne/30">
          <span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-ivory/30">Finish</span>
            <span className="mt-1 flex items-center gap-2 text-[12px] text-ivory/70">
              <span className="size-3 rounded-full border border-white/30" style={{ backgroundColor: current?.hex }} />
              {selected || "Selected finish"}
            </span>
          </span>
          <ZoomIn className="size-4 text-champagne" />
        </button>
        <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.18em] text-ivory/30">Spec highlights</p>
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ivory/55">{product.highlights.slice(0, 2).join(" · ")}</p>
        </div>
      </div>

      <AnimatePresence>
        {zoom ? (
          <ZoomViewer
            src={mainImage}
            alt={`${product.name}${selected ? ` in ${selected}` : ""}`}
            onClose={() => setZoom(false)}
            onPrev={finishes.length > 1 ? () => go(-1) : undefined}
            onNext={finishes.length > 1 ? () => go(1) : undefined}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
