"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { deletePromotion, saveBackgrounds, saveBulkTiers, savePromotion, saveSpinWheel } from "@/lib/repository/promotions";
import { MAX_BACKGROUND_SLOTS, SEASONAL_EFFECTS } from "@/lib/backgrounds";
import { MAX_BULK_PERCENT, MAX_PROMO_PERCENT, MAX_SPIN_PERCENT } from "@/lib/promotions";
import { logAdminAction } from "@/lib/repository/users";

const promotionSchema = z
  .object({
    id: z.string().trim().min(1).max(80).optional(),
    title: z.string().trim().min(3, "Give the offer a title").max(80),
    subtitle: z.string().trim().max(160).default(""),
    badge: z.string().trim().max(24).default(""),
    discountPercent: z.coerce.number().min(1, "Discount must be at least 1%").max(MAX_PROMO_PERCENT, `Maximum ${MAX_PROMO_PERCENT}%`),
    scope: z.enum(["all", "brand", "products"]),
    brand: z.enum(["Apple", "Samsung"]).nullable().default(null),
    productSlugs: z.array(z.string().trim().min(1)).max(100).default([]),
    startsAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Pick a start date"),
    endsAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Pick an end date"),
    active: z.boolean(),
    theme: z.enum(["festive", "gold", "flash"]),
    showBanner: z.boolean(),
    priority: z.coerce.number().int().min(0).max(100).default(0)
  })
  .refine((value) => Date.parse(value.endsAt) > Date.parse(value.startsAt), { message: "The offer must end after it starts", path: ["endsAt"] })
  .refine((value) => value.scope !== "brand" || value.brand, { message: "Choose a brand", path: ["brand"] })
  .refine((value) => value.scope !== "products" || value.productSlugs.length > 0, { message: "Choose at least one device", path: ["productSlugs"] });

function refresh() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/promotions");
}

export async function savePromotionAction(input: unknown) {
  const actor = await requireOwner();
  const parsed = promotionSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the offer details" };
  const value = parsed.data;
  try {
    const saved = await savePromotion({
      ...value,
      badge: value.badge || `-${value.discountPercent}%`,
      startsAt: new Date(value.startsAt).toISOString(),
      endsAt: new Date(value.endsAt).toISOString()
    });
    await logAdminAction(actor.id, value.id ? "promotion.update" : "promotion.create", "promotion", saved.id, {
      title: saved.title,
      percent: saved.discountPercent
    });
    refresh();
    return { ok: true as const, promotion: saved };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the offer" };
  }
}

export async function togglePromotionAction(input: unknown) {
  const actor = await requireOwner();
  const parsed = promotionSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid offer" };
  try {
    const saved = await savePromotion(parsed.data);
    await logAdminAction(actor.id, saved.active ? "promotion.activate" : "promotion.pause", "promotion", saved.id, {});
    refresh();
    return { ok: true as const, promotion: saved };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not update the offer" };
  }
}

export async function deletePromotionAction(id: string) {
  const actor = await requireOwner();
  if (typeof id !== "string" || !id) return { ok: false as const, error: "Missing offer" };
  try {
    await deletePromotion(id);
    await logAdminAction(actor.id, "promotion.delete", "promotion", id, {});
    refresh();
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not delete the offer" };
  }
}

const tiersSchema = z
  .array(
    z.object({
      minQuantity: z.coerce.number().int().min(2, "Bulk tiers start at 2 devices").max(100),
      percent: z.coerce.number().min(1).max(MAX_BULK_PERCENT, `Maximum ${MAX_BULK_PERCENT}%`)
    })
  )
  .max(6)
  .refine((tiers) => new Set(tiers.map((tier) => tier.minQuantity)).size === tiers.length, "Each tier needs a different quantity");

export async function saveBulkTiersAction(input: unknown) {
  const actor = await requireOwner();
  const parsed = tiersSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the tiers" };
  try {
    const tiers = await saveBulkTiers(parsed.data, actor.id);
    await logAdminAction(actor.id, "bulk_discounts.update", "store_settings", "bulk_discounts", { tiers });
    refresh();
    return { ok: true as const, tiers };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the tiers" };
  }
}

const spinSchema = z.object({
  enabled: z.boolean(),
  segments: z.array(z.coerce.number().min(1).max(MAX_SPIN_PERCENT, `Maximum ${MAX_SPIN_PERCENT}%`)).min(2, "Add at least two prizes").max(8),
  validDays: z.coerce.number().int().min(1).max(30)
});

export async function saveSpinWheelAction(input: unknown) {
  const actor = await requireOwner();
  const parsed = spinSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the wheel settings" };
  try {
    const wheel = await saveSpinWheel(parsed.data, actor.id);
    await logAdminAction(actor.id, "spin_wheel.update", "store_settings", "spin_wheel", { ...wheel });
    refresh();
    return { ok: true as const, wheel };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the wheel" };
  }
}

const backgroundsSchema = z.object({
  aurora: z.boolean(),
  spotlight: z.boolean(),
  grain: z.boolean(),
  parallax: z.boolean(),
  lightSweep: z.boolean(),
  heroLiquid: z.boolean(),
  constellation: z.boolean(),
  festiveSnow: z.boolean(),
  circuitPages: z.boolean(),
  schedule: z
    .array(
      z
        .object({
          id: z.string().trim().min(1).max(80),
          effect: z.enum(SEASONAL_EFFECTS),
          label: z.string().trim().max(60).default(""),
          startsAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Pick a start time"),
          endsAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Pick an end time")
        })
        .refine((slot) => Date.parse(slot.endsAt) > Date.parse(slot.startsAt), { message: "Each effect must end after it starts" })
    )
    .max(MAX_BACKGROUND_SLOTS, `At most ${MAX_BACKGROUND_SLOTS} scheduled effects`)
});

export async function saveBackgroundsAction(input: unknown) {
  const actor = await requireOwner();
  const parsed = backgroundsSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the background settings" };
  try {
    const backgrounds = await saveBackgrounds(parsed.data, actor.id);
    await logAdminAction(actor.id, "backgrounds.update", "store_settings", "backgrounds", { slots: backgrounds.schedule.length });
    refresh();
    return { ok: true as const, backgrounds };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Could not save the background settings" };
  }
}
