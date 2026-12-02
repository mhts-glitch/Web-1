import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" aria-label="MAHANDI TECH SUPPLIERS — home" className={cn("group flex items-center gap-3", className)}>
      <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-champagne/40 bg-gradient-to-br from-champagne/25 via-transparent to-champagne/10">
        <span className="font-mono text-[13px] font-semibold tracking-tight text-champagne-light">M</span>
        <span className="shimmer-border absolute inset-0 opacity-60" />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="text-[13.5px] font-semibold tracking-[0.22em] text-ivory">MAHANDI</span>
          <span className="mt-1 text-[8.5px] uppercase tracking-[0.3em] text-ivory/40">Tech Suppliers</span>
        </span>
      ) : null}
    </Link>
  );
}