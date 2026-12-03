"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { applyMigration } from "@/lib/migrations";
import { logAdminAction } from "@/lib/repository/users";

export async function applyMigrationAction(name: string) {
  const actor = await requireOwner();
  if (typeof name !== "string" || !/^\d{4}_[a-z0-9_]+\.sql$/.test(name)) return { ok: false as const, error: "Invalid migration name" };
  const result = await applyMigration(name);
  await logAdminAction(actor.id, result.ok ? "migration.apply" : "migration.fail", "migration", name, { error: result.error, ms: result.ms });
  revalidatePath("/admin/database");
  revalidatePath("/", "layout");
  return result.ok ? { ok: true as const, ms: result.ms } : { ok: false as const, error: result.error ?? "Migration failed" };
}
