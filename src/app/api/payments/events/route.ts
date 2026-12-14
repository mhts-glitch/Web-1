import { NextResponse } from "next/server";
import { z } from "zod";
import { trackRateLimit } from "@/lib/rate-limit";
import { logPaymentEvent } from "@/lib/repository/payments";
import { getServerRegion } from "@/lib/region";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  reference: z.string().regex(/^MTS-ORD-\d{4}-[A-HJ-NP-Z2-9]{8}$/i),
  method: z.enum(["usdc", "card"]),
  stage: z.enum(["login", "funding", "send", "verify", "checkout", "recovery"]),
  outcome: z.enum(["started", "failed", "cancelled"]),
  provider: z.string().max(40).optional(),
  paymentMethod: z.string().max(40).optional(),
  reason: z.string().max(400).optional()
});

/**
 * The checkout reports how each attempt went (top-up cancelled, card refused…)
 * so the team sees failures in Admin → Payments and gets alerted.
 * Success is never taken from the browser: only the server's checks record it.
 */
export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "pay-events", 30, 60);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const reference = parsed.data.reference.toUpperCase();

  const admin = getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ ok: true });
  const { data: order } = await admin.from("order_intents").select("notes").eq("reference", reference).maybeSingle();
  if (!order) return NextResponse.json({ ok: false }, { status: 404 });

  const region = await getServerRegion({});
  await logPaymentEvent({
    ...parsed.data,
    reference,
    test: String(order.notes ?? "").includes("[TEST ORDER"),
    country: region.ipCountry ?? null
  });
  return NextResponse.json({ ok: true });
}
