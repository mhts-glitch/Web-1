/**
 * Browser helpers for online payments, kept free of the Privy SDK so the card
 * checkout and the /pay page load fast.
 */

const storageKey = (reference: string) => `mts-usdc-${reference}`;

/** What this browser keeps to finish paying after a reload (see /pay/[reference]). */
export type SavedPayment = { token?: string; txHash?: string; email?: string; card?: boolean; method?: "card" | "usdc"; test?: boolean };

export function readSavedPayment(reference: string): SavedPayment {
  try {
    return JSON.parse(localStorage.getItem(storageKey(reference)) ?? "{}");
  } catch {
    return {};
  }
}

export function savePayment(reference: string, values: SavedPayment) {
  try {
    const next = { ...readSavedPayment(reference), ...Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) };
    localStorage.setItem(storageKey(reference), JSON.stringify(next));
  } catch {
    // Private mode: the payment still works in this tab.
  }
}

/** Asks the server for the order's Stripe payment page. Throws a message the buyer can act on, and reports it to the team. */
export async function openStripeCheckout(reference: string, email: string): Promise<string> {
  try {
    const response = await fetch("/api/payments/stripe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", reference, email, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
    });
    const data = (await response.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
    if (!data?.ok || !data.url) throw new Error(data?.error ?? "Online payment is unavailable right now.");
    savePayment(reference, { email, card: true, method: "card" });
    return data.url;
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message : String(failure);
    reportPaymentEvent({ reference, method: "card", stage: "checkout", outcome: "failed", provider: "stripe", reason });
    throw new Error(reason);
  }
}

/** Tells the team about a failed or cancelled step (Admin → Payments, inbox and WhatsApp alerts). */
export function reportPaymentEvent(event: {
  reference: string;
  method: "usdc" | "card";
  stage: "login" | "funding" | "send" | "verify" | "checkout" | "recovery";
  outcome: "started" | "failed" | "cancelled";
  provider?: string;
  paymentMethod?: string;
  reason?: string;
}) {
  void fetch("/api/payments/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...event, reason: event.reason?.slice(0, 400) }),
    keepalive: true
  }).catch(() => undefined);
}
