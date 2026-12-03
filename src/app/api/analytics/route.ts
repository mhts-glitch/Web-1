import { NextResponse } from "next/server";
import { recordEvent } from "@/lib/repository/analytics";
import { getServerRegion } from "@/lib/region";

const ALLOWED = new Set([
  "page_view",
  "product_view",
  "add_to_cart",
  "checkout_started",
  "order_created",
  "whatsapp_open",
  "trade_in_started",
  "trade_in_submitted",
  "installment_calculated",
  "installment_submitted",
  "chat_opened",
  "alert_created",
  "review_submitted",
  "compare_view",
  "promo_view",
  "promo_click"
]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      path?: string;
      sessionId?: string;
      productSlug?: string;
      valueUsdCents?: number;
      metadata?: Record<string, unknown>;
    };
    if (!body.name || !ALLOWED.has(body.name) || !body.sessionId) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const region = await getServerRegion();
    const city = request.headers.get("x-vercel-ip-city");
    const safeMeta: Record<string, unknown> = {};
    if (body.metadata && typeof body.metadata === "object") {
      for (const [key, value] of Object.entries(body.metadata).slice(0, 12)) {
        if (typeof value === "string") safeMeta[key] = value.slice(0, 120);
        else if (typeof value === "number" || typeof value === "boolean") safeMeta[key] = value;
      }
    }
    if (city) {
      try {
        safeMeta.city = decodeURIComponent(city).slice(0, 60);
      } catch {
        safeMeta.city = city.slice(0, 60);
      }
    }
    if (region.ipCountry) safeMeta.ipCountry = region.ipCountry;
    await recordEvent({
      name: body.name,
      path: (body.path ?? "/").slice(0, 200),
      sessionId: body.sessionId.slice(0, 80),
      countryCode: region.country.code,
      currency: region.currency,
      productSlug: body.productSlug?.slice(0, 120),
      valueUsdCents: Number.isFinite(body.valueUsdCents) ? body.valueUsdCents : undefined,
      metadata: safeMeta
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}