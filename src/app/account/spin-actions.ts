"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { getPromoConfigFresh } from "@/lib/repository/promotions";
import { SpinError, getSpinState, performSpin } from "@/lib/repository/spin";
import { sanitizeSpinWheel } from "@/lib/promotions";

export type SpinStatus =
  | { kind: "disabled" }
  | { kind: "signed-out" }
  | { kind: "needs-whatsapp" }
  | { kind: "ready"; segments: number[]; validDays: number }
  | { kind: "won"; segments: number[]; percent: number; expiresAt: string; nextSpinAt: string | null }
  | { kind: "cooldown"; segments: number[]; nextSpinAt: string; usedAt: string | null };

export async function getSpinStatusAction(): Promise<SpinStatus> {
  const config = await getPromoConfigFresh().catch(() => null);
  const wheel = sanitizeSpinWheel(config?.spinWheel ?? { enabled: false });
  if (!config?.spinWheel?.enabled || !wheel.enabled) return { kind: "disabled" };
  const user = await getSessionUser();
  if (!user) return { kind: "signed-out" };
  if (!user.whatsappOptIn || !user.phone) return { kind: "needs-whatsapp" };
  const state = await getSpinState(user.id);
  if (state.bonus) return { kind: "won", segments: wheel.segments, percent: state.bonus.percent, expiresAt: state.bonus.expiresAt, nextSpinAt: state.nextSpinAt };
  if (state.nextSpinAt) return { kind: "cooldown", segments: wheel.segments, nextSpinAt: state.nextSpinAt, usedAt: state.usedAt };
  return { kind: "ready", segments: wheel.segments, validDays: wheel.validDays };
}

export async function spinAction(): Promise<
  { ok: true; percent: number; index: number; segments: number[]; expiresAt: string } | { ok: false; error: string }
> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sign in to spin the wheel." };
  if (!user.whatsappOptIn || !user.phone) return { ok: false, error: "Subscribe to WhatsApp updates first — it is a subscriber reward." };
  const config = await getPromoConfigFresh().catch(() => null);
  if (!config?.spinWheel) return { ok: false, error: "The wheel is not available right now." };
  const wheel = sanitizeSpinWheel(config.spinWheel);
  try {
    const { state, index } = await performSpin(user.id, wheel);
    revalidatePath("/", "layout");
    if (!state.bonus) return { ok: false, error: "Something went wrong — please try again later." };
    return { ok: true, percent: state.bonus.percent, index, segments: wheel.segments, expiresAt: state.bonus.expiresAt };
  } catch (error) {
    return { ok: false, error: error instanceof SpinError ? error.message : "The wheel is unavailable right now." };
  }
}
