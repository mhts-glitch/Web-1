import { NextResponse } from "next/server";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { z } from "zod";
import { getAiProvider } from "@/lib/ai/provider";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { getServerRegion } from "@/lib/region";
import { getCountry } from "@/lib/constants";
import { cookies } from "next/headers";
import { getRateSettings } from "@/lib/rates";
import { getSessionUser } from "@/lib/auth";
import { COMPANY } from "@/lib/constants";
import { trackRateLimit } from "@/lib/rate-limit";
import { getPromoConfig } from "@/lib/repository/promotions";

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

const HANDOFF_PATTERN = /(refund|dispute|damaged|broken on arrival|complaint|lawyer|wholesale|corporate order|invoice request|customs seized)/i;

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "ai-chat", 20, 60);
  if (limited) return limited;

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const [rates, user, promoConfig] = await Promise.all([getRateSettings(), getSessionUser(), getPromoConfig()]);
  const serverRegion = await getServerRegion({ profileCountry: user?.countryCode });

  // The visitor's own country selection must win over IP geolocation, otherwise
  // someone browsing from Kenya about a Uganda delivery gets wrong pricing.
  const jar = await cookies();
  const chosen = jar.get("mts-region")?.value;
  const chosenCountry = chosen ? getCountry(chosen) : null;
  const region = chosenCountry
    ? { ...serverRegion, country: chosenCountry, currency: chosenCountry.currency }
    : serverRegion;
  const unitsPerUsd = rates.rates[region.currency] ?? 1;
  const lastUserMessage = [...parsed.messages].reverse().find((message) => message.role === "user")?.content ?? "";
  const handoff = HANDOFF_PATTERN.test(lastUserMessage);

  const provider = getAiProvider();
  if (!provider) {
    return NextResponse.json({
      ok: false,
      enabled: false,
      reply: handoff
        ? "Let me connect you with a specialist who can handle this properly. Choose WhatsApp or live chat here, and our Mombasa team will pick it up."
        : `Our live assistant is not switched on yet, but a specialist can help right now on WhatsApp at ${COMPANY.phoneDisplay} — including exact pricing in ${region.currency} and delivery to ${region.country.name}.`,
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
        unitsPerUsd,
        city: jar.get("mts-city")?.value || undefined,
        abroad: serverRegion.abroad,
        promoConfig
      }),
      messages: await convertToModelMessages(uiMessages),
      temperature: 0.4,
      // Groq rejects several OpenAI-only tuning params, so nothing else is set here.
      maxOutputTokens: 700,
      abortSignal: AbortSignal.timeout(40_000)
    });

    const text = await result.text;
    return NextResponse.json({
      reply: handoff
        ? `${text}\n\nA specialist can take this further: choose WhatsApp or live chat below.`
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