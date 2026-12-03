"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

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
    </div>
  );
}
