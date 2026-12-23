import "server-only";
import { unstable_cache } from "next/cache";
import { createReference } from "../reference";
import { getSupabaseAdminClient } from "../supabase/admin";
import type { ChatMessage, ChatThread, Review } from "../types";
import { TEST_ORDER_NOTE } from "../usdc-shared";
import type { AlertInput, ReviewInput } from "../validation";
import { memory } from "./memory";

export async function saveAlert(data: AlertInput) {
  const id = crypto.randomUUID();
  const record = {
    id,
    productId: data.productId,
    variantId: data.variantId ?? null,
    phone: data.phone,
    email: data.email || null,
    targetPriceUsdCents: data.targetPriceUsdCents ?? null,
    alertType: data.alertType,
    status: "active" as const,
    createdAt: new Date().toISOString()
  };
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("price_alerts").insert({
      id,
      product_id: record.productId,
      variant_id: record.variantId,
      phone: record.phone,
      email: record.email,
      target_price_usd_cents: record.targetPriceUsdCents,
      alert_type: record.alertType,
      status: record.status
    });
    if (error) throw new Error(error.message);
  } else {
    memory.alerts.set(id, record);
  }
  return record;
}

export async function listAlerts() {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin.from("price_alerts").select("*").order("created_at", { ascending: false }).limit(300);
    return data ?? [];
  }
  return Array.from(memory.alerts.values());
}

export async function createReview(data: ReviewInput) {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return { ...data, id: crypto.randomUUID(), verified: false, createdAt: new Date().toISOString(), pending: true };
  }
  const { data: row, error } = await admin
    .from("reviews")
    .insert({
      customer_name: data.customerName,
      country: data.country,
      rating: data.rating,
      title: data.title,
      body: data.body,
      product_name: data.productName ?? null,
      order_reference: data.orderReference || null,
      email: data.email || null,
      city: data.city || null,
      verified: false,
      status: "pending"
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return row;
}

/** Reviews submitted against an order reference, optionally only those from one email address. */
export async function getReviewsByReference(reference: string, email?: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("reviews")
    .select("id, rating, title, body, status, verified, created_at, product_name, email")
    .ilike("order_reference", likeExact(reference.trim()))
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  return email ? rows.filter((row) => row.email?.trim().toLowerCase() === email.trim().toLowerCase()) : rows;
}

/** Escapes LIKE wildcards, so "%" matches a percent sign and not every row. */
const likeExact = (value: string) => value.replace(/[\\%_]/g, "\\$&");

async function loadPublishedReviews(): Promise<Review[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("reviews")
    // Public columns only: never the reviewer's email or order reference.
    .select("id, customer_name, country, city, rating, title, body, product_name, verified, created_at")
    .eq("status", "published")
    // Every published review shows, including operator-approved ones collected
    // outside the form (no email/order reference). The old sample rows this
    // filter used to hide were deleted by migration 0014.
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    customerName: row.customer_name,
    country: row.country,
    city: row.city ?? undefined,
    rating: row.rating,
    title: row.title,
    body: row.body,
    productName: row.product_name ?? undefined,
    verified: row.verified,
    createdAt: row.created_at
  }));
}

export const REVIEWS_TAG = "published-reviews";
const cachedPublishedReviews = unstable_cache(loadPublishedReviews, ["published-reviews-v2"], { revalidate: 300, tags: [REVIEWS_TAG] });

/** Customers' published reviews for the public wall, newest first. Never throws. */
export async function listPublishedReviews(): Promise<Review[]> {
  try {
    return await cachedPublishedReviews();
  } catch (error) {
    console.warn("[mahandi] reviews unavailable", error);
    return [];
  }
}

export async function listPendingReviews() {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("reviews")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(100);
  return data ?? [];
}

/** Publishes a review. It is marked verified only when its reference belongs to a delivered order. */
export async function publishReview(id: string): Promise<{ verified: boolean }> {
  const admin = getSupabaseAdminClient();
  if (!admin) return { verified: false };
  const { data: review, error: readError } = await admin.from("reviews").select("order_reference").eq("id", id).maybeSingle();
  if (readError) throw new Error(readError.message);
  if (!review) throw new Error("This review no longer exists.");

  let verified = false;
  const reference = review.order_reference?.trim().toUpperCase();
  if (reference) {
    const { data: order } = await admin.from("order_intents").select("status, notes").eq("reference", reference).maybeSingle();
    verified = order?.status === "delivered" && !(order.notes ?? "").includes(TEST_ORDER_NOTE);
  }
  const { error } = await admin.from("reviews").update({ status: "published", verified }).eq("id", id);
  if (error) throw new Error(error.message);
  return { verified };
}

