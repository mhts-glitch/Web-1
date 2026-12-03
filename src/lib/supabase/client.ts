import { createBrowserClient } from "@supabase/ssr";
import { hasSupabasePublicConfig, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/lib/env";

let client: ReturnType<typeof createBrowserClient> | null = null;

export function getSupabaseBrowserClient() {
  if (!hasSupabasePublicConfig) return null;
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
  return client;
}

export const isSupabaseConfigured = hasSupabasePublicConfig;
