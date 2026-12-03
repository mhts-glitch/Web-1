import "server-only";
import { Client } from "pg";

/** Direct database access, used only by operator tooling — never by a request path. */
export function getPostgresConnectionString(): string | null {
  return process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL ?? process.env.DATABASE_URL ?? null;
}

export function createPostgresClient(connectionString: string): Client {
  return new Client({
    connectionString,
    ssl: connectionString.includes("sslmode=disable") ? undefined : { rejectUnauthorized: false },
    connectionTimeoutMillis: 10_000,
    query_timeout: 30_000
  });
}

/** Closing a client that never connected is a no-op; never let it fail a response. */
export async function closePostgresClient(client: Client): Promise<void> {
  try {
    await Promise.race([client.end(), new Promise((resolve) => setTimeout(resolve, 2_000))]);
  } catch {
    // Already closed, or the socket died before the goodbye.
  }
}
