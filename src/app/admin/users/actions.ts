"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { setUserBlocked, setUserRole } from "@/lib/repository/users";

const blockSchema = z.object({ userId: z.string().uuid(), blocked: z.boolean(), reason: z.string().max(200).optional() });
const roleSchema = z.object({ userId: z.string().uuid(), role: z.enum(["customer", "staff", "admin"]) });

export async function blockUserAction(input: z.infer<typeof blockSchema>) {
  const actor = await requireOwner();
  const parsed = blockSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request" };
  try {
    await setUserBlocked(actor.id, parsed.data.userId, parsed.data.blocked, parsed.data.reason);
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Update failed" };
  }
}

export async function setRoleAction(input: z.infer<typeof roleSchema>) {
  const actor = await requireOwner();
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request" };
  try {
    await setUserRole(actor.id, parsed.data.userId, parsed.data.role);
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Update failed" };
  }
}
