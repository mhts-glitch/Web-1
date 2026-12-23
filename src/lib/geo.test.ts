import { describe, expect, it } from "vitest";
import { ABROAD_COUNTRIES, AFRICAN_COUNTRIES, isAbroad, isAfricanTimeZone } from "./geo";
import { pickKey, refundWindow } from "./stripe/core";

describe("who may pay online", () => {
  it("allows every other continent and no African country", () => {
    expect(AFRICAN_COUNTRIES.size).toBe(60); // 54 countries and 6 territories
    for (const code of AFRICAN_COUNTRIES) expect(isAbroad({ ipCountry: code, ipContinent: "AF" }), code).toBe(false);
    for (const code of ABROAD_COUNTRIES) expect(AFRICAN_COUNTRIES.has(code), code).toBe(false);
    for (const [ipCountry, ipContinent] of [["US", "NA"], ["BR", "SA"], ["DE", "EU"], ["AE", "AS"], ["AU", "OC"]]) {
      expect(isAbroad({ ipCountry: ipCountry!, ipContinent }), ipCountry).toBe(true);
    }
  });

  it("treats an unknown or contradictory location as not abroad", () => {
    for (const ipCountry of [null, undefined, "", "XX", "T1"]) expect(isAbroad({ ipCountry })).toBe(false);
    expect(isAbroad({ ipCountry: "FR", ipContinent: "AF" })).toBe(false);
  });

  it("spots a device set to African time", () => {
    expect(["Africa/Nairobi", "Africa/Johannesburg", "Indian/Mauritius"].every(isAfricanTimeZone)).toBe(true);
    expect(["Europe/Berlin", "America/New_York", "Africa/Ceuta", "", undefined].some(isAfricanTimeZone)).toBe(false);
  });
});

describe("Stripe keys", () => {
  it("never uses a test key for real payments or a live key for tests", () => {
    expect(pickKey("live", { main: "sk_test_a" })).toBeNull();
    expect(pickKey("test", { main: "sk_live_a" })).toBeNull();
    expect(pickKey("live", { main: " sk_live_a ", test: "sk_test_b" })).toBe("sk_live_a");
    expect(pickKey("test", { main: "sk_live_a", test: "sk_test_b" })).toBe("sk_test_b");
    expect(pickKey("test", { main: "pk_test_a" })).toBeNull();
  });
});

describe("refund window", () => {
  it("runs for 3 days from delivery", () => {
    const delivered = "2026-12-20T10:00:00Z";
    expect(refundWindow(null).state).toBe("not-delivered");
    expect(refundWindow(delivered, Date.parse("2026-12-23T09:59:00Z")).state).toBe("open");
    expect(refundWindow(delivered, Date.parse("2026-12-23T10:01:00Z")).state).toBe("closed");
  });
});
