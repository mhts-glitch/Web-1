import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";

export type AiProviderName = "groq" | "openai" | "anthropic";

/**
 * Groq exposes an OpenAI-compatible endpoint, so it reuses the OpenAI client
 * with a different base URL. Model IDs on Groq are namespaced
 * (`openai/gpt-oss-120b`), which is why the default is not a bare name.
 */
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";

const isGroq = (key?: string) => Boolean(key && key.startsWith("gsk_"));

export function getAiProvider() {
  const preferred = (process.env.AI_PROVIDER ?? "").toLowerCase();
  const groqKey = process.env.GROQ_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

  const available: AiProviderName[] = [];
  if (groqKey) available.push("groq");
  if (openAiKey) available.push("openai");
  if (anthropicKey) available.push("anthropic");

  const resolve = (): AiProviderName | null => {
    if (preferred === "groq" && groqKey) return "groq";
    if (preferred === "openai" && openAiKey) return "openai";
    if (preferred === "anthropic" && anthropicKey) return "anthropic";
    // Groq is free-tier first: prefer it when configured, unless AI_PROVIDER says otherwise.
    return available[0] ?? null;
  };

  const name = resolve();
  if (!name) return null;

  if (name === "anthropic") {
    const anthropic = createAnthropic({ apiKey: anthropicKey });
    return {
      name,
      model: anthropic(process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5"),
      label: "Amani · MAHANDI Concierge",
      modelId: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5"
    };
  }

  if (name === "groq") {
    const groq = createOpenAI({ apiKey: groqKey, baseURL: GROQ_BASE_URL });
    const modelId = process.env.GROQ_MODEL ?? GROQ_DEFAULT_MODEL;
    // Groq rejects some OpenAI-only params, so the chat route keeps requests plain.
    return { name, model: groq.chat(modelId), label: "Amani · MAHANDI Concierge", modelId };
  }

  const openai = createOpenAI({ apiKey: openAiKey });
  const modelId = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
  return { name, model: openai(modelId), label: "Amani · MAHANDI Concierge", modelId };
}

/** Used by the admin console and by the diagnostics route. */
export function describeAiProvider() {
  if (process.env.GROQ_API_KEY) {
    return `groq · ${process.env.GROQ_MODEL ?? GROQ_DEFAULT_MODEL}`;
  }
  if (process.env.OPENAI_API_KEY) return `openai · ${process.env.OPENAI_MODEL ?? "gpt-4.1-mini"}`;
  if (process.env.ANTHROPIC_API_KEY) return `anthropic · ${process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5"}`;
  return null;
}

/** A key pasted into the wrong variable is the most common setup mistake. */
export function aiKeyWarnings() {
  const warnings: string[] = [];
  if (isGroq(process.env.OPENAI_API_KEY)) {
    warnings.push("OPENAI_API_KEY looks like a Groq key (starts with gsk_) — move it to GROQ_API_KEY");
  }
  if (process.env.GROQ_API_KEY && !isGroq(process.env.GROQ_API_KEY)) {
    warnings.push("GROQ_API_KEY does not look like a Groq key (expected prefix gsk_)");
  }
  return warnings;
}
