"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { COMPANY } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Gold scalloped seal with a check, drawn inline so it stays crisp at any size. */
export function SealIcon({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`seal-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3e2b8" />
          <stop offset="0.55" stopColor="#c9a96e" />
          <stop offset="1" stopColor="#8f6f3a" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#seal-${id})`}
        d="M12 1.5l2.4 1.8 3-.2 1 2.8 2.6 1.6-.8 2.9 1.3 2.7-2.3 1.9-.4 3-2.9.6-1.7 2.5-2.7-1.3-2.7 1.3-1.7-2.5-2.9-.6-.4-3L1.5 13l1.3-2.7L2 7.4l2.6-1.6 1-2.8 3 .2z"
      />
      <path d="M7.6 12.3l3 3 5.8-6.1" fill="none" stroke="#1a1408" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const PROOFS = [
  `Physical shop in ${COMPANY.location}`,
  "Every device IMEI-checked before dispatch",
  "Written warranty certificate with every device",
  `Official line: ${COMPANY.phoneDisplay}. We never ask for PINs or OTPs`
];

/**
 * The verified seal next to the wordmark. Tapping it opens a small panel that
 * says what "verified" means, so the badge is checkable proof, not decoration.
 */
export function VerifiedSeal({ placement = "below" }: { placement?: "below" | "above" }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={root} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Verified seller: see what this means"
        className="-m-1.5 grid place-items-center rounded-full p-1.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-champagne/60"
      >
        <SealIcon className="size-[15px]" />
      </button>
      {open ? (
        <span
          id={panelId}
          role="dialog"
          aria-label="Verified MAHANDI seller"
          className={cn(
            "absolute -left-36 z-[60] w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-champagne/30 bg-[#17171a] p-4 text-left shadow-[0_18px_50px_-12px_rgba(0,0,0,0.8)]",
            placement === "below" ? "top-full mt-3" : "bottom-full mb-3"
          )}
        >
          <span className="flex items-center gap-2 text-[12.5px] font-medium tracking-normal text-champagne-light">
            <SealIcon className="size-4" /> Verified MAHANDI seller
          </span>
          <span className="mt-3 block space-y-2">
            {PROOFS.map((proof) => (
              <span key={proof} className="flex gap-2 text-[11.5px] leading-snug tracking-normal text-ivory/75">
                <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-300" /> {proof}
              </span>
            ))}
          </span>
          <Link
            href="/trust"
            onClick={() => setOpen(false)}
            className="mt-3.5 block text-[11.5px] tracking-normal text-champagne underline-offset-4 hover:underline"
          >
            How we verify every device →
          </Link>
        </span>
      ) : null}
    </span>
  );
}
