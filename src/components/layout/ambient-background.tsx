"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { usePromotions } from "@/store/promotions";

/** Deterministic pseudo-random so flakes are stable between renders. */
function seeded(index: number, salt: number) {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Gold snow drifting behind the whole site while a festive-themed offer is
 * live. It switches itself off when the sale ends (or is paused in the
 * admin), with no deploy needed.
 */
function FestiveSnow() {
  const [mounted, setMounted] = useState(false);
  const [count, setCount] = useState(26);
  useEffect(() => {
    setMounted(true);
    setCount(window.innerWidth < 640 ? 16 : 34);
  }, []);
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        left: seeded(index, 1) * 100,
        size: 2 + seeded(index, 2) * 4,
        duration: 14 + seeded(index, 3) * 16,
        delay: -seeded(index, 4) * 30,
        drift: (seeded(index, 5) - 0.5) * 160
      })),
    [count]
  );
  if (!mounted) return null;
  return (
    <div className="ambient-snow">
      {flakes.map((flake, index) => (
        <span
          key={index}
          className="snowflake snowflake-ambient"
          style={
            {
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              "--drift": `${flake.drift}px`
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/**
 * Site-wide living background: three slow aurora fields in the brand golds,
 * a faint grid that fades out from the top, film grain, and (on devices with
 * a fine pointer) a soft spotlight that follows the cursor.
 *
 * Pure CSS transforms on a fixed layer behind everything — no canvas, no
 * per-frame JavaScript except the throttled pointer variable — so it stays
 * smooth on mid-range phones. Reduced motion freezes it.
 */
export function AmbientBackground() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { live } = usePromotions();
  const pathname = usePathname();
  const festive = !pathname.startsWith("/admin") && live.some((promotion) => promotion.theme === "festive");

  useEffect(() => {
    if (reduce) return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (!fine) return;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        ref.current?.style.setProperty("--spot-x", `${event.clientX}px`);
        ref.current?.style.setProperty("--spot-y", `${event.clientY}px`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, [reduce]);

  return (
    <div ref={ref} aria-hidden className="ambient-bg pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="aurora aurora-a" />
      <div className="aurora aurora-b" />
      <div className="aurora aurora-c" />
      <div className="ambient-grid" />
      <div className="ambient-spot" />
      <div className="ambient-grain" />
      {festive && !reduce ? <FestiveSnow /> : null}
    </div>
  );
}
