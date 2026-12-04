"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { isSmallScreen, useOnScreen } from "./use-backgrounds";

type Point = [number, number];

/** Points spread evenly along a rounded rectangle (units: phone height = 1). */
const BUCKETS = 6;

function roundedRect(cx: number, cy: number, w: number, h: number, r: number, count: number): Point[] {
  const straightW = w - 2 * r;
  const straightH = h - 2 * r;
  const arc = (Math.PI / 2) * r;
  const total = 2 * straightW + 2 * straightH + 4 * arc;
  const points: Point[] = [];
  for (let index = 0; index < count; index += 1) {
    let d = (index / count) * total;
    const corners: [number, number, number][] = [
      [cx + w / 2 - r, cy - h / 2 + r, -Math.PI / 2],
      [cx + w / 2 - r, cy + h / 2 - r, 0],
      [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2],
      [cx - w / 2 + r, cy - h / 2 + r, Math.PI]
    ];
    const edges: [Point, Point][] = [
      [[cx - w / 2 + r, cy - h / 2], [cx + w / 2 - r, cy - h / 2]],
      [[cx + w / 2, cy - h / 2 + r], [cx + w / 2, cy + h / 2 - r]],
      [[cx + w / 2 - r, cy + h / 2], [cx - w / 2 + r, cy + h / 2]],
      [[cx - w / 2, cy + h / 2 - r], [cx - w / 2, cy - h / 2 + r]]
    ];
    for (let side = 0; side < 4; side += 1) {
      const [a, b] = edges[side]!;
      const length = side % 2 === 0 ? straightW : straightH;
      if (d <= length) {
        const k = length ? d / length : 0;
        points.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
        break;
      }
      d -= length;
      if (d <= arc) {
        const [ox, oy, start] = corners[side]!;
        const angle = start + (d / arc) * (Math.PI / 2);
        points.push([ox + Math.cos(angle) * r, oy + Math.sin(angle) * r]);
        break;
      }
      d -= arc;
    }
  }
  return points;
}

function circle(cx: number, cy: number, r: number, count: number): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  });
}

/** Back of an iPhone Pro: rounded body, square camera plateau, three lenses. */
function iphone(total: number): Point[] {
  const body = Math.round(total * 0.58);
  const rest = total - body;
  return [
    ...roundedRect(0, 0, 0.49, 1, 0.075, body),
    ...roundedRect(-0.1, -0.33, 0.21, 0.21, 0.05, Math.round(rest * 0.34)),
    ...circle(-0.15, -0.38, 0.035, Math.round(rest * 0.2)),
    ...circle(-0.15, -0.28, 0.035, Math.round(rest * 0.2)),
    ...circle(-0.06, -0.33, 0.035, rest - Math.round(rest * 0.34) - 2 * Math.round(rest * 0.2))
  ];
}

/** Back of a Galaxy Ultra: squarer body and a vertical column of lenses. */
function galaxy(total: number): Point[] {
  const body = Math.round(total * 0.6);
  const rest = total - body;
  const lens = Math.floor(rest / 4);
  return [
    ...roundedRect(0, 0, 0.48, 1, 0.03, body),
    ...circle(-0.14, -0.4, 0.03, lens),
    ...circle(-0.14, -0.31, 0.03, lens),
    ...circle(-0.14, -0.22, 0.03, lens),
    ...circle(-0.06, -0.37, 0.014, rest - 3 * lens)
  ];
}

const FORM = 2600;
const HOLD = 3200;
const SCATTER = 2600;
const CYCLE = FORM + HOLD + SCATTER;

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/**
 * Gold stars that gather into the outline of an iPhone, hold, drift apart,
 * then gather into a Galaxy — looping behind the brand section.
 */
