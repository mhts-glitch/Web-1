import "server-only";
import { Client } from "pg";

/** Direct database access, used only by operator tooling — never by a request path. */
export function getPostgresConnectionString(): string | null {
  return process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL ?? process.env.DATABASE_URL ?? null;
}

/**
 * The connection strings the Supabase integration injects carry
 * `sslmode=require`, which this driver treats as "verify the certificate".
 * The pooler's chain is not in Node's trust store, so the connection fails
 * before any query. `no-verify` keeps the connection encrypted — what
 * `require` promised — without failing on the chain.
 */
export function withTls(connectionString: string): string {
  if (/sslmode=disable/i.test(connectionString)) return connectionString;
  if (/sslmode=/i.test(connectionString)) return connectionString.replace(/sslmode=[^&\s]*/gi, "sslmode=no-verify");
  return `${connectionString}${connectionString.includes("?") ? "&" : "?"}sslmode=no-verify`;
}

export function createPostgresClient(connectionString: string): Client {
  return new Client({
    connectionString: withTls(connectionString),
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
