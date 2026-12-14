"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/repository/users";
import { PAY_TEST_COOKIE } from "@/lib/usdc-shared";

/** Switches test payments on or off for this admin's own browser only. */
export async function setPayTestModeAction(on: boolean) {
  const actor = await requireAdmin();
  const store = await cookies();
  if (on) {
    store.set(PAY_TEST_COOKIE, "1", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
  } else {
    store.delete(PAY_TEST_COOKIE);
  }
  await logAdminAction(actor.id, on ? "payments.test.on" : "payments.test.off", "payments", "test-mode", {}).catch(() => undefined);
  revalidatePath("/admin/payments");
  revalidatePath("/cart");
  return { ok: true as const, on };
}
