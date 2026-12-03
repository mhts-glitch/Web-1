/**
 * Site background settings, editable in Admin → Offers & discounts.
 *
 * The always-on layers (aurora silk, cursor spotlight, grain, parallax, light
 * sweeps, liquid-gold hero, phone constellation) can each be switched off.
 * Seasonal effects (snow, fireworks, circuit traces) run on a schedule, so a
 * campaign's look starts and stops by itself without a deploy.
 */

export const SEASONAL_EFFECTS = ["snow", "fireworks", "circuit"] as const;
export type SeasonalEffect = (typeof SEASONAL_EFFECTS)[number];

export const SEASONAL_LABELS: Record<SeasonalEffect, string> = {
  snow: "Gold snow",
  fireworks: "Gold fireworks",
  circuit: "Circuit traces"
};

export type BackgroundSlot = {
  id: string;
  effect: SeasonalEffect;
  label: string;
  startsAt: string;
  endsAt: string;
};

export type BackgroundConfig = {
  aurora: boolean;
  spotlight: boolean;
  grain: boolean;
  parallax: boolean;
  lightSweep: boolean;
  heroLiquid: boolean;
  constellation: boolean;
  /** Gold snow whenever a festive-themed offer is live. */
  festiveSnow: boolean;
  /** Circuit traces behind Trade-in and Compare. */
  circuitPages: boolean;
  schedule: BackgroundSlot[];
};

export const MAX_BACKGROUND_SLOTS = 12;
export const CIRCUIT_PAGES = ["/trade-in", "/compare"];

/** New Year's Eve fireworks: 18:00 31 Dec to the end of 1 Jan, Nairobi time (UTC+3). */
export function newYearFireworks(now = new Date()): BackgroundSlot {
  // In early January, the slot that matters is the one that just started.
  const year = now.getUTCMonth() === 0 && now.getUTCDate() <= 2 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  return {
    id: `new-year-${year + 1}`,
    effect: "fireworks",
    label: `New Year ${year + 1}`,
    startsAt: `${year}-12-31T15:00:00.000Z`,
    endsAt: `${year + 1}-01-01T21:00:00.000Z`
  };
}

export function defaultBackgrounds(now = new Date()): BackgroundConfig {
  return {
    aurora: true,
    spotlight: true,
    grain: true,
    parallax: true,
    lightSweep: true,
    heroLiquid: true,
    constellation: true,
    festiveSnow: true,
    circuitPages: true,
    schedule: [newYearFireworks(now)]
  };
}

const FLAGS = ["aurora", "spotlight", "grain", "parallax", "lightSweep", "heroLiquid", "constellation", "festiveSnow", "circuitPages"] as const;

export function sanitizeBackgrounds(value: Partial<BackgroundConfig> | null | undefined, now = new Date()): BackgroundConfig {
  const base = defaultBackgrounds(now);
  if (!value || typeof value !== "object") return base;
  const result = { ...base };
  for (const flag of FLAGS) {
    if (typeof value[flag] === "boolean") result[flag] = value[flag];
  }
  if (Array.isArray(value.schedule)) {
    result.schedule = value.schedule
      .filter(
        (slot): slot is BackgroundSlot =>
          Boolean(slot) &&
          SEASONAL_EFFECTS.includes(slot.effect) &&
          Number.isFinite(Date.parse(slot.startsAt)) &&
          Number.isFinite(Date.parse(slot.endsAt)) &&
          Date.parse(slot.endsAt) > Date.parse(slot.startsAt)
      )
      .slice(0, MAX_BACKGROUND_SLOTS)
      .map((slot, index) => ({
        id: String(slot.id || `slot-${index}`).slice(0, 80),
        effect: slot.effect,
        label: String(slot.label ?? "").trim().slice(0, 60) || SEASONAL_LABELS[slot.effect],
        startsAt: new Date(slot.startsAt).toISOString(),
        endsAt: new Date(slot.endsAt).toISOString()
      }));
  }
  return result;
}

export function isSlotLive(slot: BackgroundSlot, now: Date) {
  const time = now.getTime();
  return time >= Date.parse(slot.startsAt) && time < Date.parse(slot.endsAt);
}

/**
 * Which seasonal effect to show right now. A scheduled slot wins (the most
 * recently started one if several overlap), then festive-sale snow, then the
 * circuit traces on the tech pages.
 */
export function activeSeasonalEffect(
  config: BackgroundConfig,
  { now, festiveSaleLive, pathname }: { now: Date; festiveSaleLive: boolean; pathname: string }
): SeasonalEffect | null {
  if (pathname.startsWith("/admin")) return null;
  const live = config.schedule.filter((slot) => isSlotLive(slot, now)).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  if (live[0]) return live[0].effect;
  if (config.festiveSnow && festiveSaleLive) return "snow";
  if (config.circuitPages && CIRCUIT_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`))) return "circuit";
  return null;
}

/** `?bg=fireworks` previews an effect on any page (used by the admin "Preview" links). */
export function previewEffect(search: string): SeasonalEffect | "none" | null {
  const value = new URLSearchParams(search).get("bg");
  if (value === "none") return "none";
  return SEASONAL_EFFECTS.find((effect) => effect === value) ?? null;
}
