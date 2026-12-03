import "server-only";
import { CATALOG, getVariantById } from "../data/catalog";
import { getCountry } from "../constants";
import { createReference } from "../reference";
import { getSupabaseAdminClient } from "../supabase/admin";
import type {
  CartLineItem,
  CurrencyCode,
  OrderIntent,
  OrderItem,
  OrderStatus,
  PurchaseType
} from "../types";
import type { CreateOrderInput } from "../validation";
import { memory } from "./memory";
import { discountCart, EMPTY_PROMO_CONFIG, type PersonalBonus, type PromoConfig } from "../promotions";
import type { OrderDiscountDetails } from "../types";

export type PricedLine = {
  item: CartLineItem;
  productName: string;
  brand: string;
  image: string;
  storage: string;
  color: string;
  condition: string;
  sku: string;
  /** Catalogue price before any promotion. */
  listUnitUsdCents: number;
  /** Price after the best live promotion (bulk discount is order-level). */
  unitUsdCents: number;
  promotion: { id: string; title: string; percent: number } | null;
  unitLocal: number;
  lineUsdCents: number;
  lineLocal: number;
  tradeInCreditUsdCents: number;
};

/**
 * A database write that failed. Keeps the Postgres/PostgREST error code so the
 * API route can tell a missing schema from a permission problem without
 * forwarding the raw database text to the browser.
 */
export class OrderPersistenceError extends Error {
  readonly code: string | null;
  readonly details: string | null;
  readonly hint: string | null;
  readonly stage: "order" | "items";

  constructor(
    message: string,
    options: { code?: string | null; details?: string | null; hint?: string | null; stage: "order" | "items" }
  ) {
    super(message);
    this.name = "OrderPersistenceError";
    this.code = options.code ?? null;
    this.details = options.details ?? null;
    this.hint = options.hint ?? null;
    this.stage = options.stage;
  }
}

/**
 * Server-authoritative pricing. Client prices are never trusted: every variant,
 * quantity, and installment configuration is re-resolved here.
 */
export function priceCart(input: {
  items: CartLineItem[];
  currency: CurrencyCode;
  unitsPerUsd: number;
  markupBps: number;
  shippingUsdCents: number;
  promoConfig?: PromoConfig;
  now?: Date;
  bonus?: PersonalBonus | null;
}) {
  const lines: PricedLine[] = [];
  let tradeInCreditUsdCents = 0;
  const toLocalAmount = (cents: number) =>
    Math.round((cents / 100) * input.unitsPerUsd * (1 + input.markupBps / 10_000) * 100) / 100;

  const resolved = input.items.map((item) => {
    const found = getVariantById(item.variantId);
    if (!found) throw new Error(`Variant ${item.variantId} is no longer available`);
    return { item: { ...item, quantity: Math.min(Math.max(item.quantity, 1), 5) }, ...found };
  });

  const discounted = discountCart(
    resolved.map(({ item, product, variant }) => ({
      slug: product.slug,
      brand: product.brand,
      listUnitUsdCents: variant.priceUsdCents,
      quantity: item.quantity
    })),
    input.promoConfig ?? EMPTY_PROMO_CONFIG,
    input.now,
    input.bonus
  );

  resolved.forEach(({ item, product, variant }, index) => {
    const priced = discounted.lines[index]!;
    const unitUsdCents = priced.unitUsdCents;
    const lineUsdCents = unitUsdCents * item.quantity;
    const credit =
      item.purchaseType === "trade-in" ? Math.max(0, item.tradeIn?.estimatedCreditUsdCents ?? 0) : 0;
    tradeInCreditUsdCents += credit;

    lines.push({
      item,
      productName: product.name,
      brand: product.brand,
      image: product.image,
      storage: variant.storage,
      color: variant.color,
      condition: variant.condition,
      sku: variant.sku,
      listUnitUsdCents: variant.priceUsdCents,
      unitUsdCents,
      promotion: priced.promotion
        ? { id: priced.promotion.id, title: priced.promotion.title, percent: priced.promotion.discountPercent }
        : null,
      unitLocal: toLocalAmount(unitUsdCents),
      lineUsdCents,
      lineLocal: toLocalAmount(lineUsdCents),
      tradeInCreditUsdCents: credit
    });
  });

  // Subtotal is what the devices cost after promotions and the bulk tier.
  const subtotalUsdCents = discounted.discountedSubtotalUsdCents;
  const discountUsdCents = discounted.promoSavingsUsdCents + discounted.bulkDiscountUsdCents + discounted.bonusDiscountUsdCents;
  const netUsdCents = Math.max(0, subtotalUsdCents - tradeInCreditUsdCents);
  const totalUsdCents = netUsdCents + input.shippingUsdCents;
  const toLocal = toLocalAmount;

  const promotions = new Map<string, { id: string; title: string; percent: number }>();
  for (const line of lines) if (line.promotion) promotions.set(line.promotion.id, line.promotion);
  const discountDetails: OrderDiscountDetails | null =
    discountUsdCents > 0
      ? {
          listSubtotalUsdCents: discounted.listSubtotalUsdCents,
          promoSavingsUsdCents: discounted.promoSavingsUsdCents,
          bulkPercent: discounted.bulkTier?.percent ?? null,
          bulkDiscountUsdCents: discounted.bulkDiscountUsdCents,
          bonusPercent: discounted.bonusPercent || null,
          bonusDiscountUsdCents: discounted.bonusDiscountUsdCents,
          promotions: Array.from(promotions.values())
        }
      : null;

  return {
    lines,
    listSubtotalUsdCents: discounted.listSubtotalUsdCents,
    subtotalUsdCents,
    discountUsdCents,
    discountDetails,
    promoSavingsUsdCents: discounted.promoSavingsUsdCents,
    bulkTier: discounted.bulkTier,
    bulkDiscountUsdCents: discounted.bulkDiscountUsdCents,
    bonusPercent: discounted.bonusPercent,
    bonusDiscountUsdCents: discounted.bonusDiscountUsdCents,
    nextTier: discounted.nextTier,
    tradeInCreditUsdCents,
    shippingUsdCents: input.shippingUsdCents,
    totalUsdCents,
    subtotalLocal: toLocal(subtotalUsdCents),
    discountLocal: toLocal(discountUsdCents),
    totalLocal: toLocal(totalUsdCents),
    tradeInCreditLocal: toLocal(tradeInCreditUsdCents)
  };
}

