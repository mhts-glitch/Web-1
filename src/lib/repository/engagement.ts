import "server-only";
import { createReference } from "../reference";
import { getSupabaseAdminClient } from "../supabase/admin";
import type { ChatMessage, ChatThread } from "../types";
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
      order_reference: data.orderReference ?? null,
      email: data.email || null,
      verified: false,
      status: "pending"
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return row;
}

/** Every review submitted against a given order reference. */
export async function getReviewsByReference(reference: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("reviews")
    .select("id, rating, title, body, status, verified, created_at, product_name")
    .ilike("order_reference", reference.trim())
    .order("created_at", { ascending: false });
  return data ?? [];
}

/** Published reviews for the public wall, newest first. */
export async function listPublishedReviews(limit = 200) {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("reviews")
    .select("*")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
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

export async function approveReview(id: string, verified: boolean) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  const { error } = await admin.from("reviews").update({ status: "published", verified }).eq("id", id);
  if (error) throw new Error(error.message);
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
