"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function useCountdown(endsAt: string | null | undefined) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const end = endsAt ? Date.parse(endsAt) : NaN;
  // Before hydration render a stable placeholder so server and client agree.
  if (now === null || !Number.isFinite(end)) return { ready: false, done: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const remaining = Math.max(0, end - now);
  return {
    ready: true,
    done: remaining === 0,
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1000) % 60)
  };
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Inline "3d 04:12:55" for slim bars. */
export function InlineCountdown({ endsAt, className }: { endsAt: string; className?: string }) {
  const t = useCountdown(endsAt);
  return (
    <span className={cn("font-mono tabular-nums", className)} suppressHydrationWarning>
      {t.ready ? `${t.days}d ${pad(t.hours)}:${pad(t.minutes)}:${pad(t.seconds)}` : "--d --:--:--"}
    </span>
  );
}

/** Four flip-style tiles for hero placements. */
export function CountdownTiles({ endsAt, className }: { endsAt: string; className?: string }) {
  const t = useCountdown(endsAt);
  const units = [
    { label: "Days", value: t.days },
    { label: "Hours", value: t.hours },
    { label: "Mins", value: t.minutes },
    { label: "Secs", value: t.seconds }
  ];
  return (
    <div className={cn("flex gap-2 sm:gap-3", className)} role="timer" aria-label="Time left in this offer">
      {units.map((unit) => (
        <div
          key={unit.label}
          className="relative min-w-[58px] overflow-hidden rounded-2xl border border-white/15 bg-ink/50 px-2.5 py-2.5 text-center backdrop-blur-md sm:min-w-[72px] sm:px-3 sm:py-3"
        >
          <span
            key={unit.value}
            className="block animate-tick font-mono text-[22px] font-medium tabular-nums text-ivory sm:text-[30px]"
            suppressHydrationWarning
          >
            {t.ready ? pad(unit.value) : "--"}
          </span>
          <span className="mt-0.5 block text-[9px] uppercase tracking-[0.22em] text-ivory/45 sm:text-[10px]">{unit.label}</span>
        </div>
      ))}
    </div>
  );
}
