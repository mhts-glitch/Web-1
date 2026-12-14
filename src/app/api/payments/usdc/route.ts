import { NextResponse } from "next/server";
import { z } from "zod";
import { trackRateLimit } from "@/lib/rate-limit";
import { getUsdcPayment, registerPayer, verifyUsdcPayment } from "@/lib/repository/usdc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reference = z.string().regex(/^MTS-ORD-\d{4}-[A-HJ-NP-Z2-9]{8}$/);
const token = z.string().min(16).max(100);

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), reference, token, payer: z.string().regex(/^0x[0-9a-fA-F]{40}$/) }),
  z.object({ action: z.literal("verify"), reference, token, txHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/) })
]);

const noStore = { "Cache-Control": "no-store" };

/** The buyer's browser reads the amount and our address (needs the order's secret). */
export async function GET(request: Request) {
  const limited = await trackRateLimit(request, "usdc-read", 60, 60);
  if (limited) return limited;
  const url = new URL(request.url);
  const ref = reference.safeParse(url.searchParams.get("reference")?.toUpperCase());
  const secret = token.safeParse(request.headers.get("x-usdc-token"));
  if (!ref.success || !secret.success) return NextResponse.json({ ok: false }, { status: 400 });
  const payment = await getUsdcPayment(ref.data, secret.data);
  if (!payment) return NextResponse.json({ ok: false, error: "Payment not found" }, { status: 404, headers: noStore });
  return NextResponse.json({ ok: true, payment }, { headers: noStore });
}

/**
 * start  — records the wallet the buyer pays from, just before they send.
 * verify — checks the transaction on Base; the order is paid only when it passes.
 */
export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "usdc", 40, 60);
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  const input = { ...parsed.data, reference: parsed.data.reference.toUpperCase() };

  try {
    if (input.action === "start") {
      const result = await registerPayer(input.reference, input.token, input.payer);
      return NextResponse.json(result.ok ? { ok: true, payment: result.payment } : { ok: false, error: result.error }, {
        status: result.ok ? 200 : 400,
        headers: noStore
      });
    }
    const outcome = await verifyUsdcPayment(input.reference, input.token, input.txHash);
    if (outcome.state === "not-found") return NextResponse.json({ ok: false, error: "Payment not found" }, { status: 404, headers: noStore });
    if (outcome.state === "confirmed") return NextResponse.json({ ok: true, state: "confirmed", payment: outcome.payment }, { headers: noStore });
    if (outcome.state === "pending") return NextResponse.json({ ok: true, state: "pending", reason: outcome.reason }, { status: 202, headers: noStore });
    return NextResponse.json({ ok: false, state: "rejected", error: outcome.reason }, { status: 422, headers: noStore });
  } catch (error) {
    console.error("[mahandi] USDC payment check failed", error);
    return NextResponse.json({ ok: false, error: "Could not check the payment right now. It is safe to try again." }, { status: 502, headers: noStore });
  }
}
