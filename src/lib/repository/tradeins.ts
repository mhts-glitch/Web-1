import "server-only";
import { getCountry } from "../constants";
import { estimateTradeIn } from "../currency";
import { getProductBySlug, getTradeInBaseValue } from "../data/catalog";
import { createReference } from "../reference";
import { getSupabaseAdminClient } from "../supabase/admin";
import type { InstallmentApplication, TradeInRequest } from "../types";
import type { InstallmentInput, TradeInInput } from "../validation";
import { memory } from "./memory";

export async function createTradeInRequest(data: TradeInInput, userId: string | null) {
  const base = getTradeInBaseValue(data.currentModel || data.targetProductSlug || "");
  const estimate = estimateTradeIn({
    baseValueUsdCents: base,
    batteryHealth: data.batteryHealth,
    screenCondition: data.screenCondition,
    bodyCondition: data.bodyCondition
  });
  const reference = createReference("TRD");
  const request: TradeInRequest = {
    id: crypto.randomUUID(),
    reference,
    userId,
    customerName: data.fullName,
    phone: data.phone,
    countryCode: data.countryCode,
    currentBrand: data.currentBrand,
    currentModel: data.currentModel,
    storage: data.storage,
    batteryHealth: data.batteryHealth,
    screenCondition: data.screenCondition,
    bodyCondition: data.bodyCondition,
    targetProductSlug: data.targetProductSlug || null,
    estimateMinUsdCents: estimate.minUsdCents,
    estimateMaxUsdCents: estimate.maxUsdCents,
    status: "submitted",
    createdAt: new Date().toISOString()
  };

  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("trade_in_requests").insert({
      id: request.id,
      reference: request.reference,
      user_id: request.userId,
      customer_name: request.customerName,
      phone: request.phone,
      country_code: request.countryCode,
      current_brand: request.currentBrand,
      current_model: request.currentModel,
      storage: request.storage,
      battery_health: request.batteryHealth,
      screen_condition: request.screenCondition,
      body_condition: request.bodyCondition,
      target_product_slug: request.targetProductSlug,
      estimate_min_usd_cents: request.estimateMinUsdCents,
      estimate_max_usd_cents: request.estimateMaxUsdCents,
      status: request.status
    });
    if (error) throw new Error(error.message);
  } else {
    memory.tradeIns.set(request.id, request);
  }
  return request;
}

export async function listTradeIns() {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin.from("trade_in_requests").select("*").order("created_at", { ascending: false }).limit(200);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      reference: String(row.reference),
      userId: (row.user_id as string | null) ?? null,
      customerName: String(row.customer_name),
      phone: String(row.phone),
      countryCode: String(row.country_code),
      currentBrand: row.current_brand as TradeInRequest["currentBrand"],
      currentModel: String(row.current_model),
      storage: String(row.storage),
      batteryHealth: Number(row.battery_health),
      screenCondition: String(row.screen_condition),
      bodyCondition: String(row.body_condition),
      targetProductSlug: (row.target_product_slug as string | null) ?? null,
      estimateMinUsdCents: Number(row.estimate_min_usd_cents),
      estimateMaxUsdCents: Number(row.estimate_max_usd_cents),
      approvedValueUsdCents: row.approved_value_usd_cents != null ? Number(row.approved_value_usd_cents) : null,
      status: row.status as TradeInRequest["status"],
      adminNotes: (row.admin_notes as string | null) ?? null,
      createdAt: String(row.created_at)
    })) satisfies TradeInRequest[];
  }
  return Array.from(memory.tradeIns.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function updateTradeIn(id: string, status: TradeInRequest["status"], approvedValueUsdCents?: number | null, adminNotes?: string) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin
      .from("trade_in_requests")
      .update({
        status,
        approved_value_usd_cents: approvedValueUsdCents ?? null,
        admin_notes: adminNotes ?? null,
        updated_at: new Date().toISOString()
      })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const match = memory.tradeIns.get(id);
  if (match) {
    match.status = status;
    if (approvedValueUsdCents != null) match.approvedValueUsdCents = approvedValueUsdCents;
    if (adminNotes) match.adminNotes = adminNotes;
  }
}

export async function createInstallmentApplication(
  data: InstallmentInput,
  userId: string | null,
  monthlyLocal: number,
  currency: InstallmentApplication["currency"]
) {
  const product = getProductBySlug(data.productSlug);
  const reference = createReference("INS");
  const application: InstallmentApplication = {
    id: crypto.randomUUID(),
    reference,
    userId,
    customerName: data.fullName,
    phone: data.phone,
    countryCode: data.countryCode,
    productSlug: data.productSlug,
    variantId: data.variantId,
    depositPercent: data.depositPercent,
    months: data.months,
    monthlyLocal,
    currency,
    status: "submitted",
    createdAt: new Date().toISOString()
  };

  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("installment_applications").insert({
      id: application.id,
      reference: application.reference,
      user_id: application.userId,
      customer_name: application.customerName,
      phone: application.phone,
      country_code: application.countryCode,
      product_slug: application.productSlug,
      product_name: product?.name ?? application.productSlug,
      variant_id: application.variantId,
      deposit_percent: application.depositPercent,
      months: application.months,
      monthly_local: application.monthlyLocal,
      currency: application.currency,
      status: application.status
    });
    if (error) throw new Error(error.message);
  } else {
    memory.installments.set(application.id, application);
  }
  return { application, country: getCountry(data.countryCode) };
}

export async function listInstallments() {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin
      .from("installment_applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      reference: String(row.reference),
      userId: (row.user_id as string | null) ?? null,
      customerName: String(row.customer_name),
      phone: String(row.phone),
      countryCode: String(row.country_code),
      productSlug: String(row.product_slug),
      variantId: String(row.variant_id),
      depositPercent: Number(row.deposit_percent),
      months: Number(row.months),
      monthlyLocal: Number(row.monthly_local),
      currency: row.currency as InstallmentApplication["currency"],
      status: row.status as InstallmentApplication["status"],
      adminNotes: (row.admin_notes as string | null) ?? null,
      createdAt: String(row.created_at)
    })) satisfies InstallmentApplication[];
  }
  return Array.from(memory.installments.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function updateInstallment(id: string, status: InstallmentApplication["status"], adminNotes?: string) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin
      .from("installment_applications")
      .update({ status, admin_notes: adminNotes ?? null, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const match = memory.installments.get(id);
  if (match) {
    match.status = status;
    if (adminNotes) match.adminNotes = adminNotes;
  }
}
