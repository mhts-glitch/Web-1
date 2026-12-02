"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

type Mode = "login" | "register" | "forgot";

export function AuthForm({ mode, configured }: { mode: Mode; configured: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/account";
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
          redirectTo: `${window.location.origin}/auth/callback?next=/account/security`
        });
        if (error) throw error;
        setSent(true);
        return;
      }

      if (mode === "register") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`
          }
        });
        if (error) throw error;
        toast.success("Check your email to confirm your account.");
        router.push("/login?verify=1");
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
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` }
    });
    if (error) toast.error(error.message);
  }

  if (sent) {
    return (
      <div className="surface p-7 text-center">
        <Mail className="mx-auto size-7 text-champagne" />
        <h2 className="mt-4 text-lg">Check your inbox</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ivory/50">
          If an account exists for {email}, a secure reset link is on its way.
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
          <Button variant="outline" size="lg" className="w-full" onClick={handleGoogle} type="button">
            Continue with Google
          </Button>
          <p className="mt-5 text-center text-[12.5px] text-ivory/40">
            {mode === "login" ? (
              <>
                New to MAHANDI?{" "}
                <Link href="/register" className="text-champagne hover:text-champagne-light">Create an account</Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link href="/login" className="text-champagne hover:text-champagne-light">Sign in</Link>
              </>
            )}
          </p>
        </>
      ) : (
        <p className="mt-5 text-center text-[12.5px] text-ivory/40">
          <Link href="/login" className="text-champagne hover:text-champagne-light">Back to sign in</Link>
        </p>
      )}
    </div>
  );
}