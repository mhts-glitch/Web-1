"use client";

import { useMemo } from "react";

function seeded(index: number, salt: number) {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

const W = 1440;
const H = 900;

/** Orthogonal PCB-style routes with 45° bends, generated once (deterministic). */
function buildTraces(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const fromLeft = index % 2 === 0;
    let x = fromLeft ? 0 : W;
    let y = 40 + seeded(index, 1) * (H - 80);
    const points: [number, number][] = [[x, y]];
    const segments = 3 + Math.floor(seeded(index, 2) * 3);
    for (let step = 0; step < segments; step += 1) {
      const run = 60 + seeded(index, step + 3) * 220;
      x += fromLeft ? run : -run;
      points.push([x, y]);
      const bend = (seeded(index, step + 9) - 0.5) * 160;
      x += fromLeft ? Math.abs(bend) : -Math.abs(bend);
      y = Math.min(H - 20, Math.max(20, y + bend));
      points.push([x, y]);
    }
    const d = points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join(" ");
    const end = points[points.length - 1]!;
    return {
      d,
      end,
      duration: 6 + seeded(index, 20) * 6,
      delay: -seeded(index, 21) * 10
    };
  });
}

/** Thin gold circuit routes with light pulses running along them. */
export function CircuitTraces({ dense = false }: { dense?: boolean }) {
  const traces = useMemo(() => buildTraces(dense ? 18 : 12), [dense]);
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      {traces.map((trace, index) => (
        <g key={index}>
          <path d={trace.d} className="circuit-trace" />
          <circle cx={trace.end[0]} cy={trace.end[1]} r="3.2" className="circuit-pad" />
          <path
            d={trace.d}
            pathLength={1000}
            className="circuit-pulse"
            style={{ "--dur": `${trace.duration}s`, "--delay": `${trace.delay}s` } as React.CSSProperties}
          />
        </g>
      ))}
    </svg>
  );
}
