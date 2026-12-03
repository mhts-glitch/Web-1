import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { closePostgresClient, createPostgresClient, getPostgresConnectionString } from "./postgres";

const DIR = path.join(process.cwd(), "supabase", "migrations");
/** Before the ledger existed, migrations 0001–0007 were applied by hand. */
const BASELINE = /^000[1-7]_/;
/** Objects whose presence proves a migration already ran, for databases set up before the ledger. */
const FINGERPRINT: Record<string, string> = {
  "0008_promotions_admin.sql": "select to_regclass('public.promotions') is not null as ok",
  "0009_spin_wheel.sql": "select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'spin_used_at') as ok"
};

export type MigrationStatus = { name: string; applied: boolean; appliedAt: string | null; inferred: boolean };

export async function listMigrationFiles(): Promise<string[]> {
  try {
    return (await readdir(DIR)).filter((file) => /^\d{4}_.+\.sql$/.test(file)).sort();
  } catch {
    return [];
  }
}

export async function getMigrationStatus(): Promise<{ connected: boolean; error: string | null; migrations: MigrationStatus[] }> {
  const files = await listMigrationFiles();
  const connectionString = getPostgresConnectionString();
  if (!connectionString) {
    return { connected: false, error: "POSTGRES_URL is not set on this deployment", migrations: files.map((name) => ({ name, applied: false, appliedAt: null, inferred: false })) };
  }
  const client = createPostgresClient(connectionString);
  try {
    await client.connect();
    const ledgerExists = (await client.query<{ ok: boolean }>("select to_regclass('public.app_migrations') is not null as ok")).rows[0]?.ok;
    const ledger = new Map<string, string>();
    if (ledgerExists) {
      const rows = await client.query<{ name: string; applied_at: Date }>("select name, applied_at from public.app_migrations");
      rows.rows.forEach((row) => ledger.set(row.name, row.applied_at.toISOString()));
    }
    const hasProfiles = (await client.query<{ ok: boolean }>("select to_regclass('public.profiles') is not null as ok")).rows[0]?.ok;

    const migrations: MigrationStatus[] = [];
    for (const name of files) {
      if (ledger.has(name)) {
        migrations.push({ name, applied: true, appliedAt: ledger.get(name) ?? null, inferred: false });
        continue;
      }
      let inferred = false;
      if (BASELINE.test(name) && hasProfiles) inferred = true;
      else if (FINGERPRINT[name]) inferred = Boolean((await client.query<{ ok: boolean }>(FINGERPRINT[name]!)).rows[0]?.ok);
      migrations.push({ name, applied: inferred, appliedAt: null, inferred });
    }
    return { connected: true, error: null, migrations };
  } catch (error) {
    return { connected: false, error: error instanceof Error ? error.message : "Could not connect", migrations: files.map((name) => ({ name, applied: false, appliedAt: null, inferred: false })) };
  } finally {
    await closePostgresClient(client);
  }
}

/**
 * Runs one migration file inside a transaction and records it in the ledger.
 * The file name must be one of the bundled files, never free text.
 */
export async function applyMigration(name: string): Promise<{ ok: boolean; error: string | null; ms: number }> {
  const files = await listMigrationFiles();
  if (!files.includes(name)) return { ok: false, error: "Unknown migration", ms: 0 };
  const connectionString = getPostgresConnectionString();
  if (!connectionString) return { ok: false, error: "POSTGRES_URL is not set on this deployment", ms: 0 };

  const sql = await readFile(path.join(DIR, name), "utf8");
  const started = Date.now();
  const client = createPostgresClient(connectionString);
  try {
    await client.connect();
    await client.query("begin");
    await client.query(sql);
    await client.query("create table if not exists public.app_migrations (name text primary key, applied_at timestamptz not null default now())");
    await client.query("alter table public.app_migrations enable row level security");
    await client.query("insert into public.app_migrations (name) values ($1) on conflict (name) do update set applied_at = now()", [name]);
    await client.query("commit");
    // Ask PostgREST to see new tables and columns straight away.
    await client.query("notify pgrst, 'reload schema'").catch(() => undefined);
    return { ok: true, error: null, ms: Date.now() - started };
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    return { ok: false, error: error instanceof Error ? error.message : "Migration failed", ms: Date.now() - started };
  } finally {
    await closePostgresClient(client);
  }
}
