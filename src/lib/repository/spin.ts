import "server-only";
import { randomInt } from "node:crypto";
import { getSupabaseAdminClient } from "../supabase/admin";
import { SPIN_COOLDOWN_DAYS, drawSpin, isBonusActive, type PersonalBonus, type SpinWheelConfig } from "../promotions";

export type SpinState = {
  /** The bonus that can be used right now, if any. */
  bonus: PersonalBonus | null;
  /** When the customer last spun. */
  spunAt: string | null;
  usedAt: string | null;
  /** When the customer may spin again (null = now). */
  nextSpinAt: string | null;
};

type Row = { spin_percent: number | string | null; spin_expires_at: string | null; spin_at: string | null; spin_used_at: string | null };

/* Local mode keeps spins in memory so the flow can be tried end to end. */
const globalStore = globalThis as unknown as { __mahandiSpins?: Map<string, Row> };
const memory = () => (globalStore.__mahandiSpins ??= new Map());

function toState(row: Row | null, now = new Date()): SpinState {
  if (!row?.spin_at) return { bonus: null, spunAt: null, usedAt: null, nextSpinAt: null };
  const candidate = row.spin_percent && row.spin_expires_at ? { percent: Number(row.spin_percent), expiresAt: row.spin_expires_at } : null;
  const next = new Date(Date.parse(row.spin_at) + SPIN_COOLDOWN_DAYS * 86_400_000);
  return {
    bonus: !row.spin_used_at && isBonusActive(candidate, now) ? candidate : null,
    spunAt: row.spin_at,
    usedAt: row.spin_used_at,
    nextSpinAt: next.getTime() > now.getTime() ? next.toISOString() : null
  };
}

async function readRow(userId: string): Promise<Row | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return memory().get(userId) ?? null;
  const { data, error } = await admin.from("profiles").select("spin_percent, spin_expires_at, spin_at, spin_used_at").eq("id", userId).maybeSingle();
  if (error) return null; // migration 0009 not applied yet → no spins
  return (data as Row | null) ?? null;
}

export async function getSpinState(userId: string): Promise<SpinState> {
  return toState(await readRow(userId));
}

/** The usable bonus for pricing an order, or null. */
export async function getActiveBonus(userId: string | null | undefined): Promise<PersonalBonus | null> {
  if (!userId) return null;
  return (await getSpinState(userId)).bonus;
}

export class SpinError extends Error {}

/**
 * Spins once for this customer. The prize is drawn here, on the server, with
 * crypto randomness; the browser only animates the wheel to the result.
 */
export async function performSpin(userId: string, wheel: SpinWheelConfig): Promise<{ state: SpinState; index: number }> {
  if (!wheel.enabled) throw new SpinError("The wheel is resting right now — check back during our next sale.");
  const current = await getSpinState(userId);
  if (current.nextSpinAt) throw new SpinError("You have already spun. Your next spin unlocks later.");

  const { percent, index } = drawSpin(wheel.segments, randomInt(0, 1_000_000) / 1_000_000);
  const now = new Date();
  const row: Row = {
    spin_percent: percent,
    spin_at: now.toISOString(),
    spin_expires_at: new Date(now.getTime() + wheel.validDays * 86_400_000).toISOString(),
    spin_used_at: null
  };
  const admin = getSupabaseAdminClient();
  if (!admin) memory().set(userId, row);
  else {
    const { error } = await admin.from("profiles").update(row).eq("id", userId);
    if (error) throw new SpinError(/spin_/.test(error.message) ? "The wheel needs the latest database update (admin → Database)." : error.message);
  }
  return { state: toState(row, now), index };
}

/** A bonus is single-use: called after an order has been priced with it. */
export async function markBonusUsed(userId: string) {
  const usedAt = new Date().toISOString();
  const admin = getSupabaseAdminClient();
  if (!admin) {
    const row = memory().get(userId);
    if (row) memory().set(userId, { ...row, spin_used_at: usedAt });
    return;
  }
  const { error } = await admin.from("profiles").update({ spin_used_at: usedAt }).eq("id", userId);
  if (error) console.warn("[mahandi] could not mark spin bonus used", error.message);
}
