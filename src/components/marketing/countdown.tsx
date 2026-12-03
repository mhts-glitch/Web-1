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
  if (now === null || !Number.isFinite(end))
    return { ready: false, done: false, urgent: false, tonight: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const remaining = Math.max(0, end - now);
  const endDate = new Date(end);
  const today = new Date(now);
  return {
    ready: true,
    done: remaining === 0,
    /** Final 24 hours: the UI switches to an urgent style. */
    urgent: remaining > 0 && remaining < 86_400_000,
    /** Ends before midnight today, in the visitor's time zone. */
    tonight: remaining > 0 && endDate.toDateString() === today.toDateString(),
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1000) % 60)
  };
}

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * Inline "Ends in 3d 04:12:55" for slim bars. In the final 24 hours it turns
 * into a pulsing "Ends tonight · 04:12:55" / "Final hours · …".
 */
export function InlineCountdown({ endsAt, className, withLabel = false }: { endsAt: string; className?: string; withLabel?: boolean }) {
  const t = useCountdown(endsAt);
  const time = t.ready ? (t.urgent ? `${pad(t.hours)}:${pad(t.minutes)}:${pad(t.seconds)}` : `${t.days}d ${pad(t.hours)}:${pad(t.minutes)}:${pad(t.seconds)}`) : "--d --:--:--";
  if (t.urgent) {
    return (
      <span className={cn("urgent-pulse inline-flex items-center gap-1.5 rounded-full bg-rose-500/90 px-2 py-0.5 font-medium text-white", className)} suppressHydrationWarning>
        <span className="size-1.5 animate-ping rounded-full bg-white" />
        {t.tonight ? "Ends tonight" : "Final hours"} · <span className="font-mono tabular-nums">{time}</span>
      </span>
    );
  }
  return (
    <span className={className} suppressHydrationWarning>
      {withLabel ? "Ends in " : null}
      <span className="font-mono tabular-nums">{time}</span>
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
  const shown = t.urgent ? units.slice(1) : units;
  return (
    <div className={className}>
      {t.urgent ? (
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-rose-500/90 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
          <span className="size-1.5 animate-ping rounded-full bg-white" /> {t.tonight ? "Ends tonight" : "Final 24 hours"}
        </p>
      ) : null}
    <div className="flex gap-2 sm:gap-3" role="timer" aria-label="Time left in this offer">
      {shown.map((unit) => (
        <div
          key={unit.label}
          className={cn(
            "relative min-w-[58px] overflow-hidden rounded-2xl border bg-ink/50 px-2.5 py-2.5 text-center backdrop-blur-md sm:min-w-[72px] sm:px-3 sm:py-3",
            t.urgent ? "urgent-pulse border-rose-400/60" : "border-white/15"
          )}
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
    </div>
  );
}
