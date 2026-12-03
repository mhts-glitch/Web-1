"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { approveReview, getReviewsByReference, setReviewStatus } from "@/lib/repository/engagement";
import { COMPANY } from "@/lib/constants";

const decisionSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["publish", "reject", "unpublish"])
});

export async function decideReviewAction(input: z.infer<typeof decisionSchema>) {
  await requireAdmin();
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid update" };

  try {
    if (parsed.data.decision === "publish") {
      await approveReview(parsed.data.id, true);
    } else {
      await setReviewStatus(parsed.data.id, parsed.data.decision === "reject" ? "rejected" : "pending", false);
    }
    revalidatePath("/admin/reviews");
    revalidatePath("/reviews");
    revalidatePath("/");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Update failed" };
  }
}

/**
 * Builds the customer update message for a decision. Returned to the caller so
 * the operator sends it from their own WhatsApp — we never auto-send.
 */
export async function reviewNoticeText(reference: string, decision: "published" | "rejected") {
  await requireAdmin();
  const rows = await getReviewsByReference(reference);
  const title = rows[0]?.title ?? "your review";
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://mahanditech.com";

  return decision === "published"
    ? `Hello! This is ${COMPANY.name}. Your review "${title}" is now published on our site — thank you for the trust. You can read it any time at ${site}/reviews`
    : `Hello! This is ${COMPANY.name}. Thank you for submitting a review. We could not verify it against order ${reference} this time. Please reply with the reference or the phone number used on the order so we can publish it.`;
}
