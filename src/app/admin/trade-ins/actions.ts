"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { updateTradeIn } from "@/lib/repository/tradeins";

const schema = z.object({
  id: z.string().min(1),
  status: z.enum(["submitted", "reviewing", "approved", "declined", "completed"]),
  approvedValueUsdCents: z.number().int().min(0).optional(),
  notes: z.string().max(500).optional()
});

export async function updateTradeInAction(input: z.infer<typeof schema>) {
  await requireAdmin();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid update" };
  try {
    await updateTradeIn(
      parsed.data.id,
      parsed.data.status,
      parsed.data.approvedValueUsdCents ?? null,
      parsed.data.notes
    );
    revalidatePath("/admin/trade-ins");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Update failed" };
  }
}