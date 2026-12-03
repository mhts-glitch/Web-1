/**
 * Where Supabase is allowed to send people back to.
 *
 * Every confirmation, recovery and OAuth link lands on `/auth/callback`, which
 * exchanges the one-time code for a session and then forwards to `next`.
 * `next` arrives from a cookie or the query string, so it is untrusted: it must
 * resolve to a path on this origin, never to another site.
 *
 * Supabase matches its Redirect URLs allow-list against the **whole** URL,
 * query string included. `…/auth/callback?next=/account` therefore does not
 * match an allow-list entry of `…/auth/callback`, and Supabase silently falls
 * back to the project Site URL — which is why confirmation links used to end up
 * at `http://localhost:3000`. So the callback URL handed to Supabase never
 * carries a query string; the destination travels in a short-lived cookie.
 */

export const DEFAULT_NEXT = "/account";

export const NEXT_COOKIE = "mts-auth-next";
/** Ten minutes: long enough to open an email, short enough to be harmless. */
export const NEXT_COOKIE_MAX_AGE = 600;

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

/**
 * The callback URL to hand to Supabase for this origin. Deliberately free of
 * query parameters so it matches the allow-list entry exactly.
 */
export function authCallbackUrl(origin: string): string {
  return new URL("/auth/callback", origin).toString();
}

/** Stores the post-authentication destination for the callback to read. */
export function rememberNext(next: string | null | undefined, secure: boolean): void {
  if (typeof document === "undefined") return;
  const value = encodeURIComponent(safeNext(next));
  document.cookie = `${NEXT_COOKIE}=${value}; Path=/; Max-Age=${NEXT_COOKIE_MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Reads the stored destination from a cookie value, tolerating bad encoding. */
export function nextFromCookie(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
