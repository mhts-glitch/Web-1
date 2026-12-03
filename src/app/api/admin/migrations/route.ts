import { NextResponse } from "next/server";
import { Client } from "pg";
import { authorizeOpsRequest } from "@/lib/ops-auth";
import { applyMigrations } from "@/lib/migrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * One-off maintenance: applies supabase/migrations/*.sql to the connected
 * database. Each file runs in its own transaction and every file is
 * re-runnable, so a repeated call is a no-op.
 *
 * Guarded by CRON_SECRET. Intended to be removed once the production schema is
 * in place — a deployment should not keep a DDL endpoint around.
 */
export async function GET(request: Request) {
  if (!authorizeOpsRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized. Pass ?key=CRON_SECRET or an Authorization Bearer header." },
      { status: 401 }
    );
  }

  const connectionString = process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    return NextResponse.json(
      { ok: false, error: "No Postgres connection string. Connect the Supabase integration or set POSTGRES_URL_NON_POOLING." },
      { status: 500 }
    );
  }

  const only = new URL(request.url)
    .searchParams.get("only")
    ?.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const client = new Client({
    connectionString,
    ssl: connectionString.includes("sslmode=disable") ? undefined : { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    const results = await applyMigrations(client, { only });
    return NextResponse.json(
      { ok: results.every((result) => result.status === "applied"), results },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}
