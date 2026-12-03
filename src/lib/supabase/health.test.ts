// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

const { respond, select, adminClient } = vi.hoisted(() => {
  const respond = vi.fn();
  const select = vi.fn((table: string, columns: string, options: { count: string }) => ({
    limit: () => respond(table, columns, options)
  }));
  return { respond, select, adminClient: { from: (table: string) => ({ select: (...args: [string, { count: string }]) => select(table, ...args) }) } };
});

vi.mock("server-only", () => ({}));
vi.mock("./admin", () => ({ getSupabaseAdminClient: () => adminClient }));

const { checkTables, REQUIRED_TABLES } = await import("./health");

describe("checkTables", () => {
  it("reports a table with rows", async () => {
    respond.mockResolvedValue({ count: 210, error: null });
    const [first] = await checkTables();
    expect(first).toEqual({ table: REQUIRED_TABLES[0], ok: true, rows: 210, code: null, message: null });
  });

  it("does not mistake a table the API cannot see for an empty one", async () => {
    // PostgREST answers a HEAD request for a table outside its schema cache
    // with 404 and an empty body, which the client reports as no error and no
    // count. That is a missing table, not a table with zero rows.
    respond.mockResolvedValue({ count: null, error: null });
    const [first] = await checkTables();
    expect(first?.ok).toBe(false);
    expect(first?.rows).toBeNull();
    expect(first?.code).toBe("not_visible");
  });

  it("keeps the database error code", async () => {
    respond.mockResolvedValue({
      count: null,
      error: { code: "PGRST205", message: "Could not find the table 'public.order_intents' in the schema cache" }
    });
    const [first] = await checkTables();
    expect(first?.ok).toBe(false);
    expect(first?.code).toBe("PGRST205");
  });

  it("asks for a count with a body, never a HEAD request", async () => {
    respond.mockReset();
    select.mockClear();
    respond.mockResolvedValue({ count: 0, error: null });
    await checkTables();
    expect(select).toHaveBeenCalledTimes(REQUIRED_TABLES.length);
    expect(select).toHaveBeenCalledWith(REQUIRED_TABLES[0], "*", { count: "exact" });
    for (const call of select.mock.calls) {
      expect(call[2]).not.toHaveProperty("head");
    }
  });
});
