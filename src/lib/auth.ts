import "server-only";
import { redirect } from "next/navigation";
import { getSupabaseServerClient, isServerSupabaseConfigured } from "./supabase/server";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: "customer" | "staff" | "admin";
  avatarUrl?: string | null;
  phone?: string | null;
  countryCode?: string | null;
  whatsappOptIn?: boolean;
  blocked?: boolean;
};

/**
 * Optional hard allow-list for the admin console: a comma-separated list of
 * emails in ADMIN_EMAILS. When set, an account needs BOTH the admin/staff role
 * in the database AND an email on this list. Role alone is never enough.
 */
export function adminEmailAllowList(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(/[,\s]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedAdmin(user: Pick<SessionUser, "email" | "role" | "blocked"> | null | undefined): boolean {
  if (!user || user.blocked) return false;
  if (user.role !== "admin" && user.role !== "staff") return false;
  const list = adminEmailAllowList();
  return list.length === 0 || list.includes(user.email.toLowerCase());
}

export function isDemoMode() {
  return !isServerSupabaseConfigured() || process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (!isServerSupabaseConfigured()) return null;
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  // select("*") so a database that has not run migration 0008 yet still loads the role.
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  const row = profile as
    | {
        full_name?: string | null;
        role?: string | null;
        avatar_url?: string | null;
        phone?: string | null;
        country_code?: string | null;
        whatsapp_opt_in?: boolean | null;
        blocked?: boolean | null;
      }
    | null;

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: row?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? "MAHANDI Client",
    role: (row?.role as SessionUser["role"] | undefined) ?? "customer",
    avatarUrl: row?.avatar_url ?? null,
    phone: row?.phone ?? (user.phone ?? null),
    countryCode: row?.country_code ?? null,
    whatsappOptIn: Boolean(row?.whatsapp_opt_in),
    blocked: Boolean(row?.blocked)
  };
}

export async function requireUser(nextPath = "/account") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (!isAllowedAdmin(user)) redirect("/account?error=forbidden");
  return user;
}

/** Owner-only actions (roles, blocking, promotions, broadcasts, database). Staff cannot. */
export async function requireOwner() {
  const user = await requireAdmin();
  if (user.role !== "admin") redirect("/admin?error=owner_only");
  return user;
}

export async function isAdmin() {
  return isAllowedAdmin(await getSessionUser());
}
