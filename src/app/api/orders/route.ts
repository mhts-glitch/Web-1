import { NextResponse } from "next/server";
import { createOrderSchema } from "@/lib/validation";
import { createOrderIntent } from "@/lib/repository/orders";
import { getSessionUser } from "@/lib/auth";
import { getServerRegion } from "@/lib/region";
import { getRateSettings } from "@/lib/rates";
import { trackRateLimit } from "@/lib/rate-limit";
import { buildOrderWhatsAppLink } from "@/lib/whatsapp";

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

    return NextResponse.json({
      ok: true,
      order: {
        reference: order.reference,
        totalLocal: order.totalLocal,
        totalUsdCents: order.totalUsdCents,
        currency: order.currency,
        status: order.status
      },
      whatsappUrl: buildOrderWhatsAppLink(order, items),
      callUrl: "tel:+254713702027"
    });
  } catch (error) {
    console.error("[mahandi] order creation failed", error);
    return NextResponse.json(
      { ok: false, error: "We could not save your order intent. Please try again or contact us on WhatsApp." },
      { status: 500 }
    );
  }
}