import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

import { resolveCountryCode } from "./region";

describe("resolveCountryCode", () => {
  it("uses the visitor's manual choice first", () => {
    expect(resolveCountryCode({ manual: "ug", profile: "KE", ip: "TZ" })).toEqual({ code: "UG", source: "manual" });
  });
  it("uses the signed-in customer's saved country before IP", () => {
    expect(resolveCountryCode({ profile: "RW", ip: "KE" })).toEqual({ code: "RW", source: "profile" });
  });
  it("maps a served IP country to its own market", () => {
    expect(resolveCountryCode({ ip: "KE" })).toEqual({ code: "KE", source: "geo" });
    expect(resolveCountryCode({ ip: "tz" })).toEqual({ code: "TZ", source: "geo" });
  });
  it("sends unserved countries to Rest of World USD, not Kenya", () => {
    expect(resolveCountryCode({ ip: "GB" })).toEqual({ code: "US", source: "geo" });
    expect(resolveCountryCode({ ip: "US" })).toEqual({ code: "US", source: "geo" });
  });
  it("defaults to Kenya only when there is no geolocation", () => {
    expect(resolveCountryCode({})).toEqual({ code: "KE", source: "default" });
    expect(resolveCountryCode({ ip: "XX" })).toEqual({ code: "KE", source: "default" });
  });
  it("ignores unknown manual or profile values", () => {
    expect(resolveCountryCode({ manual: "zz", profile: "nope", ip: "UG" })).toEqual({ code: "UG", source: "geo" });
  });
});
