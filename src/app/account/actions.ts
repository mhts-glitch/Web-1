"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { COUNTRIES } from "@/lib/constants";

const schema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+\d{9,15}$/, "Enter your number in international format, e.g. +254712345678"),
  countryCode: z.enum(COUNTRIES.map((country) => country.code) as [string, ...string[]]),
  optIn: z.boolean()
});

/** Saves the customer's WhatsApp number, country and update preference. */
export async function saveWhatsappPreferences(input: z.infer<typeof schema>) {
  const user = await requireUser("/account");
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your details" };

  const update = {
    phone: parsed.data.phone,
    country_code: parsed.data.countryCode,
    whatsapp_opt_in: parsed.data.optIn,
    whatsapp_opt_in_at: parsed.data.optIn ? new Date().toISOString() : null,
    updated_at: new Date().toISOString()
  };

  // The user may always edit their own row; the service role is used when present
  // so the write does not depend on RLS configuration.
  const client = getSupabaseAdminClient() ?? (await getSupabaseServerClient());
  if (!client) return { ok: false, error: "Accounts are not configured on this deployment." };
  const { error } = await client.from("profiles").update(update).eq("id", user.id);
  if (error) {
    // Database without migration 0008: keep the phone and country at least.
    if (/whatsapp_opt_in/.test(error.message)) {
      const { error: fallback } = await client
        .from("profiles")
        .update({ phone: update.phone, country_code: update.country_code })
        .eq("id", user.id);
      if (fallback) return { ok: false, error: fallback.message };
      return { ok: true, partial: true };
    }
    return { ok: false, error: error.message };
  }
  revalidatePath("/account");
  return { ok: true };
}
