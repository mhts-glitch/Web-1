"use client";

import { useEffect, useRef } from "react";

const LAYERS = [
  { className: "depth-layer depth-far", speed: 0.06, tile: 900 },
  { className: "depth-layer depth-mid", speed: 0.16, tile: 1100 },
  { className: "depth-layer depth-near", speed: 0.3, tile: 700 }
];

/**
 * Three faint layers (rings, lens flares, circuit outlines) that move at
 * different speeds as the page scrolls. Each layer is a repeating tile one
 * tile taller than the screen, moved with a composited transform and wrapped
 * with a modulo, so scrolling never repaints.
 */
export function ParallaxDepth() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      LAYERS.forEach((layer, index) => {
        const element = refs.current[index];
        if (element) element.style.transform = `translate3d(0, ${-((y * layer.speed) % layer.tile)}px, 0)`;
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return (
    <>
      {LAYERS.map((layer, index) => (
        <div
          key={layer.className}
          ref={(element) => {
            refs.current[index] = element;
          }}
          className={layer.className}
          style={{ height: `calc(100% + ${layer.tile}px)` }}
        />
      ))}
    </>
  );
}
