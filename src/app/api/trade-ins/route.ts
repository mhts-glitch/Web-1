import { NextResponse } from "next/server";
import { tradeInSchema, installmentSchema } from "@/lib/validation";
import { createInstallmentApplication, createTradeInRequest } from "@/lib/repository/tradeins";
import { getSessionUser } from "@/lib/auth";
import { getServerRegion } from "@/lib/region";
import { getRateSettings } from "@/lib/rates";
import { trackRateLimit } from "@/lib/rate-limit";
import { getVariantById } from "@/lib/data/catalog";
import { calculateInstallment, formatMoney } from "@/lib/currency";

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "trade-ins", 10, 600);
  if (limited) return limited;

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") ?? "trade-in";

  const [rates, user] = await Promise.all([getRateSettings(), getSessionUser()]);
  const region = await getServerRegion({ profileCountry: user?.countryCode });
  const unitsPerUsd = rates.rates[region.currency] ?? 1;

  try {
    if (kind === "installment") {
      const payload = installmentSchema.parse(await request.json());
      const found = getVariantById(payload.variantId);
      if (!found) throw new Error("That configuration is no longer listed.");
      const plan = calculateInstallment({
        priceUsdCents: found.variant.priceUsdCents,
        depositPercent: payload.depositPercent,
        months: payload.months,
        annualAdminRateBps: 800
      });
      const monthlyLocal = Math.round(plan.monthly * unitsPerUsd * (1 + rates.markupBps / 10_000));
      const { application } = await createInstallmentApplication(payload, user?.id ?? null, monthlyLocal, region.currency);
      return NextResponse.json({
        ok: true,
        reference: application.reference,
        monthlyLocal,
        monthlyFormatted: formatMoney(monthlyLocal, region.currency),
        depositFormatted: formatMoney(Math.round(plan.deposit * unitsPerUsd), region.currency)
      });
    }

    const payload = tradeInSchema.parse(await request.json());
    const request_ = await createTradeInRequest(payload, user?.id ?? null);
    return NextResponse.json({
      ok: true,
      reference: request_.reference,
      estimateMinUsdCents: request_.estimateMinUsdCents,
      estimateMaxUsdCents: request_.estimateMaxUsdCents,
      estimateMinLocal: Math.round((request_.estimateMinUsdCents / 100) * unitsPerUsd),
      estimateMaxLocal: Math.round((request_.estimateMaxUsdCents / 100) * unitsPerUsd),
      currency: region.currency
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Please check the submitted details." },
      { status: 400 }
    );
  }
}