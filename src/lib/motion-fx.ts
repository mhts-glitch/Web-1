"use client";

/**
 * Small, dependency-free motion helpers shared by the storefront.
 * Everything here is a no-op for visitors who prefer reduced motion.
 */

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function hasFinePointer() {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export const BAG_BUMP_EVENT = "mahandi:bag-bump";

/** The visible bag icon (header on desktop, tab bar on phones). */
function visibleBagTarget(): HTMLElement | null {
  const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-bag-target]"));
  return (
    targets.find((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    }) ?? null
  );
}

/**
 * Flies a thumbnail of the product from `source` into the bag icon, then
 * bumps the icon. Falls back to just the bump when motion is reduced.
 */
export function flyToBag(source: Element | null, imageSrc: string) {
  if (typeof window === "undefined") return;
  const target = visibleBagTarget();
  const done = () => window.dispatchEvent(new CustomEvent(BAG_BUMP_EVENT));
  if (!source || !target || prefersReducedMotion() || typeof document.body.animate !== "function") {
    done();
    return;
  }
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const size = Math.min(from.width, from.height, 220);
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + from.height / 2 - size / 2;
  const endX = to.left + to.width / 2 - size / 2;
  const endY = to.top + to.height / 2 - size / 2;
  const liftY = Math.min(startY, endY) - 120;

  const ghost = document.createElement("img");
  ghost.src = imageSrc;
  ghost.alt = "";
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed",
    left: "0px",
    top: "0px",
    width: `${size}px`,
    height: `${size}px`,
    objectFit: "cover",
    borderRadius: "28px",
    zIndex: "200",
    pointerEvents: "none",
    boxShadow: "0 30px 80px -20px rgba(201,169,110,0.7)"
  } satisfies Partial<CSSStyleDeclaration>);
  document.body.appendChild(ghost);

  const animation = ghost.animate(
    [
      { transform: `translate(${startX}px, ${startY}px) scale(1)`, opacity: 1, borderRadius: "28px" },
      {
        transform: `translate(${(startX + endX) / 2}px, ${liftY}px) scale(0.55) rotate(-8deg)`,
        opacity: 1,
        borderRadius: "40%",
        offset: 0.45
      },
      { transform: `translate(${endX}px, ${endY}px) scale(0.08) rotate(12deg)`, opacity: 0.4, borderRadius: "50%" }
    ],
    { duration: 820, easing: "cubic-bezier(0.55, 0, 0.3, 1)", fill: "forwards" }
  );
  animation.onfinish = () => {
    ghost.remove();
    done();
  };
  animation.oncancel = () => ghost.remove();
}

/* ---------- shared element (view transition) navigation ---------- */

type Listener = (pathname: string) => void;
const routeListeners = new Set<Listener>();

/** Called by <RouteChangeNotifier/> whenever the pathname changes. */
export function notifyRouteChange(pathname: string) {
  routeListeners.forEach((listener) => listener(pathname));
}

function waitForPath(pathname: string, timeout = 1600) {
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(finish, timeout);
    function finish() {
      window.clearTimeout(timer);
      routeListeners.delete(listener);
      // Rendering is paused inside a view-transition update, so rAF never
      // fires here: give React one task to commit the new page, then resolve.
      window.setTimeout(resolve, 30);
    }
    const listener: Listener = (next) => {
      if (next === pathname) finish();
    };
    routeListeners.add(listener);
  });
}

type DocumentWithTransitions = Document & {
  startViewTransition?: (update: () => Promise<void> | void) => { finished: Promise<void> };
};

export const HERO_TRANSITION_NAME = "product-hero";

/**
 * Navigates with a morph: the element carrying `view-transition-name:
 * product-hero` on this page grows into the one on the next page.
 * Browsers without the View Transitions API just navigate.
 */
export function navigateWithMorph(push: (href: string) => void, href: string, morphFrom: HTMLElement | null) {
  const doc = document as DocumentWithTransitions;
  if (!doc.startViewTransition || prefersReducedMotion() || !morphFrom) {
    push(href);
    return;
  }
  document.querySelectorAll<HTMLElement>("[data-morph-active]").forEach((element) => {
    element.style.viewTransitionName = "";
    element.removeAttribute("data-morph-active");
  });
  morphFrom.style.viewTransitionName = HERO_TRANSITION_NAME;
  morphFrom.setAttribute("data-morph-active", "");
  document.documentElement.dataset.morphing = "1";
  const pathname = href.split("?")[0] ?? href;
  try {
    const transition = doc.startViewTransition(async () => {
      morphFrom.style.viewTransitionName = "";
      morphFrom.removeAttribute("data-morph-active");
      push(href);
      await waitForPath(pathname);
    });
    transition.finished.finally(() => {
      delete document.documentElement.dataset.morphing;
    });
  } catch {
    delete document.documentElement.dataset.morphing;
    push(href);
  }
}
