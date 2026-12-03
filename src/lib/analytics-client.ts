"use client";

const SESSION_KEY = "mts-session-id";
const VISITOR_KEY = "mts-visitor-id";

/** Anonymous, first-party visitor id used only to count unique visitors. */
export function getVisitorId() {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

function deviceType() {
  const width = window.innerWidth;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (width < 768) return "mobile";
  if (touch && width < 1100) return "tablet";
  return "desktop";
}

/** Where the visit came from: utm_source, else the referring host (only external referrers). */
function source() {
  const params = new URLSearchParams(window.location.search);
  const utm = params.get("utm_source");
  if (utm) return utm.slice(0, 60);
  if (!document.referrer) return "direct";
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    return host === window.location.hostname.replace(/^www\./, "") ? "internal" : host;
  } catch {
    return "direct";
  }
}

export function getSessionId() {
  if (typeof window === "undefined") return "";
  let id = window.sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

type EventPayload = {
  name: string;
  path?: string;
  productSlug?: string;
  valueUsdCents?: number;
  metadata?: Record<string, unknown>;
};

export function track(event: EventPayload) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({
    ...event,
    path: event.path ?? window.location.pathname,
    sessionId: getSessionId(),
    metadata: {
      ...(event.metadata ?? {}),
      visitorId: getVisitorId(),
      device: deviceType(),
      ...(event.name === "page_view" ? { source: source() } : {})
    }
  });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch("/api/analytics", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } });
  } catch {
    // Analytics must never break the shopper's flow.
  }
}