"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion-fx";

const COLORS = ["#f6ebd5", "#c8ab74", "#e7d5b2", "#8f7448", "#ffffff", "#1fa855"];

/** A short, one-shot burst of gold confetti from the top of the screen. Canvas-based, ~2.8 s. */
export function Confetti({ pieces = 140 }: { pieces?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || prefersReducedMotion()) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
    };
    resize();
    window.addEventListener("resize", resize);

    const width = () => canvas.width;
    const particles = Array.from({ length: pieces }, (_, index) => {
      const fromLeft = index % 2 === 0;
      return {
        x: fromLeft ? width() * 0.15 : width() * 0.85,
        y: canvas.height * 0.35,
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 9) * ratio,
        vy: -(9 + Math.random() * 11) * ratio,
        size: (5 + Math.random() * 6) * ratio,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.35,
        color: COLORS[index % COLORS.length]!,
        shape: index % 3
      };
    });

    const start = performance.now();
    let frame = 0;
    const draw = (time: number) => {
      const elapsed = time - start;
      context.clearRect(0, 0, canvas.width, canvas.height);
      const fade = Math.max(0, 1 - Math.max(0, elapsed - 1900) / 900);
      for (const particle of particles) {
        particle.vy += 0.32 * ratio;
        particle.vx *= 0.985;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.rotation += particle.spin;
        context.save();
        context.globalAlpha = fade;
        context.translate(particle.x, particle.y);
        context.rotate(particle.rotation);
        context.fillStyle = particle.color;
        if (particle.shape === 0) context.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        else if (particle.shape === 1) {
          context.beginPath();
          context.arc(0, 0, particle.size / 3, 0, Math.PI * 2);
          context.fill();
        } else context.fillRect(-particle.size / 6, -particle.size / 2, particle.size / 3, particle.size);
        context.restore();
      }
      if (elapsed < 2800) frame = requestAnimationFrame(draw);
      else context.clearRect(0, 0, canvas.width, canvas.height);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [pieces]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[150] h-full w-full" />;
}
