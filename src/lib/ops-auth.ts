import "server-only";
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Guard for operator-only GET routes (health checks, maintenance).
 *
 * Uses CRON_SECRET, which Vercel also sends on scheduled invocations, so one
 * secret covers both. Fails closed in production when the secret is missing:
 * without it the route answers 401 rather than exposing anything.
 */
export function authorizeOpsRequest(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Bearer ") && safeEqual(header.slice(7).trim(), secret)) return true;

  const key = new URL(request.url).searchParams.get("key");
  return Boolean(key) && safeEqual(key as string, secret);
}