function buildOrderItems(orderId: string, lines: PricedLine[]): OrderItem[] {
  return lines.map((line, index) => ({
    id: `${orderId}-item-${index + 1}`,
    orderId,
    productId: line.item.productId,
    variantId: line.item.variantId,
    productSnapshot: { name: line.productName, brand: line.brand as OrderItem["productSnapshot"]["brand"], image: line.image },
    variantSnapshot: {
      storage: line.storage,
      color: line.color,
      condition: line.condition as OrderItem["variantSnapshot"]["condition"],
      sku: line.sku
    },
    quantity: line.item.quantity,
    unitPriceUsdCents: line.unitUsdCents,
    unitPriceLocal: line.unitLocal,
    purchaseType: line.item.purchaseType,
    configuration:
      line.item.installment || line.item.tradeIn || line.promotion
        ? {
            installment: line.item.installment ?? null,
            tradeIn: line.item.tradeIn ?? null,
            ...(line.promotion ? { promotion: line.promotion, listUnitUsdCents: line.listUnitUsdCents } : {})
          }
        : null
  }));
}

export async function createOrderIntent(input: {
  data: CreateOrderInput;
  userId: string | null;
  currency: CurrencyCode;
  unitsPerUsd: number;
  markupBps: number;
  promoConfig?: PromoConfig;
  bonus?: PersonalBonus | null;
}) {
  const country = getCountry(input.data.countryCode);
  const items: CartLineItem[] = input.data.items.map((item) => ({ ...item }));
  const pricing = priceCart({
    items,
    currency: input.currency,
    unitsPerUsd: input.unitsPerUsd,
    markupBps: input.markupBps,
    shippingUsdCents: country.shippingUsdCents,
    promoConfig: input.promoConfig,
    bonus: input.bonus
  });

  const now = new Date();
  const reference = createReference("ORD", now);
  const id = crypto.randomUUID();
  const purchaseType: PurchaseType = items.some((item) => item.purchaseType === "installment")
    ? "installment"
    : items.every((item) => item.purchaseType === "trade-in")
      ? "trade-in"
      : "full";

  const order: OrderIntent = {
    id,
    reference,
    userId: input.userId,
    customerName: input.data.fullName,
    phone: input.data.phone,
    email: input.data.email || null,
    countryCode: country.code,
    city: input.data.city,
    address: input.data.address ?? "",
    currency: input.currency,
    unitsPerUsd: input.unitsPerUsd,
    subtotalUsdCents: pricing.subtotalUsdCents,
    shippingUsdCents: pricing.shippingUsdCents,
    totalUsdCents: pricing.totalUsdCents,
    totalLocal: pricing.totalLocal,
    paymentMethod: input.data.paymentMethod,
    purchaseType,
    status: "pending-contact",
    notes: input.data.notes || null,
    discountUsdCents: pricing.discountUsdCents,
    discountDetails: pricing.discountDetails,
    createdAt: now.toISOString()
  };
  const orderItems = buildOrderItems(id, pricing.lines);

  const admin = getSupabaseAdminClient();
  if (admin) {
    const baseRow: Record<string, unknown> = {
      id: order.id,
      reference: order.reference,
      user_id: order.userId,
      customer_name: order.customerName,
      phone: order.phone,
      email: order.email,
      country_code: order.countryCode,
      city: order.city,
      address: order.address,
      currency: order.currency,
      units_per_usd: order.unitsPerUsd,
      subtotal_usd_cents: order.subtotalUsdCents,
      shipping_usd_cents: order.shippingUsdCents,
      total_usd_cents: order.totalUsdCents,
      total_local: order.totalLocal,
      payment_method: order.paymentMethod,
      purchase_type: order.purchaseType,
      status: order.status,
      notes: order.notes
    };
    // Discount columns arrive with migration 0008. Write them only when there is
    // a discount, and fall back to the base row on a database that predates them.
    let { error: orderError } = await admin
      .from("order_intents")
      .insert(
        order.discountUsdCents
          ? { ...baseRow, discount_usd_cents: order.discountUsdCents, discount_details: order.discountDetails }
          : baseRow
      );
    if (orderError && order.discountUsdCents && /discount_(usd_cents|details)/.test(orderError.message ?? "")) {
      ({ error: orderError } = await admin.from("order_intents").insert(baseRow));
    }
    if (orderError) {
      throw new OrderPersistenceError(`Could not save order: ${orderError.message}`, {
        code: orderError.code,
        details: orderError.details,
        hint: orderError.hint,
        stage: "order"
      });
    }

    const { error: itemsError } = await admin.from("order_items").insert(
      orderItems.map((item) => ({
        id: item.id,
        order_id: item.orderId,
        product_id: item.productId,
        variant_id: item.variantId,
        product_snapshot: item.productSnapshot,
        variant_snapshot: item.variantSnapshot,
        quantity: item.quantity,
        unit_price_usd_cents: item.unitPriceUsdCents,
        unit_price_local: item.unitPriceLocal,
        purchase_type: item.purchaseType,
        configuration: item.configuration
      }))
    );
    if (itemsError) {
      // Never leave an order intent behind without its lines: it would show up
      // in the console as a real order with no device attached.
      const { error: cleanupError } = await admin.from("order_intents").delete().eq("id", order.id);
      if (cleanupError) {
        console.error("[mahandi] could not roll back order %s after items failed", order.reference, cleanupError.message);
      }
      throw new OrderPersistenceError(`Could not save order items: ${itemsError.message}`, {
        code: itemsError.code,
        details: itemsError.details,
        hint: itemsError.hint,
        stage: "items"
      });
    }
  } else {
    memory.orders.set(order.id, order);
    memory.orderItems.set(order.id, orderItems);
  }

  return { order, items: orderItems };
}

