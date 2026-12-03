"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { authCallbackUrl, rememberNext, safeNext } from "@/lib/auth-redirect";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

type Mode = "login" | "register" | "forgot";

/**
 * Sign-in, sign-up and password recovery.
 *
 * Every Supabase call that sends a link is given an absolute `/auth/callback`
 * URL on the current origin, with no query string, because Supabase matches its
 * Redirect URLs allow-list against the whole URL — `?next=` would make it miss
 * and silently fall back to the project Site URL (often still
 * http://localhost:3000, i.e. ERR_CONNECTION_REFUSED). The destination is
 * remembered in a short-lived cookie instead. See docs/google-auth-setup.md.
 */
export function AuthForm({ mode, configured }: { mode: Mode; configured: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = useMemo(() => safeNext(params.get("next")), [params]);
  const callbackUrl = () => {
    rememberNext(next, window.location.protocol === "https:");
    return authCallbackUrl(window.location.origin);
  };
  const notice = useMemo(() => {
    const description = params.get("error_description");
    if (description) return { tone: "error" as const, text: description };
    if (params.get("verify")) {
      return {
        tone: "ok" as const,
        text: "We sent a confirmation link to your email. Open it to activate your account — the link signs you in automatically."
      };
    }
    if (params.get("reset")) return { tone: "ok" as const, text: "Password updated. Sign in with your new password." };
    return null;
  }, [params]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleEmailAuth(event: React.FormEvent) {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast.error("Authentication is not configured on this deployment yet.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: callbackUrl()
        });
        if (error) throw error;
        setSent(true);
        return;
      }

      if (mode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: callbackUrl()
          }
        });
        if (error) throw error;

        // With email confirmation on, Supabase returns an empty identity list
        // instead of an error when the address is already registered. Saying
        // "check your email" there sends people round in circles.
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          toast.info("That email already has an account. Sign in or reset your password.");
          router.push(`/login?next=${encodeURIComponent(next)}&error=exists&error_description=${encodeURIComponent("That email already has an account. Sign in, or use Forgot password.")}`);
          return;
        }

        if (data.session) {
          // Confirmation is disabled for this project — the account is live now.
          toast.success("Account created.");
          router.push(next);
          router.refresh();
          return;
        }

        toast.success("Check your email to confirm your account.");
        router.push(`/login?verify=1&next=${encodeURIComponent(next)}`);
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.push(next);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast.error("Google sign-in is not configured on this deployment yet.");
      return;
    }
    // Ask Supabase for a hint when it cannot start the flow (provider disabled,
    // origin not allow-listed) instead of leaving the button looking broken.
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl(), skipBrowserRedirect: true }
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data?.url) {
      toast.error("Google sign-in is not enabled for this site yet.");
      return;
    }
    window.location.assign(data.url);
  }

  if (sent) {
    return (
      <div className="surface p-7 text-center">
        <Mail className="mx-auto size-7 text-champagne" />
        <h2 className="mt-4 text-lg">Check your inbox</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ivory/50">
          If an account exists for {email}, a secure reset link is on its way.
        </p>
        <p className="mt-2 text-[11.5px] leading-relaxed text-ivory/35">
          The link opens this site and takes you straight to the password form. It expires after one hour.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="surface p-6 sm:p-8">
      {!configured ? (
        <div className="mb-5 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3.5 text-[11.5px] leading-relaxed text-amber-100/70">
          Supabase credentials are not set for this environment, so accounts are disabled. Ordering, trade-ins and installments
          still work — they are confirmed on WhatsApp.
        </div>
      ) : null}

      {notice ? (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`mb-5 flex items-start gap-2.5 rounded-xl border p-3.5 text-[12px] leading-relaxed ${
            notice.tone === "error"
              ? "border-red-400/30 bg-red-400/[0.07] text-red-100/85"
              : "border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-100/80"
          }`}
        >
          {notice.tone === "error" ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      ) : null}

      <form onSubmit={handleEmailAuth} className="space-y-4">
        {mode === "register" ? (
          <div>
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-2" required autoComplete="name" />
          </div>
        ) : null}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2" required autoComplete="email" />
        </div>
        {mode !== "forgot" ? (
          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {mode === "login" ? (
                <Link href="/forgot-password" className="text-[11px] text-champagne/80 hover:text-champagne">
                  Forgot?
                </Link>
              ) : null}
            </div>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2"
              required
              minLength={8}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
            />
          </div>
        ) : null}

        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Send reset link"}
          <ArrowRight className="size-4" />
        </Button>
      </form>

      {mode !== "forgot" ? (
        <>
          <div className="my-5 flex items-center gap-3 text-[10.5px] uppercase tracking-[0.2em] text-ivory/25">
            <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
          </div>
          <Button variant="outline" size="lg" className="w-full" onClick={handleGoogle} type="button" disabled={busy}>
            Continue with Google
          </Button>
          <p className="mt-5 text-center text-[12.5px] text-ivory/40">
            {mode === "login" ? (
              <>
                New to MAHANDI?{" "}
                <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-champagne hover:text-champagne-light">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-champagne hover:text-champagne-light">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </>
      ) : (
        <p className="mt-5 text-center text-[12.5px] text-ivory/40">
          <Link href="/login" className="text-champagne hover:text-champagne-light">
            Back to sign in
          </Link>
        </p>
      )}
    </div>
  );
}
