import "server-only";

/**
 * Privileged key resolution. Never import this module from a Client Component.
 * Supports the Vercel integration name (`SUPABASE_SECRET_KEY`) and the classic
 * dashboard name (`SUPABASE_SERVICE_ROLE_KEY`).
 */
export const SUPABASE_SECRET_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? "";

export const hasSupabaseAdminConfig = Boolean(
  (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL) && SUPABASE_SECRET_KEY
);

export function describeAdminKeySource() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) return "SUPABASE_SERVICE_ROLE_KEY";
  if (process.env.SUPABASE_SECRET_KEY) return "SUPABASE_SECRET_KEY";
  return "missing";
}

/** Detects the most common misconfiguration: a secret behind a public name. */
export function hasExposedSecretKey() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY);
}
