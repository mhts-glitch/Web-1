"use client";

import { useEffect, useMemo, useState } from "react";
import { usePromotions } from "@/store/promotions";
import { defaultBackgrounds, type BackgroundConfig } from "@/lib/backgrounds";

/** The admin's background settings (defaults until they save any). */
export function useBackgrounds(): BackgroundConfig {
  const { config } = usePromotions();
  return useMemo(() => config.backgrounds ?? defaultBackgrounds(), [config.backgrounds]);
}

/**
 * True while an element is on screen and the tab is visible: canvases use it
 * to stop drawing (and stop using the GPU) whenever nobody can see them.
 */
export function useOnScreen(ref: React.RefObject<Element | null>, rootMargin = "120px") {
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { rootMargin });
    observer.observe(element);
    const onVisibility = () => setPageVisible(!document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [ref, rootMargin]);
  return visible && pageVisible;
}

export function isSmallScreen() {
  return typeof window !== "undefined" && window.innerWidth < 768;
}