export async function getOrderByReference(reference: string) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data: order } = await admin.from("order_intents").select("*").eq("reference", reference).maybeSingle();
    if (!order) return null;
    const { data: items } = await admin.from("order_items").select("*").eq("order_id", order.id);
    return { order: mapOrderRow(order), items: (items ?? []).map(mapOrderItemRow) };
  }
  const match = Array.from(memory.orders.values()).find((order) => order.reference === reference);
  if (!match) return null;
  return { order: match, items: memory.orderItems.get(match.id) ?? [] };
}

export async function listOrdersForUser(userId: string) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin
      .from("order_intents")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return (data ?? []).map(mapOrderRow);
  }
  return Array.from(memory.orders.values())
    .filter((order) => order.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function listAllOrders() {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin.from("order_intents").select("*").order("created_at", { ascending: false }).limit(200);
    return (data ?? []).map(mapOrderRow);
  }
  return Array.from(memory.orders.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function updateOrderStatus(reference: string, status: OrderStatus, note?: string) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin
      .from("order_intents")
      .update({ status, tracking_note: note ?? null, updated_at: new Date().toISOString() })
      .eq("reference", reference);
    if (error) throw new Error(error.message);
    return;
  }
  const match = Array.from(memory.orders.values()).find((order) => order.reference === reference);
  if (match) {
    match.status = status;
    if (note) match.trackingNote = note;
  }
}

