"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";

type Frame = {
  eyebrow: string;
  title: string;
  copy: string;
  stat: string;
  statLabel: string;
};

/**
 * One smoothed scroll-progress value drives the whole sequence: cross-fade,
 * scale, and vertical drift. Reduced motion falls back to a static stack.
 */
export function ScrollSequence({ frames }: { frames: Frame[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  if (reduce) {
    return (
      <div className="container-luxury grid gap-10 py-20 md:grid-cols-3">
        {frames.map((frame) => (
          <div key={frame.title} className="surface p-7">
            <p className="eyebrow">{frame.eyebrow}</p>
            <h3 className="mt-4 text-2xl tracking-tight">{frame.title}</h3>
            <p className="mt-3 text-[14px] leading-relaxed text-ivory/55">{frame.copy}</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <section ref={containerRef} style={{ height: `${frames.length * 80}vh` }} className="relative">
      <div className="sticky top-0 flex h-screen items-center overflow-hidden">
        <div className="container-luxury w-full">
          <div className="grid items-center gap-10 md:grid-cols-[1.05fr_1fr]">
            <div className="relative min-h-[300px]">
              {frames.map((frame, index) => {
                const start = index / frames.length;
                const end = (index + 1) / frames.length;
                return (
                  <FrameCopy
                    key={frame.title}
                    frame={frame}
                    progress={progress}
                    start={start}
                    end={end}
                    index={index}
                    total={frames.length}
                  />
                );
              })}
            </div>
            <div className="relative hidden h-[52vh] overflow-hidden rounded-[32px] border border-white/8 md:block">
              <Orbit progress={progress} />
              <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-6">
                <div>
                  <p className="display text-4xl">0{frames.length}</p>
                  <p className="mt-1 text-[10.5px] uppercase tracking-[0.24em] text-ivory/40">Standards we hold</p>
                </div>
                <ProgressRail progress={progress} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FrameCopy({
  frame,
  progress,
  start,
  end,
  index,
  total
}: {
  frame: Frame;
  progress: ReturnType<typeof useSpring>;
  start: number;
  end: number;
  index: number;
  total: number;
}) {
  const opacity = useTransform(progress, [start - 0.08, start + 0.06, end - 0.1, end], [0, 1, 1, 0]);
  const y = useTransform(progress, [start - 0.08, start + 0.12], [40, 0]);
  const blur = useTransform(progress, [start - 0.08, start + 0.08], ["blur(8px)", "blur(0px)"]);

  return (
    <motion.div
      style={{ opacity, y, filter: blur }}
      className={index === 0 ? "relative" : "absolute inset-0"}
      aria-hidden={index !== 0}
    >
      <p className="eyebrow">{frame.eyebrow}</p>
      <h3 className="display mt-5 text-balance text-[clamp(2.1rem,4.8vw,3.8rem)]">{frame.title}</h3>
      <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ivory/55">{frame.copy}</p>
      <div className="mt-8 flex items-baseline gap-3">
        <span className="display text-[2.4rem] gold-text">{frame.stat}</span>
        <span className="text-[11px] uppercase tracking-[0.2em] text-ivory/40">{frame.statLabel}</span>
      </div>
      <p className="mt-6 text-[11px] tracking-[0.28em] text-ivory/25">
        {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
      </p>
    </motion.div>
  );
}

function ProgressRail({ progress }: { progress: ReturnType<typeof useSpring> }) {
  const height = useTransform(progress, [0, 1], ["0%", "100%"]);
  return (
    <div className="relative h-28 w-px bg-white/12">
      <motion.div style={{ height }} className="absolute inset-x-0 top-0 bg-champagne" />
    </div>
  );
}

function Orbit({ progress }: { progress: ReturnType<typeof useSpring> }) {
  const rotate = useTransform(progress, [0, 1], [-12, 18]);
  const scale = useTransform(progress, [0, 1], [1.02, 1.16]);
  const glowY = useTransform(progress, [0, 1], [-30, 40]);

  return (
    <motion.div style={{ rotate, scale }} className="absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(200,171,116,0.22),transparent_55%),radial-gradient(circle_at_70%_75%,rgba(120,140,170,0.18),transparent_60%)]" />
      <motion.div
        style={{ y: glowY }}
        className="absolute left-1/2 top-1/2 size-[68%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-champagne/20"
      />
      <div className="absolute left-1/2 top-1/2 size-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
      <div className="absolute left-1/2 top-1/2 size-[84%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
      <div className="noise absolute inset-0" />
    </motion.div>
  );
}