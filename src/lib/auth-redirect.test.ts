import { describe, expect, it } from "vitest";
import { DEFAULT_NEXT, authCallbackUrl, safeNext } from "./auth-redirect";

describe("safeNext", () => {
  it("keeps same-origin paths with their query and hash", () => {
    expect(safeNext("/account")).toBe("/account");
    expect(safeNext("/account/security?tab=password#form")).toBe("/account/security?tab=password#form");
    expect(safeNext("/track?ref=MTS-ORD-2601-ABCDEFGH")).toBe("/track?ref=MTS-ORD-2601-ABCDEFGH");
  });

  it("falls back when the value is missing or empty", () => {
    expect(safeNext(null)).toBe(DEFAULT_NEXT);
    expect(safeNext(undefined)).toBe(DEFAULT_NEXT);
    expect(safeNext("   ")).toBe(DEFAULT_NEXT);
    expect(safeNext("/admin", "/account")).toBe("/admin");
  });

  it("rejects anything that could leave this origin", () => {
    for (const value of [
      "https://evil.example/steal",
      "//evil.example/steal",
      "/\\evil.example",
      "javascript:alert(1)",
      "http://localhost:3000.evil.example/account",
      "/account\r\nSet-Cookie: a=b"
    ]) {
      expect(safeNext(value), value).toBe(DEFAULT_NEXT);
    }
  });

  it("never bounces straight back to the auth pages", () => {
    expect(safeNext("/login")).toBe(DEFAULT_NEXT);
    expect(safeNext("/register?next=/account")).toBe(DEFAULT_NEXT);
  });
});

describe("authCallbackUrl", () => {
  it("builds an absolute callback on the current origin with a sanitised next", () => {
    expect(authCallbackUrl("https://web1-mhts1.vercel.app", "/account/security")).toBe(
      "https://web1-mhts1.vercel.app/auth/callback?next=%2Faccount%2Fsecurity"
    );
  });

  it("defaults and sanitises the next parameter", () => {
    expect(authCallbackUrl("http://localhost:3000")).toBe("http://localhost:3000/auth/callback?next=%2Faccount");
    expect(authCallbackUrl("http://localhost:3000", "https://evil.example")).toBe("http://localhost:3000/auth/callback?next=%2Faccount");
  });
});
