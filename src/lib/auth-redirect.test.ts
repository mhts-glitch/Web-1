import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_NEXT, NEXT_COOKIE, authCallbackUrl, nextFromCookie, rememberNext, safeNext } from "./auth-redirect";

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
  it("is the bare callback on the current origin, with no query string", () => {
    // Supabase matches its allow-list against the whole URL, query included,
    // so anything appended here would stop the redirect from being honoured.
    expect(authCallbackUrl("https://web1-mhts1.vercel.app")).toBe("https://web1-mhts1.vercel.app/auth/callback");
    expect(authCallbackUrl("http://localhost:3000")).toBe("http://localhost:3000/auth/callback");
    expect(authCallbackUrl("https://mahanditech.com")).not.toContain("?");
  });
});

describe("rememberNext", () => {
  afterEach(() => {
    document.cookie = `${NEXT_COOKIE}=; Path=/; Max-Age=0`;
  });

  it("stores a sanitised destination in a short-lived SameSite=Lax cookie", () => {
    rememberNext("/track?ref=MTS-ORD-1", true);
    const cookie = document.cookie.split("; ").find((entry) => entry.startsWith(`${NEXT_COOKIE}=`));
    expect(cookie).toBe(`${NEXT_COOKIE}=${encodeURIComponent("/track?ref=MTS-ORD-1")}`);

    rememberNext("https://evil.example/steal", true);
    const fallback = document.cookie.split("; ").find((entry) => entry.startsWith(`${NEXT_COOKIE}=`));
    expect(fallback).toBe(`${NEXT_COOKIE}=${encodeURIComponent(DEFAULT_NEXT)}`);
  });

  it("round-trips through nextFromCookie", () => {
    rememberNext("/account/security", false);
    const value = document.cookie.split("; ").find((entry) => entry.startsWith(`${NEXT_COOKIE}=`))?.split("=")[1];
    expect(nextFromCookie(value)).toBe("/account/security");
  });
});

describe("nextFromCookie", () => {
  it("returns null for missing or malformed values", () => {
    expect(nextFromCookie(undefined)).toBeNull();
    expect(nextFromCookie(null)).toBeNull();
    expect(nextFromCookie("")).toBeNull();
    expect(nextFromCookie("%E0%A4%A")).toBeNull();
  });
});
