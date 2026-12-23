// @vitest-environment node
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");

type MigrationResult = { file: string; status: "applied" | "failed"; error?: string };

/**
 * One transaction per file, in order: a file that fails rolls back completely
 * and stops the run, because later files depend on earlier ones.
 */
async function applyMigrations(db: PGlite, dir = MIGRATIONS_DIR, only?: string[]): Promise<MigrationResult[]> {
  const files = readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .filter((file) => !only?.length || only.some((prefix) => file.startsWith(prefix)))
    .sort();

  const results: MigrationResult[] = [];
  for (const file of files) {
    const sql = readFileSync(join(dir, file), "utf8");
    try {
      await db.exec("begin");
      await db.exec(sql);
      await db.exec("commit");
      results.push({ file, status: "applied" });
    } catch (error) {
      await db.exec("rollback").catch(() => undefined);
      results.push({ file, status: "failed", error: error instanceof Error ? error.message : String(error) });
      break;
    }
  }
  return results;
}

async function createDatabase() {
  const db = new PGlite();
  // Supabase provides these; the in-process database does not.
  await db.exec(`
    create schema if not exists auth;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text,
      raw_user_meta_data jsonb default '{}'::jsonb
    );
    create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  `);
  return db;
}

async function counts(db: PGlite) {
  const result = await db.query(`
    select
      (select count(*) from countries)::int as countries,
      (select count(*) from currencies)::int as currencies,
      (select count(*) from product_media)::int as media,
      (select count(*) from reviews where status = 'published')::int as reviews,
      (select count(*) from pg_policies where schemaname = 'public')::int as policies
  `);
  return result.rows[0];
}

describe("migrations", () => {
  it("are safe to apply twice", async () => {
    // The production database was repaired by applying the whole set to a
    // project that already had part of it. A second pass must change nothing.
    const db = await createDatabase();
    const files = readdirSync(MIGRATIONS_DIR).filter((file) => file.endsWith(".sql")).sort();

    const first = await applyMigrations(db);
    expect(first.map((entry) => entry.file)).toEqual(files);
    expect(first.every((entry) => entry.status === "applied")).toBe(true);
    const afterFirst = await counts(db);
    expect(afterFirst).toEqual({ countries: 8, currencies: 8, media: 16, reviews: 207, policies: 51 });

    const second = await applyMigrations(db);
    expect(second.every((entry) => entry.status === "applied")).toBe(true);
    expect(await counts(db)).toEqual(afterFirst);
  }, 60_000);

  it("0014 deletes reviews that did not come from the form and keeps customers' ones", async () => {
    const db = await createDatabase();
    await applyMigrations(db);
    await db.exec(`
      delete from public.app_migrations;
      insert into public.app_migrations (name) values ('0005_old.sql'), ('0007_old.sql'), ('0013_stripe_payments.sql'), ('0014_old.sql');
      insert into reviews (customer_name, country, rating, title, body, status, email, order_reference) values
        ('No contact, hidden', 'Kenya', 5, 't', 'b', 'rejected', null, null),
        ('No contact, public', 'Kenya', 5, 't', 'b', 'published', null, null),
        ('Waiting', 'Kenya', 5, 't', 'b', 'pending', null, null),
        ('Has email', 'Kenya', 2, 't', 'b', 'published', 'a@example.com', null),
        ('Has reference', 'Kenya', 4, 't', 'b', 'rejected', null, 'MTS-1');
    `);
    const results = await applyMigrations(db, MIGRATIONS_DIR, ["0014"]);
    expect(results.map((entry) => entry.status)).toEqual(["applied"]);
    const left = await db.query<{ customer_name: string }>("select customer_name from reviews order by customer_name");
    expect(left.rows.map((row) => row.customer_name)).toEqual(["Has email", "Has reference", "Waiting"]);
    const ledger = await db.query<{ name: string }>("select name from app_migrations");
    expect(ledger.rows.map((row) => row.name)).toEqual(["0013_stripe_payments.sql"]);
  }, 30_000);

  it("can be applied as a subset by file prefix", async () => {
    const db = await createDatabase();
    const results = await applyMigrations(db, MIGRATIONS_DIR, ["0001", "0002"]);
    expect(results.map((entry) => entry.file)).toEqual(["0001_init.sql", "0002_seed_reference.sql"]);
  }, 30_000);

  it("roll back a failed file and stop before the files that depend on it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mahandi-migrations-"));
    writeFileSync(join(dir, "0001_ok.sql"), "create table if not exists widgets (id int);\n");
    writeFileSync(join(dir, "0002_bad.sql"), "create table widgets (id int);\n");
    writeFileSync(join(dir, "0003_never.sql"), "create table if not exists gadgets (id int);\n");

    const db = await createDatabase();
    const results = await applyMigrations(db, dir);

    expect(results.map((entry) => [entry.file, entry.status])).toEqual([
      ["0001_ok.sql", "applied"],
      ["0002_bad.sql", "failed"]
    ]);
    expect(results[1]?.error).toMatch(/already exists/);
    const gadgets = await db.query<{ name: string | null }>("select to_regclass('public.gadgets') as name");
    expect(gadgets.rows[0]?.name).toBeNull();
  }, 30_000);
});
