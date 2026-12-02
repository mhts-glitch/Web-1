import { NextResponse } from "next/server";
import { reviewSchema } from "@/lib/validation";
import { createReview } from "@/lib/repository/engagement";
import { trackRateLimit } from "@/lib/rate-limit";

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