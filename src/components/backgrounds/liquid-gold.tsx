"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { isSmallScreen, useOnScreen } from "./use-backgrounds";

const VERTEX = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

/* Domain-warped noise shaded as brushed molten gold, with a ripple that
   spreads from wherever the visitor moves or taps. */
const FRAGMENT = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_ripple;
uniform float u_rippleAge;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = u_res.x / u_res.y;
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 m = vec2(u_mouse.x * aspect, u_mouse.y);
  float t = u_time * 0.045;

  float d = distance(p, m);
  float ripple = sin(d * 34.0 - u_rippleAge * 6.5) * exp(-d * 4.5) * exp(-u_rippleAge * 0.85) * u_ripple;
  p += (p - m) / (d + 0.0001) * ripple * 0.02;
  p += (m - p) * 0.035 * exp(-d * 3.0);

  vec2 q = vec2(fbm(p * 1.5 + t), fbm(p * 1.5 - t + 3.1));
  vec2 r = vec2(fbm(p * 1.3 + 2.0 * q + vec2(1.7, 9.2) + t * 0.6), fbm(p * 1.3 + 2.0 * q + vec2(8.3, 2.8) - t * 0.4));
  float f = fbm(p * 1.15 + 2.4 * r);

  float bands = 0.5 + 0.5 * sin(f * 11.0 + r.x * 4.0);
  float spec = pow(bands, 10.0);
  vec3 dark = vec3(0.035, 0.030, 0.026);
  vec3 bronze = vec3(0.34, 0.25, 0.13);
  vec3 gold = vec3(0.78, 0.64, 0.40);
  vec3 light = vec3(1.0, 0.94, 0.80);
  vec3 col = mix(dark, bronze, smoothstep(0.28, 0.82, f));
  col = mix(col, gold, smoothstep(0.6, 0.98, bands) * 0.6 * smoothstep(0.3, 0.7, f));
  col += light * spec * 0.4 * smoothstep(0.35, 0.75, f);
  col += light * abs(ripple) * 0.25;
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Molten gold under the hero. Rendered at a fraction of screen resolution
 * (the surface is soft anyway), paused off-screen and in background tabs,
 * and frozen to one frame for reduced motion. Without WebGL it renders
 * nothing and the aurora shows through.
 */
export function LiquidGold({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const running = useOnScreen(ref);
  const runningRef = useRef(running);
  const controlRef = useRef<(() => void) | null>(null);
  const state = useRef({ mouse: [0.7, 0.55], target: [0.7, 0.55], ripple: 0, rippleStart: 0, lastPulse: 0 });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power", preserveDrawingBuffer: false });
    if (!gl) {
      canvas.style.display = "none";
      return;
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      canvas.style.display = "none";
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      canvas.style.display = "none";
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = {
      res: gl.getUniformLocation(program, "u_res"),
      time: gl.getUniformLocation(program, "u_time"),
      mouse: gl.getUniformLocation(program, "u_mouse"),
      ripple: gl.getUniformLocation(program, "u_ripple"),
      rippleAge: gl.getUniformLocation(program, "u_rippleAge")
    };

    const small = isSmallScreen();
    const scale = small ? 0.35 : 0.5;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width * scale));
      const nextHeight = Math.max(1, Math.round(rect.height * scale));
      if (nextWidth === canvas.width && nextHeight === canvas.height) return;
      canvas.width = Math.max(1, Math.round(rect.width * scale));
      canvas.height = Math.max(1, Math.round(rect.height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const local = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return [(clientX - rect.left) / rect.width, 1 - (clientY - rect.top) / rect.height] as const;
    };
    const pulse = (strength: number) => {
      const now = performance.now();
      const s = state.current;
      s.ripple = strength;
      s.rippleStart = now;
      s.lastPulse = now;
    };
    const onMove = (event: PointerEvent) => {
      const [x, y] = local(event.clientX, event.clientY);
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      state.current.target = [x, y];
      if (performance.now() - state.current.lastPulse > 900 && Math.hypot(event.movementX, event.movementY) > 18) pulse(0.55);
    };
    const onDown = (event: PointerEvent) => {
      const [x, y] = local(event.clientX, event.clientY);
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      state.current.target = [x, y];
      state.current.mouse = [x, y];
      pulse(1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });

    const start = performance.now();
    let frame = 0;
    let lastDraw = 0;
    const draw = (now: number) => {
      const s = state.current;
      s.mouse[0]! += (s.target[0]! - s.mouse[0]!) * 0.05;
      s.mouse[1]! += (s.target[1]! - s.mouse[1]!) * 0.05;
      gl.uniform2f(uniforms.res, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, (now - start) / 1000 + 40);
      gl.uniform2f(uniforms.mouse, s.mouse[0]!, s.mouse[1]!);
      gl.uniform1f(uniforms.ripple, s.ripple);
      gl.uniform1f(uniforms.rippleAge, (now - s.rippleStart) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    const loop = (now: number) => {
      frame = 0;
      if (!runningRef.current) return;
      frame = requestAnimationFrame(loop);
      // Phones draw at ~30fps; the motion is slow enough that nobody can tell.
      if (small && now - lastDraw < 32) return;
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
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    };
  }, [reduce]);

  // Pause and resume without recompiling the shaders.
  useEffect(() => {
    runningRef.current = running;
    controlRef.current?.();
  }, [running]);

  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none h-full w-full", className)} />;
}
