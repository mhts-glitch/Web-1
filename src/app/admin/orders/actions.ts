"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { updateOrderStatus } from "@/lib/repository/orders";
import type { OrderStatus } from "@/lib/types";

const schema = z.object({
  reference: z.string().min(1).max(60),
  status: z.enum(["pending-contact", "awaiting-payment", "paid", "shipped", "delivered", "cancelled"])
});

export async function updateOrderStatusAction(reference: string, status: OrderStatus) {
  await requireAdmin();
  const parsed = schema.safeParse({ reference, status });
  if (!parsed.success) return { ok: false, error: "Invalid update" };

  try {
    await updateOrderStatus(parsed.data.reference, parsed.data.status as OrderStatus);
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Update failed" };
  }
}