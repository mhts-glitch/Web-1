import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && key) {
    const supabase = createServerClient(url, key, {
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

    const path = request.nextUrl.pathname;
    const protectedPrefixes = ["/account", "/admin"];
    const needsAuth = protectedPrefixes.some((prefix) => path.startsWith(prefix));

    if (!user && needsAuth) {
      const redirect = request.nextUrl.clone();
      redirect.pathname = "/login";
      redirect.searchParams.set("next", path);
      return NextResponse.redirect(redirect);
    }

    if (user && path.startsWith("/admin")) {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      const role = (profile as { role?: string } | null)?.role;
      if (role !== "admin" && role !== "staff") {
        const redirect = request.nextUrl.clone();
        redirect.pathname = "/account";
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
