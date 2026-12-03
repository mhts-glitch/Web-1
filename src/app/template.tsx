"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion-fx";

/**
 * Re-mounts on every navigation: a short cross-fade between pages.
 * Opacity only — a transform here would break fixed and sticky children.
 * Skipped while a shared-element morph is running (it animates itself).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion() || document.documentElement.dataset.morphing) return;
    element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
  }, []);

  return (
    <div ref={ref} className="page-fade">
      {children}
    </div>
  );
}
