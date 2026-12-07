import { describe, expect, it } from "vitest";
import { createReference, isValidReference, normalizePhone } from "./reference";
import { COUNTRIES, getCountry } from "./constants";

describe("createReference", () => {
  it("creates a valid ORD reference", () => {
    const reference = createReference("ORD");
    expect(isValidReference(reference)).toBe(true);
    expect(reference).toMatch(/^MTS-ORD-\d{4}-[A-HJ-NP-Z2-9]{8}$/);
  });

  it("supports every prefix", () => {
    for (const prefix of ["ORD", "TRD", "INS", "CHT"] as const) {
      expect(isValidReference(createReference(prefix))).toBe(true);
    }
  });

  it("is reasonably unique across 2,000 generations", () => {
    const set = new Set(Array.from({ length: 2000 }, () => createReference("ORD")));
    expect(set.size).toBe(2000);
  });

  it("rejects ambiguous characters", () => {
    const references = Array.from({ length: 200 }, () => createReference("ORD", new Date("2026-12-02T00:00:00Z")));
    for (const reference of references) {
      const suffix = reference.split("-").at(-1) ?? "";
      expect(suffix).not.toMatch(/[IO01]/);
    }
  });

  it("rejects malformed references", () => {
    expect(isValidReference("MTS-ORD-2601-SHORT")).toBe(false);
    expect(isValidReference("ORD-2601-ABCDEFGH")).toBe(false);
    expect(isValidReference("")).toBe(false);
  });
});

describe("normalizePhone", () => {
  it("prefixes a local number with the dial code", () => {
    expect(normalizePhone("0142508046", "+254")).toBe("+254142508046");
  });

  it("keeps an international number as-is", () => {
    expect(normalizePhone("+254142508046", "+254")).toBe("+254142508046");
  });

  it("adds a plus when the country code is present but unformatted", () => {
    expect(normalizePhone("254142508046", "+254")).toBe("+254142508046");
  });
});

describe("country routing", () => {
  it("routes every required market to the approved currency", () => {
    expect(getCountry("KE").currency).toBe("KES");
    expect(getCountry("UG").currency).toBe("UGX");
    expect(getCountry("RW").currency).toBe("RWF");
    expect(getCountry("ZM").currency).toBe("ZMW");
    expect(getCountry("ZW").currency).toBe("USD");
    expect(getCountry("MW").currency).toBe("MWK");
    expect(getCountry("TZ").currency).toBe("TZS");
    expect(getCountry("US").currency).toBe("USD");
  });

  it("falls back to USD for unknown countries", () => {
    expect(getCountry("XX").currency).toBe("USD");
  });

  it("has no duplicate payment method ids within a country", () => {
    for (const country of COUNTRIES) {
      const ids = country.paymentMethods.map((method) => method.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("provides contactable payment methods for every market", () => {
    for (const country of COUNTRIES) {
      expect(country.paymentMethods.length).toBeGreaterThan(0);
    }
  });
});