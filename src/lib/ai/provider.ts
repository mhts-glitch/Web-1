import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";

export type AiProviderName = "openai" | "anthropic";

export function getAiProvider() {
  const preferred = (process.env.AI_PROVIDER ?? "").toLowerCase();
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);

  const resolve = (): AiProviderName | null => {
    if (preferred === "anthropic" && hasAnthropic) return "anthropic";
    if (preferred === "openai" && hasOpenAi) return "openai";
    if (hasOpenAi) return "openai";
    if (hasAnthropic) return "anthropic";
    return null;
  };

  const name = resolve();
  if (!name) return null;

  if (name === "anthropic") {
    const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    return {
      name,
      model: anthropic(process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5"),
      label: "MAHANDI Concierge"
    };
  }

  const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return {
    name,
    model: openai(process.env.OPENAI_MODEL ?? "gpt-4.1-mini"),
    label: "MAHANDI Concierge"
  };
}