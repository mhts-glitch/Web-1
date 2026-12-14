import { NextResponse } from "next/server";
import { createOrderSchema } from "@/lib/validation";
import { createOrderIntent, updateOrderStatus } from "@/lib/repository/orders";
import { getActiveBonus, markBonusUsed } from "@/lib/repository/spin";
import { getPromoConfig } from "@/lib/repository/promotions";
import { formatMoney } from "@/lib/currency";
import { getSessionUser } from "@/lib/auth";
import { getServerRegion } from "@/lib/region";
import { getRateSettings } from "@/lib/rates";
import { trackRateLimit } from "@/lib/rate-limit";
import { buildOrderMessage, whatsappUrl } from "@/lib/whatsapp";
import { COMPANY, getCountry } from "@/lib/constants";
import { classifyOrderFailure, orderFailureStatus } from "@/lib/order-failures";
import { USDC_METHOD_NAME, usdToUnits, usdcRegionAllowed } from "@/lib/usdc-shared";
import { createUsdcPayment, isUsdcConfigured } from "@/lib/repository/usdc";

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

  const [rates, user, promoConfig] = await Promise.all([getRateSettings(), getSessionUser(), getPromoConfig()]);
  const region = await getServerRegion({ profileCountry: user?.countryCode });
  const bonus = await getActiveBonus(user?.id).catch(() => null);
  const unitsPerUsd = rates.rates[region.currency] ?? 1;

  // USDC is offered only to US and European visitors on USD pricing, for
  // outright purchases. The browser hides it elsewhere; this is the real check.
  const payingUsdc = payload.paymentMethod === USDC_METHOD_NAME;
  if (payingUsdc) {
    const allowed =
      isUsdcConfigured() &&
      usdcRegionAllowed({ ipCountry: region.ipCountry, currency: region.currency }) &&
      payload.items.every((item) => item.purchaseType === "full");
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "USDC payment is not available for this order. Please choose another payment method." },
        { status: 400 }
      );
    }
  }

  try {
    const { order, items } = await createOrderIntent({
      data: payload,
      userId: user?.id ?? null,
      currency: region.currency,
      unitsPerUsd,
      markupBps: rates.markupBps,
      promoConfig,
      bonus
    });
    let usdcToken: string | null = null;
    if (payingUsdc) {
      try {
        usdcToken = await createUsdcPayment({ orderId: order.id, reference: order.reference, expectedUnits: usdToUnits(order.totalLocal) });
      } catch (error) {
        console.error("[mahandi] could not open USDC payment for %s", order.reference, error);
        await updateOrderStatus(order.reference, "cancelled", "USDC payment could not be opened").catch(() => undefined);
        return NextResponse.json(
          { ok: false, error: "USDC payment is unavailable right now. Please choose another payment method." },
          { status: 503 }
        );
      }
    }
    if (user && order.discountDetails?.bonusPercent) await markBonusUsed(user.id);

    const details = order.discountDetails;
    const toLocal = (cents: number) =>
      Math.round((cents / 100) * order.unitsPerUsd * (1 + rates.markupBps / 10_000) * 100) / 100;
    const savings =
      details && order.discountUsdCents
        ? `${formatMoney(toLocal(order.discountUsdCents), order.currency, { showCode: true })} (${[
            ...details.promotions.map((promo) => `${promo.title} -${promo.percent}%`),
            details.bulkPercent ? `bulk -${details.bulkPercent}%` : null,
            details.bonusPercent ? `lucky spin -${details.bonusPercent}%` : null
          ]
            .filter(Boolean)
            .join(" + ")})`
        : undefined;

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
      notes: order.notes ?? undefined,
      savings
    });

    return NextResponse.json({
      ok: true,
      order: {
        reference: order.reference,
        totalLocal: order.totalLocal,
        totalUsdCents: order.totalUsdCents,
        currency: order.currency,
        status: order.status,
        discountUsdCents: order.discountUsdCents ?? 0
      },
      usdc: usdcToken ? { token: usdcToken } : undefined,
      whatsappUrl: whatsappUrl(whatsappText),
      whatsappText,
      callUrl: COMPANY.callUrl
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
