import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";
import { hasSupabaseAdminConfig, SUPABASE_SECRET_KEY } from "@/lib/env.server";

/**
 * Service-role client. Never import into a Client Component.
 * Used only for privileged operations after authorization has been verified.
 */
export function getSupabaseAdminClient() {
  if (!hasSupabaseAdminConfig) return null;
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "mahandi-admin" } }
  });
}

export { hasSupabaseAdminConfig };
