import { describe, expect, it } from "vitest";
import { classifyOrderFailure, orderFailureStatus } from "./order-failures";

const persistenceError = (code: string | null, message: string) =>
  Object.assign(new Error(message), { code });

describe("classifyOrderFailure", () => {
  it("names a missing table instead of returning the generic message", () => {
    const failure = classifyOrderFailure(
      persistenceError("42P01", 'Could not save order: relation "public.order_intents" does not exist')
    );
    expect(failure.code).toBe("db_schema_missing");
    expect(failure.message).toMatch(/not fully set up/i);
    expect(failure.message).toMatch(/WhatsApp/);
  });

  it("recognises the PostgREST form of a missing table", () => {
    const failure = classifyOrderFailure(
      persistenceError("PGRST205", "Could not find the table 'public.order_intents' in the schema cache")
    );
    expect(failure.code).toBe("db_schema_missing");
  });

  it("separates missing reference data from a missing schema", () => {
    const failure = classifyOrderFailure(
      persistenceError(
        "23503",
        'Could not save order: insert or update on table "order_intents" violates foreign key constraint "order_intents_country_code_fkey"'
      )
    );
    expect(failure.code).toBe("db_reference_missing");
  });

  it("flags a key that cannot write", () => {
    expect(classifyOrderFailure(persistenceError("42501", "new row violates row-level security policy")).code).toBe(
      "db_permission_denied"
    );
    expect(classifyOrderFailure(persistenceError("401", "Invalid API key")).code).toBe("db_auth_failed");
  });

  it("flags constraint violations and network failures", () => {
    expect(classifyOrderFailure(persistenceError("23505", "duplicate key value violates unique constraint")).code).toBe(
      "db_conflict"
    );
    expect(classifyOrderFailure(new TypeError("fetch failed")).code).toBe("db_unavailable");
  });

  it("keeps the unavailable-variant error apart from database failures", () => {
    const failure = classifyOrderFailure(new Error("Variant iphone-18-pro-new-256gb-black is no longer available"));
    expect(failure.code).toBe("variant_unavailable");
    expect(orderFailureStatus(failure.code)).toBe(409);
  });

  it("never leaks the database text to the customer", () => {
    const failure = classifyOrderFailure(
      persistenceError("42P01", 'relation "public.order_intents" does not exist')
    );
    expect(failure.message).not.toContain("order_intents");
    expect(failure.detail).toContain("order_intents");
  });

  it("falls back to the generic message for anything unrecognised", () => {
    const failure = classifyOrderFailure(new Error("boom"));
    expect(failure.code).toBe("unknown");
    expect(failure.message).toMatch(/could not save your order/i);
    expect(orderFailureStatus(failure.code)).toBe(500);
  });
});
