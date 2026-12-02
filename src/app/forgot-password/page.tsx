import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { isServerSupabaseConfigured } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <div className="pt-[68px]">
      <div className="container-luxury flex min-h-[calc(100svh-68px)] items-center justify-center py-14">
        <div className="w-full max-w-md">
          <p className="eyebrow text-center">Account recovery</p>
          <h1 className="display mt-4 text-center text-[clamp(1.9rem,4vw,2.8rem)]">Reset your password</h1>
          <p className="mt-3 text-center text-[13.5px] leading-relaxed text-ivory/45">
            Enter the email on your account and we will send a secure reset link.
          </p>
          <div className="mt-8">
            <Suspense fallback={<div className="surface h-[280px] animate-pulse" aria-hidden />}>
              <AuthForm mode="forgot" configured={isServerSupabaseConfigured()} />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}