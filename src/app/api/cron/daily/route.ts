import { NextResponse } from "next/server";
import { getRateSettings } from "@/lib/rates";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { settleStripePayment, unsettledStripePayments } from "@/lib/repository/stripe";
import { logStripeOutcome } from "@/lib/repository/payments";
import { buildAlertQueue } from "@/lib/alerts";

export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  // Vercel sends `Authorization: Bearer <CRON_SECRET>` on scheduled invocations.
  if (!secret) return process.env.NODE_ENV !== "production";
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Single daily job.
 *
 * Vercel Hobby allows one cron run per day, so FX refresh and alert
 * evaluation share a schedule. All steps are idempotent and reconciliation
 * based: a missed run is caught up on the next one.
 */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });

  const rates = await getRateSettings();
  const admin = getSupabaseAdminClient();
  let fxWritten = false;

  if (admin && rates.source === "live") {
    const now = new Date().toISOString();
    const { error: historyError } = await admin.from("fx_rate_history").insert(
      Object.entries(rates.rates).map(([currency, unitsPerUsd]) => ({
        currency,
        units_per_usd: unitsPerUsd,
        source: rates.source
      }))
    );
    if (historyError) console.warn("[mahandi] fx history insert failed", historyError.message);

    const { error: rateError } = await admin.from("exchange_rates").upsert(
      Object.entries(rates.rates).map(([currency, unitsPerUsd]) => ({
        currency,
        units_per_usd: unitsPerUsd,
        markup_bps: rates.markupBps,
        source: rates.source,
        updated_at: now
      })),
      { onConflict: "currency" }
    );
    if (rateError) console.warn("[mahandi] exchange rate upsert failed", rateError.message);
    fxWritten = !rateError;
  }

  // Catches any Stripe payment whose webhook never arrived.
  let paymentsChecked = 0;
  for (const payment of await unsettledStripePayments()) {
    try {
      await logStripeOutcome(await settleStripePayment(payment));
      paymentsChecked += 1;
    } catch (error) {
      console.warn("[mahandi] could not recheck Stripe payment %s", payment.reference, error);
    }
  }

  const alerts = await buildAlertQueue();

  return NextResponse.json({
    ok: true,
    at: new Date().toISOString(),
    fx: { source: rates.source, updatedAt: rates.updatedAt, written: fxWritten },
    payments: { checked: paymentsChecked },
    alerts: { queued: alerts.length, items: alerts.slice(0, 25) }
  });
}
