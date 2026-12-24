import { NextResponse } from "next/server";
import { z } from "zod";
import { trackRateLimit } from "@/lib/rate-limit";
import { currentStripePayment, settleStripePayment, startStripePayment } from "@/lib/repository/stripe";
import { getPaymentOptions, logPaymentEvent, logStripeOutcome } from "@/lib/repository/payments";
import { getSessionUser } from "@/lib/auth";
import { getServerRegion } from "@/lib/region";
import { isAfricanTimeZone } from "@/lib/geo";
import { siteOrigin } from "@/lib/utils";
import { explainStripeError } from "@/lib/stripe/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const reference = z.string().regex(/^MTS-ORD-\d{4}-[A-HJ-NP-Z2-9]{8}$/i);

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), reference, email: z.string().email().max(160).optional(), timeZone: z.string().max(60).optional() }),
  z.object({ action: z.literal("verify"), reference })
]);

const noStore = { "Cache-Control": "no-store" };

/** Buyers come back to the address they started from, so previews and the live site both work. */
function returnOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  try {
    if (origin && host && new URL(origin).host === host) return origin;
  } catch {
    // Not a real origin; use the site's own address.
  }
  return siteOrigin();
}

/**
 * start  — opens Stripe's payment page for the order (returns its URL).
 * verify — asks Stripe how the payment ended (after the buyer returns).
 */
export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "stripe", 30, 60);
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  const ref = parsed.data.reference.toUpperCase();
  // Admin test mode only: failures name the exact Stripe problem (key rejected,
  // parameter refused, …) instead of a generic "try again" that hides the cause.
  let adminTest = false;

  try {
    if (parsed.data.action === "start") {
      const [region, user] = await Promise.all([getServerRegion({}), getSessionUser()]);
      const options = await getPaymentOptions({ user, ipCountry: region.ipCountry, ipContinent: region.ipContinent, currency: "USD" });
      adminTest = options.test;
      const abroad = options.card && (options.test || !isAfricanTimeZone(parsed.data.timeZone));
      if (!abroad) {
        return NextResponse.json(
          { ok: false, error: "Online payment is only for buyers outside Africa. If you are abroad, turn off any VPN and try again, or message us on WhatsApp." },
          { status: 403, headers: noStore }
        );
      }
      const result = await startStripePayment({
        reference: ref,
        email: parsed.data.email,
        test: options.test,
        origin: returnOrigin(request),
        ipCountry: region.ipCountry
      });
      // Failures are reported by the browser (it also sees network errors), so only starts are logged here.
      if (result.ok) {
        await logPaymentEvent({ reference: ref, method: "card", stage: "checkout", outcome: "started", provider: "stripe", test: options.test, country: region.ipCountry });
      }
      return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: noStore });
    }

    const payment = await currentStripePayment(ref);
    if (!payment) return NextResponse.json({ ok: false, state: "none" }, { status: 404, headers: noStore });
    const outcome = await settleStripePayment(payment);
    await logStripeOutcome(outcome);
    switch (outcome.status) {
      case "paid":
      case "review":
      case "disputed":
      case "partially_refunded":
        return NextResponse.json({ ok: true, state: "paid", test: payment.test }, { headers: noStore });
      case "refunded":
        return NextResponse.json({ ok: true, state: "refunded", test: payment.test }, { headers: noStore });
      case "processing":
        return NextResponse.json({ ok: true, state: "processing", test: payment.test }, { status: 202, headers: noStore });
      case "failed":
        return NextResponse.json({ ok: false, state: "failed", error: outcome.reason }, { status: 422, headers: noStore });
      default:
        return NextResponse.json({ ok: true, state: "open" }, { headers: noStore });
    }
  } catch (error) {
    console.error("[mahandi] Stripe payment request failed", error);
    return NextResponse.json(
      {
        ok: false,
        error: adminTest
          ? `Test mode: ${explainStripeError(error)}`
          : "Online payment is unavailable right now. Please try again in a minute or message us on WhatsApp."
      },
      { status: 502, headers: noStore }
    );
  }
}
