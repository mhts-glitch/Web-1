import "server-only";
import { generateText } from "ai";
import { getAiProvider } from "./ai/provider";
import { getSupabaseAdminClient } from "./supabase/admin";
import { listWhatsappSubscribers } from "./repository/users";
import { COMPANY } from "./constants";
import { siteOrigin } from "./utils";

export type BroadcastKind = "announcement" | "promotion" | "new-device" | "restock";

/**
 * WhatsApp Business Platform (Cloud API).
 *
 * WhatsApp only lets a business start a conversation with an APPROVED TEMPLATE.
 * Create one in Meta Business Manager → WhatsApp Manager → Message templates:
 *   name: mahandi_update (or set WHATSAPP_TEMPLATE_NAME), category: Marketing,
 *   body: "Hello {{1}}, {{2}}"  — {{1}} = first name, {{2}} = the update text.
 * Until the four variables below are set, broadcasts fall back to one-tap
 * wa.me links the team sends from their own phone.
 */
export function cloudApiConfig() {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) return null;
  return {
    token,
    phoneNumberId,
    template: process.env.WHATSAPP_TEMPLATE_NAME || "mahandi_update",
    language: process.env.WHATSAPP_TEMPLATE_LANG || "en"
  };
}

/** Template parameters may not contain new lines, tabs or 4+ spaces. */
export function templateSafe(text: string, max = 900) {
  return text.replace(/[\r\n\t]+/g, " · ").replace(/ {4,}/g, "   ").trim().slice(0, max);
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}

async function sendTemplate(config: NonNullable<ReturnType<typeof cloudApiConfig>>, phone: string, name: string, message: string) {
  const response = await fetch(`https://graph.facebook.com/v21.0/${config.phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone.replace(/\D/g, ""),
      type: "template",
      template: {
        name: config.template,
        language: { code: config.language },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: templateSafe(firstName(name), 40) },
              { type: "text", text: templateSafe(message) }
            ]
          }
        ]
      }
    }),
    signal: AbortSignal.timeout(15_000)
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? `HTTP ${response.status}`);
  }
}

/** Sends one template message (e.g. a payment alert to the team's phone). Returns false if not configured or refused. */
export async function sendWhatsAppTemplate(phone: string, name: string, message: string) {
  const config = cloudApiConfig();
  if (!config) return false;
  try {
    await sendTemplate(config, phone, name, message);
    return true;
  } catch {
    return false;
  }
}

export type BroadcastResult = {
  id: string | null;
  channel: "cloud-api" | "manual";
  audience: number;
  sent: number;
  failed: number;
  status: "sent" | "partial" | "failed" | "draft";
  /** For the manual channel: one pre-filled link per subscriber. */
  links: Array<{ name: string; phone: string; url: string }>;
  errors: string[];
};

export async function sendBroadcast(input: { title: string; message: string; kind: BroadcastKind; actorId: string }): Promise<BroadcastResult> {
  const subscribers = await listWhatsappSubscribers();
  const config = cloudApiConfig();
  const fullMessage = `${input.message.trim()}\n\n${siteOrigin()} · Reply STOP to unsubscribe.`;

  let sent = 0;
  const errors: string[] = [];
  const links: BroadcastResult["links"] = [];

  if (config) {
    // Small batches keep well under Cloud API rate limits.
    for (let index = 0; index < subscribers.length; index += 5) {
      const batch = subscribers.slice(index, index + 5);
      const results = await Promise.allSettled(batch.map((person) => sendTemplate(config, person.phone, person.name, fullMessage)));
      results.forEach((result, offset) => {
        if (result.status === "fulfilled") sent += 1;
        else errors.push(`${batch[offset]?.phone}: ${result.reason instanceof Error ? result.reason.message : "failed"}`);
      });
    }
  } else {
    for (const person of subscribers) {
      const text = `Hello ${firstName(person.name)}! ${fullMessage}`;
      links.push({ name: person.name, phone: person.phone, url: `https://wa.me/${person.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}` });
    }
  }

  const failed = errors.length;
  const status: BroadcastResult["status"] = config
    ? subscribers.length === 0
      ? "sent"
      : sent === 0
        ? "failed"
        : failed
          ? "partial"
          : "sent"
    : "draft";

  let id: string | null = null;
  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data, error } = await admin
      .from("broadcasts")
      .insert({
        kind: input.kind,
        title: input.title.slice(0, 160),
        message: input.message.slice(0, 2000),
        channel: config ? "cloud-api" : "manual",
        audience_count: subscribers.length,
        sent_count: sent,
        failed_count: failed,
        status,
        results: errors.length ? { errors: errors.slice(0, 50) } : null,
        created_by: input.actorId
      })
      .select("id")
      .single();
    if (error) console.warn("[mahandi] broadcast log failed", error.message);
    id = (data as { id: string } | null)?.id ?? null;
  }

  return { id, channel: config ? "cloud-api" : "manual", audience: subscribers.length, sent, failed, status, links, errors: errors.slice(0, 10) };
}

export async function listBroadcasts() {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data, error } = await admin.from("broadcasts").select("*").order("created_at", { ascending: false }).limit(30);
  if (error) return [];
  return data as Array<{
    id: string;
    kind: BroadcastKind;
    title: string;
    message: string;
    channel: string;
    audience_count: number;
    sent_count: number;
    failed_count: number;
    status: string;
    created_at: string;
  }>;
}

const KIND_BRIEF: Record<BroadcastKind, string> = {
  announcement: "a general store announcement",
  promotion: "a limited-time discount or offer",
  "new-device": "a newly arrived device now in stock",
  restock: "a popular device that is back in stock"
};

/**
 * Drafts a WhatsApp update with the configured AI provider (Groq by default).
 * The model is told to use only the facts given, so it cannot invent prices.
 */
export async function draftBroadcastText(kind: BroadcastKind, facts: string): Promise<{ text: string; ai: boolean }> {
  const fallback = `${COMPANY.name}: ${facts.trim()} Reserve on our site or reply here and a specialist will help.`;
  const provider = getAiProvider();
  if (!provider) return { text: fallback, ai: false };
  try {
    const { text } = await generateText({
      model: provider.model,
      system: `You write short WhatsApp marketing updates for ${COMPANY.name}, an iPhone and Samsung dealer in ${COMPANY.location}.
Rules: 2-4 short sentences, under 450 characters, warm and premium, at most 2 emoji, no hashtags, no markdown.
Use ONLY the facts provided. Never invent prices, percentages, dates, stock levels or device names.
End with a call to action to shop on the website or reply to this message. Do not add a greeting; it is added automatically.`,
      prompt: `Write ${KIND_BRIEF[kind]} update. Facts:\n${facts.slice(0, 1500)}`,
      temperature: 0.5,
      maxOutputTokens: 300,
      abortSignal: AbortSignal.timeout(20_000)
    });
    return { text: text.trim() || fallback, ai: true };
  } catch (error) {
    console.warn("[mahandi] broadcast draft failed", error);
    return { text: fallback, ai: false };
  }
}
