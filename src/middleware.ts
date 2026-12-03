import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { hasSupabasePublicConfig, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/lib/env";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Skip the full auth round-trip on routes that never need a session.
  const path = request.nextUrl.pathname;
  const needsSession =
    path.startsWith("/account") ||
    path.startsWith("/admin") ||
    path.startsWith("/api/messages") ||
    path === "/login" ||
    path === "/register";
  if (!hasSupabasePublicConfig || !needsSession) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    }
  });

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const needsAuth = path.startsWith("/account") || path.startsWith("/admin");

  if (!user && needsAuth) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/login";
    redirect.searchParams.set("next", path);
    return NextResponse.redirect(redirect);
  }

  if (user && needsAuth) {
    const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    const row = profile as { role?: string; blocked?: boolean } | null;

    // A blocked account is signed out everywhere it tries to use the site.
    if (row?.blocked) {
      await supabase.auth.signOut({ scope: "local" });
      const redirect = request.nextUrl.clone();
      redirect.pathname = "/login";
      redirect.search = "";
      redirect.searchParams.set("error", "blocked");
      redirect.searchParams.set("error_description", "This account has been suspended. Contact us on WhatsApp if you think this is a mistake.");
      const blockedResponse = NextResponse.redirect(redirect);
      response.cookies.getAll().forEach((cookie) => blockedResponse.cookies.set(cookie));
      return blockedResponse;
    }

    if (path.startsWith("/admin")) {
      const allow = (process.env.ADMIN_EMAILS ?? "")
        .split(/[,\s]+/)
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean);
      const roleOk = row?.role === "admin" || row?.role === "staff";
      const emailOk = allow.length === 0 || allow.includes((user.email ?? "").toLowerCase());
      if (!roleOk || !emailOk) {
        const redirect = request.nextUrl.clone();
        redirect.pathname = "/account";
        redirect.search = "";
        redirect.searchParams.set("error", "forbidden");
        return NextResponse.redirect(redirect);
      }
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images|videos|.*\\.(?:svg|png|jpg|jpeg|webp|avif|mp4|woff2?)$).*)"]
};
