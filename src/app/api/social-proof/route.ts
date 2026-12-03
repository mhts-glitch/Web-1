import { NextResponse } from "next/server";
import { listRecentPurchases } from "@/lib/repository/orders";

export const runtime = "nodejs";

/**
 * Anonymous recent purchases (device + city + time).
 * Browsers never cache it; only Vercel's CDN holds it for two minutes.
 */
export async function GET() {
  const purchases = await listRecentPurchases().catch(() => []);
  return NextResponse.json(
    { purchases },
    { headers: { "Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "max-age=120, stale-while-revalidate=300" } }
  );
}