export function computeOrderSummary(items: OrderItem[]) {
  return items.reduce(
    (acc, item) => {
      acc.units += item.quantity;
      acc.total += item.unitPriceUsdCents * item.quantity;
      return acc;
    },
    { units: 0, total: 0 }
  );
}

export function catalogSnapshot() {
  return CATALOG.map((product) => ({
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    from: Math.min(...product.variants.map((variant) => variant.priceUsdCents)),
    variants: product.variants.length
  }));
}

function mapOrderRow(row: Record<string, unknown>): OrderIntent {
  return {
    id: String(row.id),
    reference: String(row.reference),
    userId: (row.user_id as string | null) ?? null,
    customerName: String(row.customer_name),
    phone: String(row.phone),
    email: (row.email as string | null) ?? null,
    countryCode: String(row.country_code),
    city: String(row.city),
    address: String(row.address ?? ""),
    currency: row.currency as CurrencyCode,
    unitsPerUsd: Number(row.units_per_usd),
    subtotalUsdCents: Number(row.subtotal_usd_cents),
    shippingUsdCents: Number(row.shipping_usd_cents),
    totalUsdCents: Number(row.total_usd_cents),
    totalLocal: Number(row.total_local),
    paymentMethod: String(row.payment_method),
    purchaseType: row.purchase_type as PurchaseType,
    status: row.status as OrderStatus,
    notes: (row.notes as string | null) ?? null,
    trackingNote: (row.tracking_note as string | null) ?? null,
    finalPaidAmount: row.final_paid_amount != null ? Number(row.final_paid_amount) : null,
    finalPaidCurrency: (row.final_paid_currency as CurrencyCode | null) ?? null,
    reservationExpiresAt: (row.reservation_expires_at as string | null) ?? null,
    discountUsdCents: row.discount_usd_cents != null ? Number(row.discount_usd_cents) : 0,
    discountDetails: (row.discount_details as OrderDiscountDetails | null) ?? null,
    createdAt: String(row.created_at)
  };
}

function mapOrderItemRow(row: Record<string, unknown>): OrderItem {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    productId: (row.product_id as string | null) ?? null,
    variantId: (row.variant_id as string | null) ?? null,
    productSnapshot: row.product_snapshot as OrderItem["productSnapshot"],
    variantSnapshot: row.variant_snapshot as OrderItem["variantSnapshot"],
    quantity: Number(row.quantity),
    unitPriceUsdCents: Number(row.unit_price_usd_cents),
    unitPriceLocal: Number(row.unit_price_local),
    purchaseType: row.purchase_type as PurchaseType,
    configuration: (row.configuration as Record<string, unknown> | null) ?? null
  };
}
export type RecentPurchase = { productName: string; productSlug: string; image: string; city: string; countryCode: string; createdAt: string };

/**
 * Real recent orders for the storefront's "just reserved" notices.
 * Only the device, city and time are exposed — never a name or phone number —
 * and cancelled orders are skipped. Returns [] when there is nothing recent.
 */
export async function listRecentPurchases(hours = 72, limit = 8): Promise<RecentPurchase[]> {
  const since = new Date(Date.now() - hours * 3600_000).toISOString();
  const toPurchase = (productId: string | null, city: string, countryCode: string, createdAt: string): RecentPurchase | null => {
    const product = CATALOG.find((entry) => entry.id === productId);
    if (!product) return null;
    return { productName: product.name, productSlug: product.slug, image: product.image, city: city.trim().slice(0, 40), countryCode, createdAt };
  };

  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data: orders, error } = await admin
      .from("order_intents")
      .select("id, city, country_code, created_at, status")
      .gte("created_at", since)
      .neq("status", "cancelled")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !orders?.length) return [];
    const ids = orders.map((order) => order.id as string);
    const { data: items } = await admin.from("order_items").select("order_id, product_id").in("order_id", ids);
    const firstItem = new Map<string, string>();
    (items ?? []).forEach((item) => {
      if (!firstItem.has(item.order_id as string)) firstItem.set(item.order_id as string, item.product_id as string);
    });
    return orders
      .map((order) => toPurchase(firstItem.get(order.id as string) ?? null, String(order.city), String(order.country_code), String(order.created_at)))
      .filter((entry): entry is RecentPurchase => entry !== null);
  }

  return Array.from(memory.orders.values())
    .filter((order) => order.createdAt >= since && order.status !== "cancelled")
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, limit)
    .map((order) => toPurchase(memory.orderItems.get(order.id)?.[0]?.productId ?? null, order.city, order.countryCode, order.createdAt))
    .filter((entry): entry is RecentPurchase => entry !== null);
}
