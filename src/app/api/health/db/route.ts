import { NextResponse } from "next/server";
import { authorizeOpsRequest } from "@/lib/ops-auth";
import { hasSupabaseAdminConfig } from "@/lib/supabase/admin";
import { checkTables, describeProject, describeSecretKey, probeOrderWrite } from "@/lib/supabase/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Database readiness for the deployed app.
 *
 * Reports which tables exist, which key the server is using (name and shape
 * only), and — with `?write=1` — whether the real order insert succeeds. The
 * write probe creates one order and deletes it again.
 *
 * Guarded by CRON_SECRET: `Authorization: Bearer <secret>` or `?key=<secret>`.
 */
export async function GET(request: Request) {
  if (!authorizeOpsRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized. Pass ?key=CRON_SECRET or an Authorization Bearer header." },
      { status: 401 }
    );
  }

  const tables = await checkTables();
  const missing = tables.filter((entry) => !entry.ok).map((entry) => entry.table);
  const write = new URL(request.url).searchParams.get("write") === "1" ? await probeOrderWrite() : { attempted: false };
  const ok = hasSupabaseAdminConfig && missing.length === 0 && (!write.attempted || Boolean(write.ok));

  return NextResponse.json(
    {
      ok,
      configured: hasSupabaseAdminConfig,
      project: describeProject(),
      key: describeSecretKey(),
      missing,
      tables,
      write
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
