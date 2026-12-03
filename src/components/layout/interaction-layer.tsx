"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { motion, useScroll, useSpring } from "framer-motion";
import { hasFinePointer, notifyRouteChange, prefersReducedMotion } from "@/lib/motion-fx";
import { useBackgrounds } from "@/components/backgrounds/use-backgrounds";

/**
 * Site-wide micro-interactions, wired once with delegated listeners so no
 * component has to opt in beyond a class or data attribute:
 *  - `.ripple-host`      → ink ripple where it was pressed (every <Button>)
 *  - `[data-magnetic]`   → element leans toward the cursor (desktop only)
 *  - scroll progress line under the header
 *  - route-change notifications for shared-element transitions
 *  - a diagonal light sweep across each page section as it scrolls into view
 */
export function InteractionLayer() {
  const pathname = usePathname();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.3 });

  const { lightSweep } = useBackgrounds();

  useEffect(() => {
    notifyRouteChange(pathname);
  }, [pathname]);

  useEffect(() => {
    if (!lightSweep || prefersReducedMotion() || pathname.startsWith("/admin")) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const section = entry.target as HTMLElement;
          observer.unobserve(section);
          section.classList.add("sweep-run");
        });
      },
      { threshold: 0.25 }
    );
    // Wait a frame so the new page's sections are in the DOM.
    const frame = requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>("main section").forEach((section) => {
        if (section.classList.contains("sweep-host")) return;
        // Leave sections that already use ::after for their own design.
        if (getComputedStyle(section, "::after").content !== "none") return;
        if (getComputedStyle(section).position === "static") section.style.position = "relative";
        section.classList.add("sweep-host");
        observer.observe(section);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [lightSweep, pathname]);

  useEffect(() => {
    if (prefersReducedMotion()) return;

    function onPointerDown(event: PointerEvent) {
      const host = (event.target as Element | null)?.closest<HTMLElement>(".ripple-host");
      if (!host || host.matches(":disabled")) return;
      const rect = host.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2.2;
      const ripple = document.createElement("span");
      ripple.className = "ripple-ink";
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
      host.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 700);
    }

    let active: HTMLElement | null = null;
    function release(element: HTMLElement | null) {
      if (!element) return;
      element.style.transform = "";
      element.style.removeProperty("--mag-x");
    }
    function onPointerMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const target = (event.target as Element | null)?.closest<HTMLElement>("[data-magnetic]") ?? null;
      if (target !== active) {
        release(active);
        active = target;
      }
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const strength = Number(target.dataset.magnetic) || 8;
      target.style.transform = `translate(${(dx * strength).toFixed(2)}px, ${(dy * strength * 0.6).toFixed(2)}px)`;
    }
    function onPointerLeaveWindow() {
      release(active);
      active = null;
    }

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    if (hasFinePointer()) {
      document.addEventListener("pointermove", onPointerMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onPointerLeaveWindow);
    }
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeaveWindow);
    };
  }, []);

  if (pathname.startsWith("/admin")) return null;

  return (
    <motion.div
      aria-hidden
      style={{ scaleX: progress }}
      className="scroll-progress pointer-events-none fixed inset-x-0 top-[calc(68px+var(--promo-h,0px))] z-[51] h-[2px] origin-left"
    />
  );
}
