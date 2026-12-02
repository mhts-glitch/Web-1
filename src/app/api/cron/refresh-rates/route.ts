import { NextResponse } from "next/server";
import { getRateSettings } from "@/lib/rates";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });

  const settings = await getRateSettings();
  const admin = getSupabaseAdminClient();

  if (admin && settings.source === "live") {
    const { error } = await admin.from("fx_rate_history").insert(
      Object.entries(settings.rates).map(([currency, unitsPerUsd]) => ({
        currency,
        units_per_usd: unitsPerUsd,
        source: settings.source
      }))
    );
    if (error) console.warn("[mahandi] fx history insert failed", error.message);

    await Promise.all(
      Object.entries(settings.rates).map(([currency, unitsPerUsd]) =>
        admin
          .from("exchange_rates")
          .upsert(
            { currency, units_per_usd: unitsPerUsd, markup_bps: settings.markupBps, source: settings.source, updated_at: new Date().toISOString() },
            { onConflict: "currency" }
          )
      )
    );
  }

  return NextResponse.json({
    ok: true,
    source: settings.source,
    updatedAt: settings.updatedAt,
    currencies: Object.keys(settings.rates).length
  });
}