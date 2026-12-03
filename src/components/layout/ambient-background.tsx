"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { usePromotions } from "@/store/promotions";
import { activeSeasonalEffect, previewEffect } from "@/lib/backgrounds";
import { useBackgrounds } from "@/components/backgrounds/use-backgrounds";
import { Fireworks } from "@/components/backgrounds/fireworks";
import { CircuitTraces } from "@/components/backgrounds/circuit-traces";
import { ParallaxDepth } from "@/components/backgrounds/parallax-depth";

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
 * Site-wide living background, every layer switchable in the admin:
 * - aurora fields plus two slow "silk" ribbons of champagne light
 * - a cursor spotlight that reveals a fine gold grid (desktop only)
 * - film grain and a breathing vignette
 * - three parallax depth layers that move with scrolling
 * - one seasonal effect at a time: gold snow, fireworks or circuit traces,
 *   chosen by the admin schedule (or a festive sale / the tech pages)
 *
 * Everything sits on a fixed layer behind the page. CSS layers only animate
 * transforms and opacity; canvases pause in background tabs. Reduced motion
 * freezes it all.
 */
export function AmbientBackground() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { live } = usePromotions();
  const settings = useBackgrounds();
  const pathname = usePathname();
  const admin = pathname.startsWith("/admin");
  const [preview, setPreview] = useState<ReturnType<typeof previewEffect>>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [finePointer, setFinePointer] = useState(false);

  useEffect(() => {
    setPreview(previewEffect(window.location.search));
    setFinePointer(window.matchMedia("(pointer: fine)").matches);
    setNow(new Date());
    // Re-check the schedule every minute so effects start and stop on time.
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, [pathname]);

  const seasonal = useMemo(() => {
    if (!now || admin) return null;
    if (preview === "none") return null;
    if (preview) return preview;
    return activeSeasonalEffect(settings, {
      now,
      festiveSaleLive: live.some((promotion) => promotion.theme === "festive"),
      pathname
    });
  }, [admin, live, now, pathname, preview, settings]);

  useEffect(() => {
    if (reduce || !finePointer || !settings.spotlight) return;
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
  }, [reduce, finePointer, settings.spotlight]);

  return (
    <div ref={ref} aria-hidden data-seasonal={seasonal ?? undefined} className="ambient-bg pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {settings.aurora ? (
        <>
          <div className="aurora aurora-a" />
          <div className="aurora aurora-b" />
          <div className="aurora aurora-c" />
          <div className="silk silk-a" />
          <div className="silk silk-b" />
        </>
      ) : null}
      <div className="ambient-grid" />
      {settings.parallax && !reduce && !admin ? <ParallaxDepth /> : null}
      {settings.spotlight && finePointer ? (
        <>
          <div className="ambient-spot" />
          <div className="ambient-grid-reveal" />
        </>
      ) : null}
      {!reduce && seasonal === "snow" ? <FestiveSnow /> : null}
      {!reduce && seasonal === "fireworks" ? <Fireworks /> : null}
      {seasonal === "circuit" ? <CircuitTraces dense={pathname !== "/"} /> : null}
      {settings.grain ? (
        <>
          <div className="ambient-grain" />
          <div className="ambient-vignette" />
        </>
      ) : null}
    </div>
  );
}
