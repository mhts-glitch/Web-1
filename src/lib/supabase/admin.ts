import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. Never import into a Client Component.
 * Used only for privileged operations after authorization has been verified.
 */
export function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "mahandi-admin" } }
  });
}
