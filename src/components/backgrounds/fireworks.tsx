"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#f6ebd5", "#e7d5b2", "#c8ab74", "#d9b26a", "#b8935a"];

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number };

/**
 * Gold fireworks bursting in the side margins (never behind the middle of the
 * page, where people read). Trails fade with destination-out so the canvas
 * stays transparent over the aurora.
 */
export function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let small = false;
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      small = width < 640;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const sparks: Spark[] = [];
    let nextBurst = performance.now() + 300;
    let last = performance.now();
    let frame = 0;

    const burst = () => {
      const left = Math.random() < 0.5;
      const margin = small ? 0.3 : 0.22;
      const x = left ? width * (0.03 + Math.random() * margin) : width * (0.97 - Math.random() * margin);
      const y = height * (0.12 + Math.random() * 0.4);
      const count = small ? 28 : 48;
      const color = COLORS[Math.floor(Math.random() * COLORS.length)] ?? COLORS[0]!;
      const speed = (small ? 1.4 : 1.8) + Math.random() * 1.6;
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + Math.random() * 0.2;
        const velocity = speed * (0.55 + Math.random() * 0.45);
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          life: 0,
          max: 60 + Math.random() * 45,
          color: Math.random() < 0.22 ? "#fff6e2" : color,
          size: 0.9 + Math.random() * 1.5
        });
      }
    };

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const step = Math.min(3, (time - last) / 16.67);
      last = time;
      if (document.hidden) return;
      if (time > nextBurst) {
        burst();
        nextBurst = time + (small ? 1700 : 1100) + Math.random() * 1000;
      }
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.26)";
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      for (let index = sparks.length - 1; index >= 0; index -= 1) {
        const spark = sparks[index]!;
        spark.life += step;
        const drag = Math.pow(0.984, step);
        spark.vx *= drag;
        spark.vy = spark.vy * drag + 0.032 * step;
        spark.x += spark.vx * step;
        spark.y += spark.vy * step;
        const remaining = 1 - spark.life / spark.max;
        if (remaining <= 0) {
          sparks.splice(index, 1);
          continue;
        }
        ctx.globalAlpha = remaining * 0.9;
        ctx.fillStyle = spark.color;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.size * (0.5 + remaining * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}
