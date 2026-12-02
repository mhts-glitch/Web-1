/**
 * Environment resolution.
 *
 * The Vercel Supabase integration injects a different set of names than the
 * classic Supabase dashboard copy-paste. Both are supported here so the app
 * boots correctly whichever path provisioned the project.
 *
 * Vercel integration provides:
 *   SUPABASE_URL, NEXT_PUBLIC_SUPABASE_URL,
 *   SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 *   SUPABASE_SECRET_KEY  (plus legacy ANON/SERVICE_ROLE keys while enabled)
 *
 * Manual setup provides:
 *   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 *
 * Every candidate below is written as a literal `process.env.X` reference
 * because Next.js inlines only statically analysable NEXT_PUBLIC_* accesses.
 */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";

/** Browser-safe key. Publishable key takes precedence over the legacy anon key. */
export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  "";

export const hasSupabasePublicConfig = Boolean(SUPABASE_URL && SUPABASE_PUBLIC_KEY);

/**
 * Reports which variable supplied the public config. Returns names only —
 * never key material — so it is safe to render in the admin console.
 */
export function describePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? "NEXT_PUBLIC_SUPABASE_URL"
    : process.env.SUPABASE_URL
      ? "SUPABASE_URL (server only)"
      : "missing";

  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ? "NEXT_PUBLIC_SUPABASE_ANON_KEY"
      : process.env.SUPABASE_PUBLISHABLE_KEY
        ? "SUPABASE_PUBLISHABLE_KEY (server only)"
        : process.env.SUPABASE_ANON_KEY
          ? "SUPABASE_ANON_KEY (server only)"
          : "missing";

  return { url, key };
}

