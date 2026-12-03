// @vitest-environment node
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { applyMigrations, listMigrationFiles } from "./migrations";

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
  return { db, client: { query: (sql: string) => db.exec(sql) } };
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

describe("applyMigrations", () => {
  it("applies every migration and leaves the database safe to re-run", async () => {
    const { db, client } = await createDatabase();
    const files = listMigrationFiles();

    const first = await applyMigrations(client);
    expect(first.map((entry) => entry.file)).toEqual(files);
    expect(first.every((entry) => entry.status === "applied")).toBe(true);
    const afterFirst = await counts(db);
    expect(afterFirst).toEqual({ countries: 8, currencies: 8, media: 16, reviews: 210, policies: 48 });

    // A second pass must change nothing — this is what makes a repair run safe
    // on a database that already has part of the schema.
    const second = await applyMigrations(client);
    expect(second.every((entry) => entry.status === "applied")).toBe(true);
    expect(await counts(db)).toEqual(afterFirst);
  }, 60_000);

  it("can apply a subset by file prefix", async () => {
    const { client } = await createDatabase();
    const results = await applyMigrations(client, { only: ["0001", "0002"] });
    expect(results.map((entry) => entry.file)).toEqual(["0001_init.sql", "0002_seed_reference.sql"]);
  }, 30_000);

  it("rolls back a failed file and stops before the files that depend on it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mahandi-migrations-"));
    writeFileSync(join(dir, "0001_ok.sql"), "create table if not exists widgets (id int);\n");
    writeFileSync(join(dir, "0002_bad.sql"), "create table widgets (id int);\n");
    writeFileSync(join(dir, "0003_never.sql"), "create table if not exists gadgets (id int);\n");

    const { db, client } = await createDatabase();
    const results = await applyMigrations(client, { dir });

    expect(results.map((entry) => [entry.file, entry.status])).toEqual([
      ["0001_ok.sql", "applied"],
      ["0002_bad.sql", "failed"]
    ]);
    expect(results[1]?.error).toMatch(/already exists/);
    const gadgets = await db.query<{ name: string | null }>("select to_regclass('public.gadgets') as name");
    expect(gadgets.rows[0]?.name).toBeNull();
  }, 30_000);
});
