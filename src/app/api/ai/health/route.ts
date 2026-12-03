import { NextResponse } from "next/server";
import { getAiProvider, aiKeyWarnings, describeAiProvider } from "@/lib/ai/provider";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Proves the concierge is actually reachable from the deployment.
 *
 * Returns the resolved provider, the model id, and the real answer to a one-token
 * prompt. Anything wrong — wrong key variable, revoked key, model retired from
 * the free tier — surfaces here as a readable message instead of a silent
 * "assistant unavailable" in the widget.
 *
 * This route is read-only and requires CRON_SECRET in production so it cannot be
 * used to burn your Groq quota from outside.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const header = request.headers.get("authorization");
    const url = new URL(request.url);
    if (header !== `Bearer ${secret}` && url.searchParams.get("key") !== secret) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized. Pass ?key=CRON_SECRET or an Authorization Bearer header." },
        { status: 401 }
      );
    }
  }

  const provider = getAiProvider();
  const warnings = aiKeyWarnings();

  if (!provider) {
    return NextResponse.json({
      ok: false,
      configured: false,
      error: "No AI key found. Set GROQ_API_KEY (console.groq.com/keys) in Vercel for Production and redeploy.",
      warnings
    });
  }

  const started = Date.now();
  try {
    const result = await Promise.race([
      // One short generation — enough to prove auth and model routing.
      (async () => {
        const { generateText } = await import("ai");
        return generateText({
          model: provider.model,
          prompt: "Reply with the single word: ready",
          maxOutputTokens: 16,
          abortSignal: AbortSignal.timeout(20_000)
        });
      })(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Timed out after 25s")), 25_000))
    ]);

    return NextResponse.json({
      ok: true,
      configured: true,
      provider: provider.name,
      model: provider.modelId,
      reported: describeAiProvider(),
      latencyMs: Date.now() - started,
      sample: result.text.trim().slice(0, 80),
      warnings
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const hint = /401|invalid api key|unauthorized/i.test(message)
      ? "The key was rejected. Confirm it is a Groq key from console.groq.com/keys and that it was added to this environment."
      : /404|model|decommission|not found/i.test(message)
        ? "The model id is not available on your plan. Set GROQ_MODEL to openai/gpt-oss-20b or openai/gpt-oss-120b."
        : /429|rate/i.test(message)
          ? "Free-tier rate limit reached (30 req/min, 1,000 req/day). Try again in a minute."
          : undefined;

    return NextResponse.json(
      {
        ok: false,
        configured: true,
        provider: provider.name,
        model: provider.modelId,
        latencyMs: Date.now() - started,
        error: message.slice(0, 300),
        hint,
        warnings
      },
      { status: 200 }
    );
  }
}
