import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

/** The slice of a Postgres client this runner needs; node-postgres satisfies it. */
export type SqlClient = {
  query(sql: string): Promise<unknown>;
};

export type MigrationResult = {
  file: string;
  status: "applied" | "failed";
  durationMs: number;
  error?: string;
};

export const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");

export function listMigrationFiles(dir: string = MIGRATIONS_DIR, only?: string[]) {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .filter((file) => !only?.length || only.some((prefix) => file.startsWith(prefix)))
    .sort();
}

function describeError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "";
  return (code ? `${code}: ${message}` : message).slice(0, 400);
}

/**
 * Applies every migration, in order, one transaction per file. A file that
 * fails rolls back completely and stops the run, because later files depend on
 * earlier ones.
 *
 * Every migration is written to be re-runnable, so applying the whole set to a
 * database that is already up to date changes nothing.
 */
export async function applyMigrations(
  client: SqlClient,
  options: { dir?: string; only?: string[] } = {}
): Promise<MigrationResult[]> {
  const dir = options.dir ?? MIGRATIONS_DIR;
  const results: MigrationResult[] = [];

  for (const file of listMigrationFiles(dir, options.only)) {
    const started = Date.now();
    const sql = readFileSync(path.join(dir, file), "utf8");
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("commit");
      results.push({ file, status: "applied", durationMs: Date.now() - started });
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      results.push({ file, status: "failed", durationMs: Date.now() - started, error: describeError(error) });
      break;
    }
  }

  return results;
}
