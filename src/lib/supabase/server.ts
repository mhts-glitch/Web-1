import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { hasSupabasePublicConfig, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/lib/env";

export async function getSupabaseServerClient() {
  if (!hasSupabasePublicConfig) return null;

  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component render — safe to ignore, middleware refreshes sessions.
        }
      }
    }
  });
}

export function isServerSupabaseConfigured() {
  return hasSupabasePublicConfig;
}
