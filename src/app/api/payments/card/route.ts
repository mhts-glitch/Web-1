import { NextResponse } from "next/server";
import { z } from "zod";
import { trackRateLimit } from "@/lib/rate-limit";
import { latestCardAttempt, startCardPayment, verifyCardPayment } from "@/lib/repository/card";
import { getPaymentOptions, logPaymentEvent } from "@/lib/repository/payments";
import { getSessionUser } from "@/lib/auth";
import { getServerRegion } from "@/lib/region";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reference = z.string().regex(/^MTS-ORD-\d{4}-[A-HJ-NP-Z2-9]{8}$/i);

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), reference, email: z.string().email().max(160).optional() }),
  z.object({ action: z.literal("verify"), reference })
]);

const noStore = { "Cache-Control": "no-store" };

/**
 * start  — opens Paystack's secure card page for the order (returns its URL).
 * verify — asks Paystack how the latest attempt ended (after the buyer returns).
 */
export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "card", 20, 60);
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  const ref = parsed.data.reference.toUpperCase();
  const region = await getServerRegion({});
  const country = region.ipCountry ?? null;

  try {
    if (parsed.data.action === "start") {
      const user = await getSessionUser();
      const options = await getPaymentOptions({ user, ipCountry: region.ipCountry, currency: "USD" });
      if (!options.card) {
        return NextResponse.json({ ok: false, error: "Card payment is not available here. Please choose another way to pay." }, { status: 400, headers: noStore });
      }
      const result = await startCardPayment({ reference: ref, email: parsed.data.email, test: options.test });
      // Failures are reported by the browser (it also sees network errors), so only starts are logged here.
      if (result.ok) {
        await logPaymentEvent({ reference: ref, method: "card", stage: "checkout", outcome: "started", provider: "paystack", test: options.test, country });
      }
      return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: noStore });
    }

    const attempt = await latestCardAttempt(ref);
    if (!attempt) return NextResponse.json({ ok: false, state: "none" }, { status: 404, headers: noStore });
    const outcome = await verifyCardPayment(attempt.provider_reference);
    if (outcome.state === "paid") {
      if (attempt.status !== "success") {
        await logPaymentEvent({ reference: ref, method: "card", stage: "paid", outcome: "succeeded", provider: "paystack", test: outcome.test, country });
      }
      return NextResponse.json({ ok: true, state: "paid", test: outcome.test }, { headers: noStore });
    }
    if (outcome.state === "failed") {
      if (attempt.status === "initialized") {
        await logPaymentEvent({
          reference: ref,
          method: "card",
          stage: "bank",
          outcome: "failed",
          provider: "paystack",
          paymentMethod: outcome.channel ?? null,
          reason: outcome.reason,
          test: outcome.test,
          country
        });
      }
      return NextResponse.json({ ok: false, state: "failed", error: outcome.reason }, { status: 422, headers: noStore });
    }
    if (outcome.state === "pending") return NextResponse.json({ ok: true, state: "pending" }, { status: 202, headers: noStore });
    return NextResponse.json({ ok: false, state: "none" }, { status: 404, headers: noStore });
  } catch (error) {
    console.error("[mahandi] card payment request failed", error);
    return NextResponse.json({ ok: false, error: "Card payment is unavailable right now. Please try again or choose another way to pay." }, { status: 502, headers: noStore });
  }
}
