import { RATE_LIMIT_WINDOW_MS } from "./config";

interface BucketEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, BucketEntry>();

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "local";
}

export function checkRateLimit(
  ip: string,
  namespace: string,
  maxRequests: number,
  windowMs: number = RATE_LIMIT_WINDOW_MS
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const key = `${namespace}:${ip}`;
  const entry = buckets.get(key);

  if (!entry || now >= entry.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }

  if (entry.count >= maxRequests) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }

  entry.count += 1;
  return { ok: true, retryAfterSec: 0 };
}
