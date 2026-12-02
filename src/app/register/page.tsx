import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { isServerSupabaseConfigured } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return (
    <div className="pt-[68px]">
      <div className="container-luxury grid min-h-[calc(100svh-68px)] items-center gap-12 py-14 lg:grid-cols-2">
        <div className="max-w-md">
          <p className="eyebrow">Create an account</p>
          <h1 className="display mt-4 text-balance text-[clamp(2.2rem,5vw,3.6rem)]">
            One account.
            <br />
            <span className="gold-text">Every device.</span>
          </h1>
          <p className="mt-5 text-[14.5px] leading-relaxed text-ivory/50">
            Save your configurations, keep a single thread of communication with our team, and follow every order from reservation
            to delivery.
          </p>
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-[11.5px] leading-relaxed text-ivory/40">
            We collect only what is needed to serve your order. You can request deletion at any time by emailing our team.
          </div>
        </div>
        <Suspense fallback={<div className="surface h-[480px] animate-pulse" aria-hidden />}>
          <AuthForm mode="register" configured={isServerSupabaseConfigured()} />
        </Suspense>
      </div>
    </div>
  );
}