export function PhoneConstellation({ className, align = "center" }: { className?: string; align?: "center" | "right" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const running = useOnScreen(ref);
  const runningRef = useRef(running);
  const controlRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const small = isSmallScreen();
    const count = small ? 70 : 110;
    const shapes = [iphone(count), galaxy(count)];
    const stars = Array.from({ length: count }, (_, index) => ({
      // Home position for the drifting phase, as a fraction of the canvas.
      hx: Math.random(),
      hy: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.25 + Math.random() * 0.5,
      size: 0.8 + Math.random() * 1.3,
      order: index
    }));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (Math.abs(rect.width - width) < 1 && Math.abs(rect.height - height) < 1) return;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const start = performance.now();
    let frame = 0;
    const positions: Point[] = stars.map(() => [0, 0]);
    const buckets: number[][] = Array.from({ length: BUCKETS }, () => []);
    // Phones redraw at 30 fps: the motion is slow, and it leaves the main
    // thread free for scrolling.
    const minFrame = small ? 1000 / 30 - 2 : 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      const elapsed = reduce ? FORM + 100 : now - start;
      const cycle = Math.floor(elapsed / CYCLE);
      const t = elapsed % CYCLE;
      const shape = shapes[cycle % 2]!;
      let formed: number;
      if (t < FORM) formed = ease(t / FORM);
      else if (t < FORM + HOLD) formed = 1;
      else formed = 1 - ease((t - FORM - HOLD) / SCATTER);

      const phoneH = Math.min(height * 0.86, small ? 420 : 560);
      const cx = align === "right" && !small ? width * 0.74 : width * 0.5;
      const cy = height * 0.5;
      const seconds = elapsed / 1000;

      stars.forEach((star, index) => {
        const driftX = (star.hx + Math.sin(seconds * star.speed * 0.3 + star.phase) * 0.03) * width;
        const driftY = (star.hy + Math.cos(seconds * star.speed * 0.25 + star.phase) * 0.04) * height;
        const target = shape[index % shape.length]!;
        const tx = cx + target[0] * phoneH + Math.sin(seconds * 1.3 + star.phase) * 1.2;
        const ty = cy + target[1] * phoneH + Math.cos(seconds * 1.1 + star.phase) * 1.2;
        positions[index] = [driftX + (tx - driftX) * formed, driftY + (ty - driftY) * formed];
      });

      ctx.clearRect(0, 0, width, height);
      // Threads between close stars; they tighten into the outline as it forms.
      // Lines are grouped into a few opacity buckets and stroked once per
      // bucket, instead of one stroke (and one colour string) per line.
      const reach = 64 - formed * 30;
      const reachSq = reach * reach;
      const strength = 0.12 + formed * 0.3;
      ctx.lineWidth = 0.6;
      for (const bucket of buckets) bucket.length = 0;
      for (let a = 0; a < positions.length; a += 1) {
        const [ax, ay] = positions[a]!;
        for (let b = a + 1; b < positions.length; b += 1) {
          const [bx, by] = positions[b]!;
          const dx = ax - bx;
          const dy = ay - by;
          const distanceSq = dx * dx + dy * dy;
          if (distanceSq > reachSq) continue;
          const closeness = 1 - Math.sqrt(distanceSq) / reach;
          buckets[Math.min(BUCKETS - 1, Math.floor(closeness * BUCKETS))]!.push(ax, ay, bx, by);
        }
      }
      buckets.forEach((bucket, index) => {
        if (!bucket.length) return;
        ctx.strokeStyle = `rgba(200,171,116,${(((index + 0.5) / BUCKETS) * strength).toFixed(3)})`;
        ctx.beginPath();
        for (let i = 0; i < bucket.length; i += 4) {
          ctx.moveTo(bucket[i]!, bucket[i + 1]!);
          ctx.lineTo(bucket[i + 2]!, bucket[i + 3]!);
        }
        ctx.stroke();
      });
      ctx.fillStyle = "rgb(246,235,213)";
      positions.forEach(([x, y], index) => {
        const star = stars[index]!;
        const twinkle = 0.55 + 0.45 * Math.sin(seconds * 2 * star.speed + star.phase);
        ctx.globalAlpha = 0.35 + twinkle * 0.5;
        ctx.beginPath();
        ctx.arc(x, y, star.size * (0.8 + formed * 0.4), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      frame = 0;
      if (!runningRef.current) return;
      frame = requestAnimationFrame(loop);
      if (now - lastDraw < minFrame) return;
      lastDraw = now;
      draw(now);
    };
    draw(performance.now());
    controlRef.current = () => {
      if (!reduce && runningRef.current && !frame) frame = requestAnimationFrame(loop);
    };
    controlRef.current();
    return () => {
      cancelAnimationFrame(frame);
      controlRef.current = null;
      observer.disconnect();
    };
  }, [reduce, align]);

  // Start and stop without rebuilding the stars or resizing the canvas.
  useEffect(() => {
    runningRef.current = running;
    controlRef.current?.();
  }, [running]);

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none h-full w-full", className)} />;
}
