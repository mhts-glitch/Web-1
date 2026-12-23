"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireOwner } from "@/lib/auth";
import { refundStripePayment } from "@/lib/repository/stripe";
import { setStripeLive, setUpStripe, syncCatalogStep } from "@/lib/repository/stripe-admin";
import { explainStripeError, type StripeMode } from "@/lib/stripe/core";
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

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

const modeSchema = z.enum(["test", "live"]);

function failed(action: string, error: unknown): { ok: false; error: string } {
  console.error(`[mahandi] Stripe ${action} failed`, error);
  return { ok: false, error: explainStripeError(error) };
}

/** Checks the account, connects the webhook and turns on every payment method. */
export async function setUpStripeAction(mode: StripeMode): Promise<Result<{ report: Awaited<ReturnType<typeof setUpStripe>> }>> {
  const actor = await requireOwner();
  try {
    const report = await setUpStripe(modeSchema.parse(mode));
    await logAdminAction(actor.id, "stripe.setup", "payments", mode, { ready: report.ready.length }).catch(() => undefined);
    revalidatePath("/admin/payments");
    return { ok: true, report };
  } catch (error) {
    return failed("setup", error);
  }
}

/** Sends the next batch of products to Stripe. The button calls this until nothing remains. */
export async function syncStripeCatalogAction(mode: StripeMode): Promise<Result<{ step: Awaited<ReturnType<typeof syncCatalogStep>> }>> {
  const actor = await requireOwner();
  try {
    const step = await syncCatalogStep(modeSchema.parse(mode));
    if (step.remaining === 0) {
      await logAdminAction(actor.id, "stripe.catalog.synced", "payments", mode, { total: step.total }).catch(() => undefined);
      revalidatePath("/admin/payments");
    }
    return { ok: true, step };
  } catch (error) {
    return failed("catalog sync", error);
  }
}

/** Opens or closes online payment for real buyers. */
export async function setStripeLiveAction(on: boolean): Promise<Result<object>> {
  const actor = await requireOwner();
  try {
    await setStripeLive(on === true, actor.id);
    await logAdminAction(actor.id, on ? "stripe.live.on" : "stripe.live.off", "payments", "live", {}).catch(() => undefined);
    revalidatePath("/admin/payments");
    revalidatePath("/cart");
    return { ok: true };
  } catch (error) {
    return failed("live switch", error);
  }
}

const refundSchema = z.object({
  paymentId: z.string().uuid(),
  amountUsd: z.number().positive().max(100_000).nullable(),
  reason: z.string().trim().min(3).max(400)
});

/** Refunds a buyer in full, or part of the order when an amount is given. */
export async function refundStripeAction(input: z.infer<typeof refundSchema>): Promise<Result<{ status: string; refundedUsdCents: number }>> {
  const actor = await requireOwner();
  const parsed = refundSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a reason, and an amount above zero for a part refund." };
  try {
    const { paymentId, amountUsd, reason } = parsed.data;
    const result = await refundStripePayment({ paymentId, usdCents: amountUsd === null ? null : Math.round(amountUsd * 100), reason });
    await logAdminAction(actor.id, "stripe.refund", "order", result.reference, { reason, refundedUsdCents: result.refundedUsdCents, test: result.test }).catch(() => undefined);
    revalidatePath("/admin/payments");
    revalidatePath("/admin/orders");
    return { ok: true, status: result.status, refundedUsdCents: result.refundedUsdCents };
  } catch (error) {
    return failed("refund", error);
  }
}
