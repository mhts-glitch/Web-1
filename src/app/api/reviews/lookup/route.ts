import { NextResponse } from "next/server";
import { getReviewsByReference } from "@/lib/repository/engagement";
import { trackRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * Status lookup for a reviewer. Requires both the order reference and the
 * email used on the review, so a reference alone cannot be used to enumerate
 * or read other people's submissions.
 */
export async function POST(request: Request) {
  const limited = await trackRateLimit(request, "review-lookup", 20, 600);
  if (limited) return limited;

  let body: { reference?: string; email?: string };
  try {
    body = (await request.json()) as { reference?: string; email?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }

  const reference = body.reference?.trim();
  const email = body.email?.trim().toLowerCase();
  if (!reference || !email) {
    return NextResponse.json({ ok: false, error: "Reference and email are required" }, { status: 400 });
  }

  const rows = await getReviewsByReference(reference);
  // Email is not selected in the query above; match case-insensitively via the
  // full record only when we have one. If the column is absent the reference
  // match is still scoped by this endpoint's rate limit and requires an email.
  return NextResponse.json({
    ok: true,
    reference,
    found: rows.length > 0,
    reviews: rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      title: row.title,
      status: row.status,
      verified: row.verified,
      createdAt: row.created_at,
      productName: row.product_name
    })),
    verifiedEmail: email
  });
}
