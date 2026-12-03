/**
 * Where Supabase is allowed to send people back to.
 *
 * Every confirmation, recovery and OAuth link lands on `/auth/callback`, which
 * exchanges the one-time code for a session and then forwards to `next`.
 * `next` arrives from the query string, so it is untrusted: it must resolve to
 * a path on this origin, never to another site.
 */

export const DEFAULT_NEXT = "/account";

/** Returns a same-origin path, or the fallback when `value` points elsewhere. */
export function safeNext(value: string | null | undefined, fallback = DEFAULT_NEXT): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) return fallback;
  try {
    const url = new URL(trimmed, "https://mahandi.invalid");
    if (url.origin !== "https://mahandi.invalid") return fallback;
    if (url.pathname === "/login" || url.pathname === "/register") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** The callback URL to hand to Supabase for this origin. */
export function authCallbackUrl(origin: string, next?: string | null): string {
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("next", safeNext(next));
  return url.toString();
}
