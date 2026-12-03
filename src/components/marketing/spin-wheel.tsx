"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Gift, Loader2, MessageCircle, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { getSpinStatusAction, spinAction, type SpinStatus } from "@/app/account/spin-actions";
import { usePromotions } from "@/store/promotions";
import { Confetti } from "@/components/order/confetti";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SEGMENT_COLORS = ["#1b1712", "#2a2216"];
const TURNS = 6;

function Wheel({ segments, rotation, spinning }: { segments: number[]; rotation: number; spinning: boolean }) {
  // Each prize appears twice around the wheel so it reads as a "real" wheel.
  const slices = [...segments, ...segments];
  const angle = 360 / slices.length;
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto aspect-square w-[min(300px,78vw)]">
      <div className="absolute -inset-3 rounded-full bg-champagne/20 blur-2xl" />
      {/* Pointer */}
      <div className="absolute left-1/2 top-[-6px] z-10 -translate-x-1/2">
        <div className="h-0 w-0 border-x-[13px] border-t-[22px] border-x-transparent border-t-champagne-light drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]" />
      </div>
      <motion.svg
        viewBox="-100 -100 200 200"
        className="relative h-full w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]"
        animate={{ rotate: rotation }}
        transition={spinning ? { duration: reduce ? 0.01 : 4.6, ease: [0.12, 0.8, 0.12, 1] } : { duration: 0 }}
      >
        <circle r="99" fill="#0b0a09" stroke="#c8ab74" strokeWidth="2" />
        {slices.map((value, index) => {
          const start = ((index * angle - 90 - angle / 2) * Math.PI) / 180;
          const end = (((index + 1) * angle - 90 - angle / 2) * Math.PI) / 180;
          const x1 = Math.cos(start) * 94;
          const y1 = Math.sin(start) * 94;
          const x2 = Math.cos(end) * 94;
          const y2 = Math.sin(end) * 94;
          const mid = ((index * angle - 90) * Math.PI) / 180;
          return (
            <g key={index}>
              <path d={`M0 0 L${x1} ${y1} A94 94 0 0 1 ${x2} ${y2} Z`} fill={SEGMENT_COLORS[index % 2]} stroke="rgba(200,171,116,0.35)" strokeWidth="0.6" />
              <text
                x={Math.cos(mid) * 64}
                y={Math.sin(mid) * 64}
                fill={index % 2 ? "#f6ebd5" : "#c8ab74"}
                fontSize="15"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(${index * angle} ${Math.cos(mid) * 64} ${Math.sin(mid) * 64})`}
              >
                {value}%
              </text>
            </g>
          );
        })}
        {Array.from({ length: slices.length }, (_, index) => {
          const a = ((index * angle - 90 - angle / 2) * Math.PI) / 180;
          return <circle key={index} cx={Math.cos(a) * 96} cy={Math.sin(a) * 96} r="2.2" fill="#f6ebd5" />;
        })}
        <circle r="20" fill="url(#hub)" stroke="#f6ebd5" strokeWidth="1.5" />
        <defs>
          <radialGradient id="hub">
            <stop offset="0%" stopColor="#f6ebd5" />
            <stop offset="100%" stopColor="#8f7448" />
          </radialGradient>
        </defs>
      </motion.svg>
    </div>
  );
}

function SpinDialog({ onClose }: { onClose: () => void }) {
  const [status, setStatus] = useState<SpinStatus | null>(null);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [won, setWon] = useState<{ percent: number; expiresAt: string } | null>(null);
  const [, startTransition] = useTransition();
  const { setBonus } = usePromotions();

  useEffect(() => {
    void getSpinStatusAction().then(setStatus).catch(() => setStatus({ kind: "disabled" }));
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && !spinning && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, spinning]);

  const segments = status && "segments" in status ? status.segments : [2, 3, 4, 5];

  function spin() {
    setSpinning(true);
    startTransition(async () => {
      const result = await spinAction();
      if (!result.ok) {
        setSpinning(false);
        toast.error(result.error);
        return;
      }
      // Land on one of the two slices carrying the prize; the server chose it.
      const slices = result.segments.length * 2;
      const slice = result.index + (Math.random() < 0.5 ? 0 : result.segments.length);
      const angle = 360 / slices;
      const jitter = (Math.random() - 0.5) * angle * 0.6;
      setRotation((current) => current - (current % 360) + 360 * TURNS - slice * angle + jitter);
      window.setTimeout(() => {
        setSpinning(false);
        setWon({ percent: result.percent, expiresAt: result.expiresAt });
        setBonus({ percent: result.percent, expiresAt: result.expiresAt });
      }, 4700);
    });
  }

  const expires = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Spin for an extra discount"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[110] grid place-items-center bg-ink/85 p-4 backdrop-blur-xl"
      onClick={(event) => {
        if (event.target === event.currentTarget && !spinning) onClose();
      }}
    >
      {won ? <Confetti /> : null}
      <motion.div
        initial={{ y: 30, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        className="festive-card relative w-full max-w-md overflow-hidden rounded-[28px] border border-champagne/25 p-6 text-center shadow-luxury sm:p-8"
      >
        <button type="button" onClick={onClose} disabled={spinning} aria-label="Close" className="absolute right-4 top-4 rounded-full p-1.5 text-ivory/40 hover:text-ivory disabled:opacity-30">
          <X className="size-4" />
        </button>
        <p className="eyebrow justify-center">Subscriber reward</p>
        <h2 className="display mt-2 text-[26px]">Spin for an extra {segments[0]}–{segments[segments.length - 1]}%</h2>
        <p className="mt-2 text-[12.5px] text-ivory/50">Stacks on top of every offer and bulk discount. One spin every 30 days.</p>

        <div className="mt-6">
          <Wheel segments={segments} rotation={rotation} spinning={spinning} />
        </div>

        <div className="mt-6 min-h-[96px]">
          {!status ? (
            <Loader2 className="mx-auto size-5 animate-spin text-champagne" />
          ) : won ? (
            <div aria-live="polite">
              <p className="text-[22px] font-medium text-ivory">
                You won <span className="gold-text">{won.percent}% off</span>!
              </p>
              <p className="mt-1 text-[12px] text-ivory/50">Applied automatically at checkout until {expires(won.expiresAt)}. Single use.</p>
              <Button asChild className="mt-4" variant="gold">
                <Link href="/shop" onClick={onClose}>
                  Use it now
                </Link>
              </Button>
            </div>
          ) : status.kind === "ready" ? (
            <Button type="button" size="lg" variant="gold" disabled={spinning} onClick={spin} className="w-full" data-magnetic="6">
              {spinning ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {spinning ? "Spinning…" : "Spin the wheel"}
            </Button>
          ) : status.kind === "won" ? (
            <p className="text-[13px] text-ivory/70">
              You already have <strong className="text-champagne-light">{status.percent}% off</strong> waiting — it applies at checkout until{" "}
              {expires(status.expiresAt)}.
            </p>
          ) : status.kind === "cooldown" ? (
            <p className="text-[13px] text-ivory/60">Your next spin unlocks on {expires(status.nextSpinAt)}. Watch WhatsApp for new offers meanwhile.</p>
          ) : status.kind === "signed-out" ? (
            <div className="space-y-2">
              <p className="text-[13px] text-ivory/60">Create a free account and tick “Send me updates on WhatsApp” to unlock your spin.</p>
              <Button asChild variant="gold" className="w-full">
                <Link href="/register?next=/account" onClick={onClose}>
                  Create account & spin
                </Link>
              </Button>
              <Link href="/login" onClick={onClose} className="block text-[12px] text-ivory/45 hover:text-ivory">
                Already have an account? Sign in
              </Link>
            </div>
          ) : status.kind === "needs-whatsapp" ? (
            <div className="space-y-2">
              <p className="text-[13px] text-ivory/60">The wheel is a thank-you for WhatsApp subscribers. Subscribe in your account, then come back to spin.</p>
              <Button asChild variant="whatsapp" className="w-full">
                <Link href="/account#whatsapp" onClick={onClose}>
                  <MessageCircle className="size-4" /> Subscribe on WhatsApp
                </Link>
              </Button>
            </div>
          ) : (
            <p className="text-[13px] text-ivory/50">The wheel is resting right now — it comes back with our next sale.</p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/** A button that opens the wheel. Hidden when the admin has switched the wheel off. */
export function SpinWheelLauncher({ className, label }: { className?: string; label?: string }) {
  const { config, bonus } = usePromotions();
  const [open, setOpen] = useState(false);
  const wheel = config.spinWheel;
  if (!wheel?.enabled) return null;
  const low = wheel.segments[0];
  const high = wheel.segments[wheel.segments.length - 1];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "ripple-host group relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-champagne/40 bg-champagne/[0.08] px-4 py-2.5 text-[13px] text-champagne-light transition-colors hover:bg-champagne/15",
          className
        )}
      >
        <Gift className="size-4 transition-transform group-hover:rotate-12" />
        {bonus ? `Your ${bonus.percent}% spin bonus is active` : (label ?? `Spin for an extra ${low}–${high}% off`)}
      </button>
      <AnimatePresence>{open ? <SpinDialog onClose={() => setOpen(false)} /> : null}</AnimatePresence>
    </>
  );
}
