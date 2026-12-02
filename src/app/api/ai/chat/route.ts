import { NextResponse } from "next/server";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { z } from "zod";
import { getAiProvider } from "@/lib/ai/provider";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { getServerRegion } from "@/lib/region";
import { getRateSettings } from "@/lib/rates";
import { getSessionUser } from "@/lib/auth";
import { COMPANY } from "@/lib/constants";
import { trackRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 45;

const bodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        content: z.string().max(4000)
      })
    )
    .min(1)
    .max(30),
  threadId: z.string().uuid().nullable().optional()
});

const HANDOFF_PATTERN = /(refund|dispute|damaged|broken on arrival|complaint|lawyer|bulk order|wholesale|invoice request|customs seized)/i;

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "ai-chat", 20, 60);
  if (limited) return limited;

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const [region, rates, user] = await Promise.all([getServerRegion(), getRateSettings(), getSessionUser()]);
  const unitsPerUsd = rates.rates[region.currency] ?? 1;
  const lastUserMessage = [...parsed.messages].reverse().find((message) => message.role === "user")?.content ?? "";
  const handoff = HANDOFF_PATTERN.test(lastUserMessage);

  const provider = getAiProvider();
  if (!provider) {
    return NextResponse.json({
      reply: handoff
        ? "Let me connect you with a specialist who can handle this properly. Tap below and our Mombasa team will pick it up on WhatsApp."
        : `Our AI concierge is not yet enabled on this deployment, but a specialist can help right now on WhatsApp at ${COMPANY.phoneDisplay} — including exact pricing in ${region.currency} and delivery to ${region.country.name}.`,
      handoff: true
    });
  }

  try {
    const uiMessages: UIMessage[] = parsed.messages.map((message, index) => ({
      id: `msg-${index}`,
      role: message.role === "system" ? "user" : message.role,
      parts: [{ type: "text", text: message.content }]
    }));

    const result = streamText({
      model: provider.model,
      system: buildSystemPrompt({
        countryName: region.country.name,
        currency: region.currency,
        rates: rates.rates,
        unitsPerUsd
      }),
      messages: await convertToModelMessages(uiMessages),
      temperature: 0.4,
      maxOutputTokens: 700,
      abortSignal: AbortSignal.timeout(40_000)
    });

    const text = await result.text;
    return NextResponse.json({
      reply: handoff
        ? `${text}\n\nA human specialist can take this further — tap “Talk to a specialist”.`
        : text,
      handoff,
      threadId: parsed.threadId ?? null,
      provider: provider.name,
      context: { country: region.country.code, currency: region.currency, signedIn: Boolean(user) }
    });
  } catch (error) {
    console.error("[mahandi] AI chat failed", error);
    return NextResponse.json({
      reply: `I could not reach the assistant just now. Please tap WhatsApp and a specialist will answer directly — or call ${COMPANY.phoneDisplay}.`,
      handoff: true
    });
  }
}