import "server-only";
import { getSupabaseAdminClient } from "../supabase/admin";

export type AdminUserRow = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  countryCode: string | null;
  role: "customer" | "staff" | "admin";
  blocked: boolean;
  blockedReason: string | null;
  whatsappOptIn: boolean;
  provider: string;
  createdAt: string;
  lastSignInAt: string | null;
  confirmed: boolean;
  orders: number;
};

type ProfileRow = {
  id: string;
  full_name?: string | null;
  phone?: string | null;
  country_code?: string | null;
  role?: AdminUserRow["role"];
  blocked?: boolean | null;
  blocked_reason?: string | null;
  whatsapp_opt_in?: boolean | null;
};

export async function listUsersForAdmin(): Promise<AdminUserRow[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];

  const users: Array<Awaited<ReturnType<typeof admin.auth.admin.listUsers>>["data"]["users"][number]> = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    users.push(...data.users);
    if (data.users.length < 200) break;
  }

  const [{ data: profiles }, { data: orders }] = await Promise.all([
    admin.from("profiles").select("*").limit(5000),
    admin.from("order_intents").select("user_id").not("user_id", "is", null).limit(10000)
  ]);
  const byId = new Map(((profiles ?? []) as ProfileRow[]).map((row) => [row.id, row]));
  const orderCounts = new Map<string, number>();
  for (const row of (orders ?? []) as Array<{ user_id: string }>) orderCounts.set(row.user_id, (orderCounts.get(row.user_id) ?? 0) + 1);

  return users
    .map((user) => {
      const profile = byId.get(user.id);
      const meta = user.user_metadata ?? {};
      const bannedUntil = (user as { banned_until?: string | null }).banned_until;
      return {
        id: user.id,
        email: user.email ?? "",
        fullName: profile?.full_name ?? (meta.full_name as string | undefined) ?? (meta.name as string | undefined) ?? "—",
        phone: profile?.phone ?? (meta.phone as string | undefined) ?? null,
        countryCode: profile?.country_code ?? (meta.country_code as string | undefined) ?? null,
        role: profile?.role ?? "customer",
        blocked: Boolean(profile?.blocked) || Boolean(bannedUntil && Date.parse(bannedUntil) > Date.now()),
        blockedReason: profile?.blocked_reason ?? null,
        whatsappOptIn: Boolean(profile?.whatsapp_opt_in),
        provider: (user.app_metadata?.provider as string | undefined) ?? "email",
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at ?? null,
        confirmed: Boolean(user.email_confirmed_at),
        orders: orderCounts.get(user.id) ?? 0
      } satisfies AdminUserRow;
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function logAdminAction(actorId: string, action: string, entity: string, entityId: string, after: Record<string, unknown>) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  const { error } = await admin.from("admin_audit_logs").insert({ actor_id: actorId, action, entity, entity_id: entityId, after });
  if (error) console.warn("[mahandi] audit log failed", error.message);
}

function audit(actorId: string, action: string, entityId: string, after: Record<string, unknown>) {
  return logAdminAction(actorId, action, "user", entityId, after);
}

/**
 * Blocks or unblocks an account. Two layers: a Supabase Auth ban (the user
 * cannot sign in or refresh a session) and the profile flag (the middleware
 * signs out any session that is still alive and the console shows the state).
 */
export async function setUserBlocked(actorId: string, userId: string, blocked: boolean, reason?: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error("Supabase is not configured.");
  if (actorId === userId) throw new Error("You cannot block your own account.");

  const { error: banError } = await admin.auth.admin.updateUserById(userId, { ban_duration: blocked ? "876000h" : "none" });
  if (banError) throw new Error(banError.message);

  const { error } = await admin
    .from("profiles")
    .update({
      blocked,
      blocked_reason: blocked ? reason?.slice(0, 200) || null : null,
      blocked_at: blocked ? new Date().toISOString() : null
    })
    .eq("id", userId);
  // The auth ban is the enforcement; a missing column (migration 0008 not run) only loses the label.
  if (error && !/blocked/.test(error.message)) throw new Error(error.message);
  await audit(actorId, blocked ? "user.block" : "user.unblock", userId, { reason: reason ?? null });
}

export async function setUserRole(actorId: string, userId: string, role: AdminUserRow["role"]) {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error("Supabase is not configured.");
  if (actorId === userId && role !== "admin") throw new Error("You cannot remove your own admin role.");
  const { error } = await admin.from("profiles").update({ role }).eq("id", userId);
  if (error) throw new Error(error.message);
  await audit(actorId, "user.role", userId, { role });
}

/** Opted-in WhatsApp subscribers for broadcasts. */
export async function listWhatsappSubscribers(): Promise<Array<{ id: string; name: string; phone: string; countryCode: string | null }>> {
  const admin = getSupabaseAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("profiles")
    .select("id, full_name, phone, country_code, whatsapp_opt_in, blocked")
    .eq("whatsapp_opt_in", true)
    .not("phone", "is", null)
    .limit(5000);
  if (error) {
    console.warn("[mahandi] subscriber query failed", error.message);
    return [];
  }
  return (data as Array<{ id: string; full_name: string | null; phone: string; country_code: string | null; blocked: boolean | null }>)
    .filter((row) => !row.blocked && row.phone.replace(/\D/g, "").length >= 9)
    .map((row) => ({ id: row.id, name: row.full_name ?? "", phone: row.phone, countryCode: row.country_code }));
}
