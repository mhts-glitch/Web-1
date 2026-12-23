import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { findStripePayment, readStripeWebhook, settleStripePayment } from "@/lib/repository/stripe";
import { logPaymentEvent, logStripeOutcome } from "@/lib/repository/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const idOf = (value: string | { id: string } | null | undefined) => (typeof value === "string" ? value : value?.id);

/**
 * Stripe calls this when a payment finishes, fails, is refunded or disputed,
 * even if the buyer closed the tab. The signature proves it came from Stripe;
 * the result is then read from Stripe again rather than from the body.
 * Any error answers 500, which makes Stripe send the event again later.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  try {
    const signed = await readStripeWebhook(raw, request.headers.get("stripe-signature"));
    if (!signed) return NextResponse.json({ ok: false }, { status: 401 });
    const { event, test } = signed;

    const object = event.data.object;
    const payment = event.type.startsWith("checkout.session.")
      ? await findStripePayment({ sessionId: (object as Stripe.Checkout.Session).id })
      : await findStripePayment({ paymentIntentId: idOf((object as { payment_intent?: string | { id: string } | null }).payment_intent) });
    // Not one of ours: the same Stripe account may take other payments.
    if (!payment || payment.test !== test) return NextResponse.json({ ok: true, ignored: true });

    const outcome = await settleStripePayment(payment);
    await logStripeOutcome(outcome);
    if (event.type === "refund.failed") {
      await logPaymentEvent({
        reference: payment.reference,
        method: "card",
        stage: "refund",
        outcome: "failed",
        provider: "stripe",
        reason: "The refund was rejected by the buyer's bank. Open it in the Stripe dashboard and arrange another way.",
        test
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[mahandi] Stripe webhook failed", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
