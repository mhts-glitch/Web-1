import { NextResponse } from "next/server";
import { createOrderSchema } from "@/lib/validation";
import { createOrderIntent } from "@/lib/repository/orders";
import { getSessionUser } from "@/lib/auth";
import { getServerRegion } from "@/lib/region";
import { getRateSettings } from "@/lib/rates";
import { trackRateLimit } from "@/lib/rate-limit";
import { buildOrderMessage, whatsappUrl } from "@/lib/whatsapp";
import { getCountry } from "@/lib/constants";
import { classifyOrderFailure, orderFailureStatus } from "@/lib/order-failures";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "orders", 8, 600);
  if (limited) return limited;

  let payload;
  try {
    payload = createOrderSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Please check your details." },
      { status: 400 }
    );
  }

  const [region, rates, user] = await Promise.all([getServerRegion(), getRateSettings(), getSessionUser()]);
  const unitsPerUsd = rates.rates[region.currency] ?? 1;

  try {
    const { order, items } = await createOrderIntent({
      data: payload,
      userId: user?.id ?? null,
      currency: region.currency,
      unitsPerUsd,
      markupBps: rates.markupBps
    });

    const whatsappText = buildOrderMessage({
      reference: order.reference,
      items,
      totalLocal: order.totalLocal,
      totalUsdCents: order.totalUsdCents,
      currency: order.currency,
      countryName: getCountry(order.countryCode).name,
      city: order.city,
      paymentMethod: order.paymentMethod,
      purchaseType: order.purchaseType,
      address: order.address,
      notes: order.notes ?? undefined
    });

    return NextResponse.json({
      ok: true,
      order: {
        reference: order.reference,
        totalLocal: order.totalLocal,
        totalUsdCents: order.totalUsdCents,
        currency: order.currency,
        status: order.status
      },
      whatsappUrl: whatsappUrl(whatsappText),
      whatsappText,
      callUrl: "tel:+254713702027"
    });
  } catch (error) {
    // The customer gets a specific next step; the operator gets the database
    // error code and text in the function logs. Check /api/health/db when this
    // fires — it names the missing table or key without reading the logs.
    const failure = classifyOrderFailure(error);
    console.error(`[mahandi] order creation failed (${failure.code})`, failure.detail, error);
    return NextResponse.json(
      { ok: false, error: failure.message, code: failure.code },
      { status: orderFailureStatus(failure.code) }
    );
  }
}
