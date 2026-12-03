import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { DEFAULT_NEXT, NEXT_COOKIE, nextFromCookie, safeNext } from "@/lib/auth-redirect";

/**
 * Where every Supabase email link and OAuth redirect lands.
 *
 * Two link shapes are accepted:
 *  - `?code=...`            the PKCE flow (default Supabase email templates and Google)
 *  - `?token_hash=...&type=...` the device-independent flow used by the email
 *                           templates in docs/google-auth-setup.md, which works
 *                           even when the mail is opened on another phone or browser
 *
 * Anything that goes wrong is forwarded to /login with a readable reason
 * instead of dropping the visitor on a blank sign-in page.
 */

const OTP_TYPES = new Set(["signup", "email", "recovery", "invite", "email_change", "magiclink"]);

type Failure = { code: string; message: string };

function describe(error: { code?: string | null; message?: string }): Failure {
  switch (error.code) {
    case "bad_code_verifier":
    case "flow_state_not_found":
      return {
        code: "different_device",
        message:
          "This link was opened in a different browser or device than the one you started on. Open it in the same browser, or request a new link."
      };
    case "flow_state_expired":
    case "otp_expired":
      return { code: "expired", message: "This link has expired. Please request a new one." };
    case "access_denied":
      return { code: "cancelled", message: "Sign-in was cancelled." };
    case "oauth_provider_not_supported":
    case "unsupported_provider":
      return { code: "provider_disabled", message: "That sign-in provider is not enabled on this site yet." };
    case "bad_oauth_state":
      return { code: "oauth_state", message: "The Google sign-in session expired. Please try again." };
    case "invalid_code":
    case "invalid_token":
    case "token_hash_not_found":
      return { code: "invalid_link", message: "This link is no longer valid. Please request a new one." };
    default:
      return { code: "auth", message: error.message || "We could not complete the sign-in. Please try again." };
  }
}

/** Every response clears the one-shot destination cookie. */
function finish(response: NextResponse) {
  response.cookies.set(NEXT_COOKIE, "", { path: "/", maxAge: 0, sameSite: "lax" });
  return response;
}

function failureRedirect(origin: string, failure: Failure, next: string) {
  const url = new URL("/login", origin);
  url.searchParams.set("error", failure.code);
  url.searchParams.set("error_description", failure.message);
  if (next !== DEFAULT_NEXT) url.searchParams.set("next", next);
  return finish(NextResponse.redirect(url));
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const origin = url.origin;
  // The destination is remembered in a cookie when the flow starts; the query
  // string is only a fallback for links that carry it themselves.
  const next = safeNext(nextFromCookie(request.cookies.get(NEXT_COOKIE)?.value) ?? url.searchParams.get("next"));

  // Supabase reports OAuth problems (cancelled consent, disabled provider) on the query string.
  const providerError = url.searchParams.get("error");
  if (providerError) {
    return failureRedirect(
      origin,
      describe({ code: providerError, message: url.searchParams.get("error_description") ?? undefined }),
      next
    );
  }

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  if (!code && !tokenHash) {
    return failureRedirect(origin, { code: "invalid_link", message: "This link is incomplete. Please request a new one." }, next);
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return failureRedirect(origin, { code: "config", message: "Authentication is not configured on this deployment." }, next);
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return failureRedirect(origin, describe(error), next);
  } else if (tokenHash && type && OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ type: type as Parameters<typeof supabase.auth.verifyOtp>[0]["type"], token_hash: tokenHash });
    if (error) return failureRedirect(origin, describe(error), next);
  } else {
    return failureRedirect(origin, { code: "invalid_link", message: "This link is not recognised. Please request a new one." }, next);
  }

  // A recovery link must always end on the password form, whatever was stored.
  const destination = type === "recovery" ? "/account/security" : next;
  return finish(NextResponse.redirect(new URL(destination, origin)));
}
