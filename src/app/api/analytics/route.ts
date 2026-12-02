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
  "compare_view"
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
    await recordEvent({
      name: body.name,
      path: (body.path ?? "/").slice(0, 200),
      sessionId: body.sessionId.slice(0, 80),
      countryCode: region.country.code,
      currency: region.currency,
      productSlug: body.productSlug?.slice(0, 120),
      valueUsdCents: Number.isFinite(body.valueUsdCents) ? body.valueUsdCents : undefined,
      metadata: typeof body.metadata === "object" ? body.metadata : undefined
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}