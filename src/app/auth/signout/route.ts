import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Server-side sign-out. Clears the Supabase session cookies on the response,
 * so it works even when JavaScript has not loaded (plain <form method="post">).
 */
export async function POST(request: NextRequest) {
  const supabase = await getSupabaseServerClient();
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/?signed_out=1", request.url), { status: 303 });
}
