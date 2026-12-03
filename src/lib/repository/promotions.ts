import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { getSupabaseAdminClient } from "../supabase/admin";
import { defaultBackgrounds, sanitizeBackgrounds, type BackgroundConfig } from "../backgrounds";
import {
  DEFAULT_BULK_TIERS,
  EMPTY_PROMO_CONFIG,
  MAX_BULK_PERCENT,
  MAX_PROMO_PERCENT,
  clampPercent,
  DEFAULT_SPIN_WHEEL,
  defaultDecemberPromotion,
  sanitizeSpinWheel,
  type SpinWheelConfig,
  sortedTiers,
  type BulkTier,
  type PromoConfig,
  type Promotion
} from "../promotions";

export const PROMO_TAG = "promotions";
const BULK_KEY = "bulk_discounts";
const SPIN_KEY = "spin_wheel";
const BACKGROUNDS_KEY = "backgrounds";

type PromotionRow = {
  id: string;
  title: string;
  subtitle: string | null;
  badge: string | null;
  discount_percent: number | string;
  scope: Promotion["scope"];
  brand: Promotion["brand"];
  product_slugs: string[] | null;
  starts_at: string;
  ends_at: string;
  active: boolean;
  theme: Promotion["theme"] | null;
  show_banner: boolean | null;
  priority: number | null;
};

function mapRow(row: PromotionRow): Promotion {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? "",
    badge: row.badge ?? `-${Number(row.discount_percent)}%`,
    discountPercent: clampPercent(Number(row.discount_percent), MAX_PROMO_PERCENT),
    scope: row.scope,
    brand: row.brand ?? null,
    productSlugs: row.product_slugs ?? [],
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    active: row.active,
    theme: row.theme ?? "gold",
    showBanner: row.show_banner ?? true,
    priority: row.priority ?? 0
  };
}

function toRow(promotion: Omit<Promotion, "id"> & { id?: string }) {
  return {
    ...(promotion.id ? { id: promotion.id } : {}),
    title: promotion.title,
    subtitle: promotion.subtitle,
    badge: promotion.badge,
    discount_percent: clampPercent(promotion.discountPercent, MAX_PROMO_PERCENT),
    scope: promotion.scope,
    brand: promotion.scope === "brand" ? promotion.brand : null,
    product_slugs: promotion.scope === "products" ? promotion.productSlugs : [],
    starts_at: promotion.startsAt,
    ends_at: promotion.endsAt,
    active: promotion.active,
    theme: promotion.theme,
    show_banner: promotion.showBanner,
    priority: promotion.priority,
    updated_at: new Date().toISOString()
  };
}

/* Local mode keeps the festive sale and bulk tiers in memory so the site can be reviewed end to end. */
const globalStore = globalThis as unknown as { __mahandiPromos?: PromoConfig };
const memoryConfig = (): PromoConfig =>
  (globalStore.__mahandiPromos ??= { promotions: [defaultDecemberPromotion()], bulkTiers: DEFAULT_BULK_TIERS, spinWheel: DEFAULT_SPIN_WHEEL, backgrounds: defaultBackgrounds() });

async function loadPromoConfig(): Promise<PromoConfig> {
  const admin = getSupabaseAdminClient();
  if (!admin) return memoryConfig();

  const [promos, bulk, spin, backgrounds] = await Promise.all([
    admin.from("promotions").select("*").order("priority", { ascending: false }).limit(100),
    admin.from("store_settings").select("value").eq("key", BULK_KEY).maybeSingle(),
    admin.from("store_settings").select("value").eq("key", SPIN_KEY).maybeSingle(),
    admin.from("store_settings").select("value").eq("key", BACKGROUNDS_KEY).maybeSingle()
  ]);
  if (promos.error) console.warn("[mahandi] promotions unavailable:", promos.error.message);
  const tiers = (bulk.data?.value as { tiers?: BulkTier[] } | null)?.tiers ?? [];
  return {
    promotions: ((promos.data ?? []) as PromotionRow[]).map(mapRow),
    bulkTiers: sortedTiers(tiers),
    // Off until migration 0009 seeds the setting, so nobody can win a bonus the database cannot store.
    spinWheel: spin.data?.value ? sanitizeSpinWheel(spin.data.value as Partial<SpinWheelConfig>) : { ...DEFAULT_SPIN_WHEEL, enabled: false },
    // No migration needed: until an admin saves, every layer is on with New Year fireworks scheduled.
    backgrounds: sanitizeBackgrounds(backgrounds.data?.value as Partial<BackgroundConfig> | null)
  };
}

const cachedPromoConfig = unstable_cache(loadPromoConfig, ["promo-config-v1"], { revalidate: 60, tags: [PROMO_TAG] });

/** Every promotion (including scheduled and expired) plus the bulk tiers. Never throws. */
export async function getPromoConfig(): Promise<PromoConfig> {
  try {
    return await cachedPromoConfig();
  } catch (error) {
    console.warn("[mahandi] promo config failed", error);
    return EMPTY_PROMO_CONFIG;
  }
}

/** Uncached read for the admin console. */
export async function getPromoConfigFresh(): Promise<PromoConfig> {
  return loadPromoConfig();
}

function bust() {
  try {
    revalidateTag(PROMO_TAG);
  } catch {
    // Outside a request (tests) there is nothing to revalidate.
  }
}

export async function savePromotion(promotion: Omit<Promotion, "id"> & { id?: string }) {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    const store = memoryConfig();
    const id = promotion.id ?? crypto.randomUUID();
    const next = { ...promotion, id } as Promotion;
    store.promotions = [next, ...store.promotions.filter((item) => item.id !== id)];
    bust();
    return next;
  }
  const { data, error } = await admin.from("promotions").upsert(toRow(promotion)).select("*").single();
  if (error) throw new Error(error.message);
  bust();
  return mapRow(data as PromotionRow);
}

export async function deletePromotion(id: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    const store = memoryConfig();
    store.promotions = store.promotions.filter((item) => item.id !== id);
    bust();
    return;
  }
  const { error } = await admin.from("promotions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  bust();
}

export async function saveBulkTiers(tiers: BulkTier[], actorId?: string) {
  const clean = sortedTiers(tiers).map((tier) => ({ ...tier, percent: clampPercent(tier.percent, MAX_BULK_PERCENT) }));
  const admin = getSupabaseAdminClient();
  if (!admin) {
    memoryConfig().bulkTiers = clean;
    bust();
    return clean;
  }
  const { error } = await admin
    .from("store_settings")
    .upsert({ key: BULK_KEY, value: { tiers: clean }, updated_by: actorId ?? null, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  bust();
  return clean;
}

export async function saveSpinWheel(input: Partial<SpinWheelConfig>, actorId?: string) {
  const clean = sanitizeSpinWheel(input);
  const admin = getSupabaseAdminClient();
  if (!admin) {
    memoryConfig().spinWheel = clean;
    bust();
    return clean;
  }
  const { error } = await admin
    .from("store_settings")
    .upsert({ key: SPIN_KEY, value: clean, updated_by: actorId ?? null, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  bust();
  return clean;
}

export async function saveBackgrounds(input: Partial<BackgroundConfig>, actorId?: string) {
  const clean = sanitizeBackgrounds(input);
  const admin = getSupabaseAdminClient();
  if (!admin) {
    memoryConfig().backgrounds = clean;
    bust();
    return clean;
  }
  const { error } = await admin
    .from("store_settings")
    .upsert({ key: BACKGROUNDS_KEY, value: clean, updated_by: actorId ?? null, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  bust();
  return clean;
}
