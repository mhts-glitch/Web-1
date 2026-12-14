import { NextResponse } from "next/server";
import { latestCardAttempt, verifyCardPayment, verifyWebhookSignature } from "@/lib/repository/card";
import { logPaymentEvent } from "@/lib/repository/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Paystack calls this when a payment finishes, even if the buyer closes the
 * tab. The signature proves it came from Paystack; the result is then fetched
 * from Paystack again rather than trusted from the body.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  const signed = verifyWebhookSignature(raw, request.headers.get("x-paystack-signature"));
  if (!signed) return NextResponse.json({ ok: false }, { status: 401 });

  let event: { event?: string; data?: { reference?: string; metadata?: { order_reference?: string } } } | null = null;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const providerReference = event?.data?.reference;
  if (event?.event !== "charge.success" || typeof providerReference !== "string" || providerReference.length > 80) {
    return NextResponse.json({ ok: true });
  }

  try {
    const orderRef = providerReference.replace(/-[0-9A-F]{6}$/, "");
    const before = await latestCardAttempt(orderRef);
    const outcome = await verifyCardPayment(providerReference);
    if (outcome.state === "paid" && before?.status !== "success") {
      await logPaymentEvent({ reference: orderRef, method: "card", stage: "paid", outcome: "succeeded", provider: "paystack", test: outcome.test });
    }
  } catch (error) {
    console.error("[mahandi] Paystack webhook check failed", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
