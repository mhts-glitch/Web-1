import "server-only";
import { closePostgresClient, createPostgresClient, getPostgresConnectionString } from "@/lib/postgres";
import { REQUIRED_TABLES } from "./health";

export type PostgresTable = { table: string; rows: number };

export type PostgresIntrospection = {
  connected: boolean;
  tables: PostgresTable[];
  missing: string[];
  error: string | null;
};

/**
 * What the database itself holds, independent of the REST API.
 *
 * A table can exist and still be invisible to PostgREST when its schema cache
 * is stale, and a table can be missing from both. Comparing this with the API
 * check tells the two apart: missing here means the migration was never run;
 * present here but missing there means the API needs a schema reload.
 */
export async function introspectPostgres(): Promise<PostgresIntrospection> {
  const connectionString = getPostgresConnectionString();
  if (!connectionString) {
    return {
      connected: false,
      tables: [],
      missing: [...REQUIRED_TABLES],
      error: "No Postgres connection string is configured"
    };
  }

  const client = createPostgresClient(connectionString);
  try {
    await client.connect();
    const existing = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public'"
    );
    const names = new Set(existing.rows.map((row) => row.table_name));
    const present = REQUIRED_TABLES.filter((table) => names.has(table));
    const missing = REQUIRED_TABLES.filter((table) => !names.has(table));

    let tables: PostgresTable[] = [];
    if (present.length) {
      // Identifiers come from the constant list above, never from a request.
      const counts = await client.query<{ table: string; rows: string }>(
        present
          .map((table) => `select '${table}' as table, count(*)::text as rows from public."${table}"`)
          .join("\nunion all\n")
      );
      const byName = new Map(counts.rows.map((row) => [row.table, Number(row.rows)]));
      tables = present.map((table) => ({ table, rows: byName.get(table) ?? 0 }));
    }

    return { connected: true, tables, missing, error: null };
  } catch (error) {
    return {
      connected: false,
      tables: [],
      missing: [...REQUIRED_TABLES],
      error: error instanceof Error ? error.message : String(error)
    };
  } finally {
    await closePostgresClient(client);
  }
}
