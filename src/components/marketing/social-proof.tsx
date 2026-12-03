"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { getCountry } from "@/lib/constants";
import type { RecentPurchase } from "@/lib/repository/orders";

const FIRST_DELAY = 14_000;
const VISIBLE_FOR = 6_500;
const GAP = 26_000;
const SESSION_KEY = "mts-proof-off";

function ago(iso: string) {
  const minutes = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
}

/**
 * "Someone in Nairobi just reserved…" — built only from real orders of the
 * last three days (device, city, time; never a name). Shows nothing when
 * there are no recent orders, and the visitor can dismiss it for the session.
 */
export function SocialProof() {
  const pathname = usePathname();
  const [purchases, setPurchases] = useState<RecentPurchase[]>([]);
  const [index, setIndex] = useState(-1);
  const [off, setOff] = useState(true);

  const hidden = pathname.startsWith("/admin") || pathname.startsWith("/cart") || pathname.startsWith("/account") || pathname === "/login" || pathname === "/register";

  useEffect(() => {
    setOff(sessionStorage.getItem(SESSION_KEY) === "1");
    let cancelled = false;
    fetch("/api/social-proof")
      .then((response) => (response.ok ? response.json() : { purchases: [] }))
      .then((body: { purchases?: RecentPurchase[] }) => {
        if (!cancelled) setPurchases(body.purchases ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (off || hidden || purchases.length === 0) return;
    let step = 0;
    let timer = window.setTimeout(function show() {
      setIndex(step % purchases.length);
      timer = window.setTimeout(() => {
        setIndex(-1);
        step += 1;
        // Each real order is shown at most twice per visit.
        if (step < purchases.length * 2) timer = window.setTimeout(show, GAP);
      }, VISIBLE_FOR);
    }, FIRST_DELAY);
    return () => window.clearTimeout(timer);
  }, [off, hidden, purchases]);

  const current = index >= 0 ? purchases[index] : null;
  if (!current || off || hidden) return null;
  const country = getCountry(current.countryCode);

  return (
    <div
      role="status"
      aria-live="polite"
      key={`${current.createdAt}-${index}`}
      className="proof-enter fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-3 z-[65] flex max-w-[min(340px,calc(100vw-80px))] items-center gap-3 rounded-2xl border border-white/12 bg-graphite/95 p-2.5 pr-8 shadow-luxury backdrop-blur-xl lg:bottom-6 lg:left-6"
    >
      <Link href={`/product/${current.productSlug}`} className="flex min-w-0 items-center gap-3">
        <span className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-white/10">
          <Image src={current.image} alt="" fill sizes="48px" className="object-cover" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[12.5px] text-ivory">
            Someone in {current.city || country?.name || "East Africa"} reserved
          </span>
          <span className="block truncate text-[12.5px] font-medium text-champagne-light">{current.productName}</span>
          <span className="block text-[10.5px] text-ivory/40">{ago(current.createdAt)} · verified order</span>
        </span>
      </Link>
      <button
        type="button"
        aria-label="Hide purchase notices"
        onClick={() => {
          sessionStorage.setItem(SESSION_KEY, "1");
          setOff(true);
        }}
        className="absolute right-2 top-2 rounded-full p-1 text-ivory/35 hover:text-ivory"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
