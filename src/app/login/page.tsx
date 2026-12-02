import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { isServerSupabaseConfigured } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="pt-[68px]">
      <div className="container-luxury grid min-h-[calc(100svh-68px)] items-center gap-12 py-14 lg:grid-cols-2">
        <div className="max-w-md">
          <p className="eyebrow">Client account</p>
          <h1 className="display mt-4 text-balance text-[clamp(2.2rem,5vw,3.6rem)]">
            Welcome back to
            <br />
            <span className="gold-text">MAHANDI.</span>
          </h1>
          <p className="mt-5 text-[14.5px] leading-relaxed text-ivory/50">
            Track order intents, revisit your wishlist, follow trade-in and installment applications, and continue conversations
            with our specialists.
          </p>
          <ul className="mt-8 space-y-2.5 text-[13px] text-ivory/45">
            {["Order references and status history", "Saved devices and price alerts", "Trade-in and installment applications", "Direct messages with our team"].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="size-1 rounded-full bg-champagne" /> {item}
              </li>
            ))}
          </ul>
        </div>
        <Suspense fallback={<div className="surface h-[420px] animate-pulse" aria-hidden />}>
          <AuthForm mode="login" configured={isServerSupabaseConfigured()} />
        </Suspense>
      </div>
    </div>
  );
}