import Link from "next/link";
import { cn } from "@/lib/utils";
import { VerifiedSeal } from "@/components/layout/verified-seal";

/**
 * Brand lockup: M monogram, wordmark with the gold verified seal, and
 * "Verified Tech Suppliers". The seal is a button with its own panel, so it
 * sits beside the home links rather than inside one (a button cannot be
 * nested in a link). The monogram and tagline are extra mouse targets for
 * the same home link and are hidden from keyboard and screen readers.
 */
export function Logo({
  className,
  compact = false,
  sealPlacement = "below"
}: {
  className?: string;
  compact?: boolean;
  sealPlacement?: "below" | "above";
}) {
  const monogram = (
    <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-champagne/40 bg-gradient-to-br from-champagne/25 via-transparent to-champagne/10">
      <span className="font-mono text-[13px] font-semibold tracking-tight text-champagne-light">M</span>
      <span className="shimmer-border absolute inset-0 opacity-60" />
    </span>
  );

  if (compact) {
    return (
      <Link href="/" aria-label="MAHANDI TECH SUPPLIERS — home" className={cn("group flex items-center", className)}>
        {monogram}
      </Link>
    );
  }

  return (
    <span className={cn("group flex items-center gap-3", className)}>
      <Link href="/" tabIndex={-1} aria-hidden="true">
        {monogram}
      </Link>
      <span className="flex flex-col leading-none">
        <span className="flex items-center gap-1.5">
          <Link href="/" aria-label="MAHANDI TECH SUPPLIERS — home" className="text-[13.5px] font-semibold tracking-[0.22em] text-ivory">
            MAHANDI
          </Link>
          <VerifiedSeal placement={sealPlacement} />
        </span>
        <Link
          href="/"
          tabIndex={-1}
          aria-hidden="true"
          className="mt-1 text-[8.5px] uppercase tracking-[0.3em] text-champagne/85"
        >
          Verified Tech Suppliers
        </Link>
      </span>
    </span>
  );
}
