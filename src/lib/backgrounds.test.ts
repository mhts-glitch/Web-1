import { describe, expect, it } from "vitest";
import { activeSeasonalEffect, defaultBackgrounds, newYearFireworks, previewEffect, sanitizeBackgrounds } from "./backgrounds";

const dec15 = new Date("2026-12-15T12:00:00Z");

describe("backgrounds", () => {
  it("schedules New Year fireworks from 18:00 Nairobi time on 31 December", () => {
    const slot = newYearFireworks(dec15);
    expect(slot.startsAt).toBe("2026-12-31T15:00:00.000Z");
    expect(slot.endsAt).toBe("2027-01-01T21:00:00.000Z");
    // Early January still refers to the celebration that just started.
    expect(newYearFireworks(new Date("2027-01-01T10:00:00Z")).startsAt).toBe("2026-12-31T15:00:00.000Z");
  });

  it("puts a scheduled effect ahead of festive snow, and snow ahead of circuit traces", () => {
    const config = defaultBackgrounds(dec15);
    const nye = new Date("2026-12-31T20:00:00Z");
    expect(activeSeasonalEffect(config, { now: nye, festiveSaleLive: true, pathname: "/" })).toBe("fireworks");
    expect(activeSeasonalEffect(config, { now: dec15, festiveSaleLive: true, pathname: "/trade-in" })).toBe("snow");
    expect(activeSeasonalEffect(config, { now: dec15, festiveSaleLive: false, pathname: "/trade-in" })).toBe("circuit");
    expect(activeSeasonalEffect(config, { now: dec15, festiveSaleLive: false, pathname: "/shop" })).toBeNull();
  });

  it("never runs effects in the admin console and honours switched-off layers", () => {
    const config = { ...defaultBackgrounds(dec15), festiveSnow: false, circuitPages: false };
    expect(activeSeasonalEffect(config, { now: dec15, festiveSaleLive: true, pathname: "/admin/promotions" })).toBeNull();
    expect(activeSeasonalEffect(config, { now: dec15, festiveSaleLive: true, pathname: "/compare" })).toBeNull();
  });

  it("sanitises stored settings", () => {
    const clean = sanitizeBackgrounds(
      {
        aurora: false,
        schedule: [
          { id: "a", effect: "fireworks", label: "", startsAt: "2026-12-31T15:00:00Z", endsAt: "2027-01-01T21:00:00Z" },
          { id: "b", effect: "lasers" as never, label: "x", startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-02T00:00:00Z" },
          { id: "c", effect: "snow", label: "Backwards", startsAt: "2026-12-05T00:00:00Z", endsAt: "2026-12-01T00:00:00Z" }
        ]
      },
      dec15
    );
    expect(clean.aurora).toBe(false);
    expect(clean.spotlight).toBe(true);
    expect(clean.schedule).toHaveLength(1);
    expect(clean.schedule[0]?.label).toBe("Gold fireworks");
    expect(sanitizeBackgrounds(null, dec15)).toEqual(defaultBackgrounds(dec15));
  });

  it("reads preview links", () => {
    expect(previewEffect("?bg=circuit")).toBe("circuit");
    expect(previewEffect("?bg=none")).toBe("none");
    expect(previewEffect("?bg=evil")).toBeNull();
  });
});
