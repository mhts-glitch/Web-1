"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { usePromotions } from "@/store/promotions";
import { InlineCountdown } from "./countdown";

const DISMISS_KEY = "mts-promo-dismissed";

/**
 * Slim, fixed offer bar above the header. Its height is published as
 * `--promo-h` so the header, page padding and sticky panels move with it.
 */
export function AnnouncementBar() {
  const { headline } = usePromotions();
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);
  const hidden = !headline || dismissed || pathname.startsWith("/admin");

  useEffect(() => {
    if (headline && window.sessionStorage.getItem(DISMISS_KEY) === headline.id) setDismissed(true);
  }, [headline]);

  useEffect(() => {
    document.documentElement.style.setProperty("--promo-h", hidden ? "0px" : "36px");
  }, [hidden]);

  if (hidden || !headline) return null;

  return (
    <div className="promo-bar fixed inset-x-0 top-0 z-[60] h-9 overflow-hidden border-b border-champagne/20 text-ink">
      <div className="container-luxury flex h-full items-center justify-center gap-2.5 text-[11.5px] sm:gap-4 sm:text-[12.5px]">
        <Sparkles className="hidden size-3.5 shrink-0 animate-pulse sm:block" />
        <Link href="/shop?offer=1" className="flex min-w-0 items-center gap-2 font-medium sm:gap-3">
          <span className="truncate">
            <span className="font-semibold">{headline.title}</span>
            <span className="hidden md:inline"> · {headline.subtitle}</span>
            <span className="md:hidden"> · up to {headline.discountPercent}% off</span>
          </span>
          <span className="hidden shrink-0 rounded-full bg-ink/85 px-2.5 py-0.5 text-[11px] text-champagne-light sm:inline">
            <InlineCountdown withLabel endsAt={headline.endsAt} />
          </span>
        </Link>
        <button
          type="button"
          aria-label="Dismiss offer"
          onClick={() => {
            window.sessionStorage.setItem(DISMISS_KEY, headline.id);
            setDismissed(true);
          }}
          className="absolute right-2 grid size-7 place-items-center rounded-full text-ink/70 transition-colors hover:bg-ink/10 hover:text-ink sm:right-4"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
