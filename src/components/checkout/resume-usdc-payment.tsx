"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { COMPANY } from "@/lib/constants";

const UsdcPay = dynamic(() => import("@/components/checkout/usdc-pay").then((module) => module.UsdcPay), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/[0.02]" />
});

/**
 * Lets a buyer finish a USDC payment after a reload. The secret that unlocks
 * the payment lives only in the browser that placed the order.
 */
export function ResumeUsdcPayment({ reference }: { reference: string }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    void import("@/components/checkout/usdc-pay").then(({ readUsdcOrder }) => setToken(readUsdcOrder(reference).token ?? null));
  }, [reference]);

  if (token === undefined) return <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/[0.02]" />;
  if (!token) {
    return (
      <div className="surface p-6 text-[13px] leading-relaxed text-ivory/60">
        This payment can only be completed on the device and browser where the order was placed. Open this link there, or{" "}
        <a href={`${COMPANY.whatsappBase}?text=${encodeURIComponent(`Hello, I need help paying order ${reference}.`)}`} className="text-champagne hover:text-champagne-light">
          message us on WhatsApp
        </a>
        . You can always <Link href={`/track?ref=${reference}`} className="text-champagne hover:text-champagne-light">track the order</Link>.
      </div>
    );
  }
  return <UsdcPay reference={reference} token={token} />;
}
