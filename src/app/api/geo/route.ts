import { NextResponse } from "next/server";
import { COUNTRIES } from "@/lib/constants";
import { getServerRegion } from "@/lib/region";

export const dynamic = "force-dynamic";

export async function GET() {
  const region = await getServerRegion();
  return NextResponse.json(
    {
      country: region.country.code,
      currency: region.currency,
      city: region.city,
      source: region.source,
      detectedCountry: region.ipCountry,
      onlinePayment: region.abroad,
      countries: COUNTRIES.map((country) => ({ code: country.code, name: country.name, currency: country.currency }))
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}