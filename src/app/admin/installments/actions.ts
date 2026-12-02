"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { updateInstallment } from "@/lib/repository/tradeins";

const schema = z.object({
  id: z.string().min(1),
  status: z.enum(["submitted", "reviewing", "approved", "declined"])
});

export async function updateInstallmentAction(input: z.infer<typeof schema>) {
  await requireAdmin();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid update" };
  try {
    await updateInstallment(parsed.data.id, parsed.data.status);
    revalidatePath("/admin/installments");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Update failed" };
  }
}