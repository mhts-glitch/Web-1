// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { withTls } = await import("./postgres");

describe("withTls", () => {
  it("leaves an explicitly disabled TLS setting alone", () => {
    expect(withTls("postgresql://u:p@h:5432/db?sslmode=disable")).toBe("postgresql://u:p@h:5432/db?sslmode=disable");
  });

  it("replaces a verifying mode with no-verify", () => {
    expect(withTls("postgresql://u:p@h:5432/db?sslmode=require")).toBe("postgresql://u:p@h:5432/db?sslmode=no-verify");
    expect(withTls("postgresql://u:p@h:5432/db?sslmode=verify-full&x=1")).toBe(
      "postgresql://u:p@h:5432/db?sslmode=no-verify&x=1"
    );
  });

  it("adds the mode when the string has none", () => {
    expect(withTls("postgresql://u:p@h:5432/db")).toBe("postgresql://u:p@h:5432/db?sslmode=no-verify");
    expect(withTls("postgresql://u:p@h:5432/db?pgbouncer=true")).toBe(
      "postgresql://u:p@h:5432/db?pgbouncer=true&sslmode=no-verify"
    );
  });
});
