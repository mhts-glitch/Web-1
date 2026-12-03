import { NextResponse } from "next/server";
import { reviewSchema } from "@/lib/validation";
import { createReview, listPublishedReviews } from "@/lib/repository/engagement";
import { trackRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/** Published reviews submitted through the site (newest first). */
export async function GET() {
  try {
    const rows = await listPublishedReviews(200);
    return NextResponse.json(
      { ok: true, reviews: rows },
      { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json({ ok: false, reviews: [] }, { status: 200 });
  }
}

export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "reviews", 5, 3600);
  if (limited) return limited;
  try {
    const payload = reviewSchema.parse(await request.json());
    const review = await createReview(payload);
    return NextResponse.json({ ok: true, review });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Invalid review" }, { status: 400 });
  }
}
