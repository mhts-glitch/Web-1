"use client";

const SESSION_KEY = "mts-session-id";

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
    sessionId: getSessionId()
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