/** Reject a review, or take a previously published one down. */
export async function setReviewStatus(id: string, status: "pending" | "published" | "rejected", verified?: boolean) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  const patch: Record<string, unknown> = { status };
  if (typeof verified === "boolean") patch.verified = verified;
  const { error } = await admin.from("reviews").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function ensureThread(input: {
  userId?: string | null;
  visitorName?: string;
  subject: string;
}): Promise<ChatThread> {
  const admin = getSupabaseAdminClient();
  const thread: ChatThread = {
    id: crypto.randomUUID(),
    userId: input.userId ?? null,
    visitorName: input.visitorName ?? null,
    subject: input.subject,
    status: "open",
    lastMessageAt: new Date().toISOString(),
    createdAt: new Date().toISOString()
  };
  if (admin) {
    const { data, error } = await admin
      .from("chat_threads")
      .insert({
        user_id: thread.userId,
        visitor_name: thread.visitorName,
        subject: thread.subject,
        status: "open",
        reference: createReference("CHT")
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return {
      ...thread,
      id: String(data.id),
      createdAt: String(data.created_at)
    };
  }
  memory.threads.set(thread.id, thread);
  memory.messages.set(thread.id, []);
  return thread;
}

export async function listThreads() {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin.from("chat_threads").select("*").order("last_message_at", { ascending: false }).limit(100);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      userId: (row.user_id as string | null) ?? null,
      visitorName: (row.visitor_name as string | null) ?? null,
      subject: String(row.subject),
      status: row.status as ChatThread["status"],
      lastMessageAt: String(row.last_message_at),
      createdAt: String(row.created_at)
    }));
  }
  return Array.from(memory.threads.values()).sort((a, b) => (a.lastMessageAt < b.lastMessageAt ? 1 : -1));
}

export async function listMessages(threadId: string): Promise<ChatMessage[]> {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin
      .from("chat_messages")
      .select("*")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true })
      .limit(300);
    return (data ?? []).map((row) => ({
      id: String(row.id),
      threadId: String(row.thread_id),
      senderType: row.sender_type as ChatMessage["senderType"],
      senderId: (row.sender_id as string | null) ?? null,
      body: String(row.body),
      metadata: (row.metadata as Record<string, unknown> | null) ?? null,
      readAt: (row.read_at as string | null) ?? null,
      createdAt: String(row.created_at)
    }));
  }
  return memory.messages.get(threadId) ?? [];
}

export async function postMessage(input: {
  threadId: string;
  senderType: ChatMessage["senderType"];
  senderId?: string | null;
  body: string;
  metadata?: Record<string, unknown> | null;
}) {
  const message: ChatMessage = {
    id: crypto.randomUUID(),
    threadId: input.threadId,
    senderType: input.senderType,
    senderId: input.senderId ?? null,
    body: input.body,
    metadata: input.metadata ?? null,
    createdAt: new Date().toISOString()
  };
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("chat_messages").insert({
      thread_id: message.threadId,
      sender_type: message.senderType,
      sender_id: message.senderId,
      body: message.body,
      metadata: message.metadata
    });
    if (error) throw new Error(error.message);
    await admin
      .from("chat_threads")
      .update({ last_message_at: new Date().toISOString(), status: "open" })
      .eq("id", message.threadId);
  } else {
    const list = memory.messages.get(message.threadId) ?? [];
    list.push(message);
    memory.messages.set(message.threadId, list);
    const thread = memory.threads.get(message.threadId);
    if (thread) thread.lastMessageAt = message.createdAt;
  }
  return message;
}

export async function setThreadStatus(threadId: string, status: ChatThread["status"]) {
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("chat_threads").update({ status }).eq("id", threadId);
    if (error) throw new Error(error.message);
    return;
  }
  const thread = memory.threads.get(threadId);
  if (thread) thread.status = status;
}
