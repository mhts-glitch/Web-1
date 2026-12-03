"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail, MessageCircle } from "lucide-react";
import { COUNTRIES } from "@/lib/constants";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/lib/env";
import { useRegion } from "@/store/region";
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

  const region = useRegion();
  const [fullName, setFullName] = useState("");
  const [countryCode, setCountryCode] = useState(region.country.code);
  const [phone, setPhone] = useState("");
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const dialCode = COUNTRIES.find((entry) => entry.code === countryCode)?.dialCode ?? "+";
  /** null = still checking, true/false = what Supabase reports for the Google provider. */
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);

  // Ask Supabase which providers are switched on, so a disabled Google provider
  // shows a clear message here instead of a raw JSON error page from Supabase.
  useEffect(() => {
    if (!configured || !SUPABASE_URL || !SUPABASE_PUBLIC_KEY) {
      setGoogleEnabled(false);
      return;
    }
    const controller = new AbortController();
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_PUBLIC_KEY }, signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((settings: { external?: Record<string, boolean> } | null) => {
        // If the settings call itself fails, let the button try rather than hide it.
        setGoogleEnabled(settings ? Boolean(settings.external?.google) : true);
      })
      .catch(() => setGoogleEnabled(true));
    return () => controller.abort();
  }, [configured]);

  /** E.164-ish: keep digits, prefix the chosen country's dial code when the user typed a local number. */
  function normalisedPhone() {
    const raw = phone.trim();
    if (!raw) return "";
    if (raw.startsWith("+")) return `+${raw.replace(/\D/g, "")}`;
    const digits = raw.replace(/\D/g, "").replace(/^0+/, "");
    const prefix = dialCode.replace(/\D/g, "");
    return prefix ? `+${prefix}${digits}` : `+${digits}`;
  }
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
        const fullPhone = normalisedPhone();
        if (whatsappOptIn && fullPhone.replace(/\D/g, "").length < 9) {
          toast.error("Add your WhatsApp number to receive updates, or untick the updates box.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              phone: fullPhone,
              country_code: countryCode,
              whatsapp_opt_in: Boolean(whatsappOptIn && fullPhone)
            },
            emailRedirectTo: callbackUrl()
          }
        });
        if (error) throw error;

        // With email confirmation on, Supabase returns an empty identity list
        // instead of an error when the address is already registered. Saying
        // "check your email" there sends people round in circles.
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          // Often the account was made with "Continue with Google": the same
          // email is one account, so point people at Google or a new password.
          const hint = "That email already has an account. Use Continue with Google if you signed up with Google, or Forgot password to set a password.";
          toast.info(hint);
          router.push(`/login?next=${encodeURIComponent(next)}&error=exists&error_description=${encodeURIComponent(hint)}`);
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
      const message = error instanceof Error ? error.message : "Authentication failed";
      // A Google-only account has no password yet, so a password sign-in fails
      // with the same "invalid credentials" error as a typo.
      toast.error(
        /invalid login credentials/i.test(message)
          ? "Wrong email or password. If you signed up with Google, use Continue with Google, or Forgot password to add a password."
          : message
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    if (googleEnabled === false) {
      toast.info("Google sign-in is being switched on. Please use email and password for now.");
      return;
    }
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
        {mode === "register" ? (
          <>
            <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] gap-3">
              <div>
                <Label htmlFor="country">Country</Label>
                <select
                  id="country"
                  value={countryCode}
                  onChange={(event) => setCountryCode(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-graphite px-3 text-[13px] text-ivory focus:border-champagne/50 focus:outline-none"
                >
                  {COUNTRIES.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.flag} {entry.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="phone">WhatsApp number</Label>
                <div className="relative mt-2">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-ivory/40">
                    {dialCode.length > 1 ? dialCode : ""}
                  </span>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="712 345 678"
                    autoComplete="tel-national"
                    className={dialCode.length > 1 ? "pl-14" : ""}
                  />
                </div>
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-3.5">
              <input
                type="checkbox"
                checked={whatsappOptIn}
                onChange={(event) => setWhatsappOptIn(event.target.checked)}
                className="mt-0.5 size-4 accent-emerald-400"
              />
              <span className="text-[12px] leading-relaxed text-ivory/70">
                <span className="flex items-center gap-1.5 font-medium text-ivory">
                  <MessageCircle className="size-3.5 text-emerald-300" /> Send me updates on WhatsApp
                </span>
                New devices, restocks, discounts and festive offers. Reply STOP any time to unsubscribe.
              </span>
            </label>
          </>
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
          <Button
            variant="outline"
            size="lg"
            className="w-full gap-3"
            onClick={handleGoogle}
            type="button"
            disabled={busy || googleEnabled === null}
            aria-describedby={googleEnabled === false ? "google-status" : undefined}
          >
            <GoogleMark />
            {mode === "register" ? "Sign up with Google" : "Continue with Google"}
          </Button>
          {googleEnabled === false ? (
            <p id="google-status" className="mt-2 text-center text-[11px] text-ivory/35">
              Google sign-in is not switched on yet — email and password work now.
            </p>
          ) : null}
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

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.66 4.1-5.5 4.1-3.3 0-6-2.74-6-6.2s2.7-6.2 6-6.2c1.88 0 3.14.8 3.86 1.49l2.63-2.54C16.83 3.2 14.63 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.66 0 9.4-3.98 9.4-9.58 0-.64-.07-1.13-.16-1.62H12z" />
    </svg>
  );
}
