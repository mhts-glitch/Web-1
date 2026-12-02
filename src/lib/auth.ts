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
};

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

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, avatar_url, phone, country_code")
    .eq("id", user.id)
    .maybeSingle();

  const row = profile as
    | { full_name?: string | null; role?: string | null; avatar_url?: string | null; phone?: string | null; country_code?: string | null }
    | null;

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: row?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? "MAHANDI Client",
    role: (row?.role as SessionUser["role"] | undefined) ?? "customer",
    avatarUrl: row?.avatar_url ?? null,
    phone: row?.phone ?? (user.phone ?? null),
    countryCode: row?.country_code ?? null
  };
}

export async function requireUser(nextPath = "/account") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.role !== "admin" && user.role !== "staff") redirect("/account?error=forbidden");
  return user;
}

export async function isAdmin() {
  const user = await getSessionUser();
  return user?.role === "admin" || user?.role === "staff";
}
