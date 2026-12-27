import { RATE_LIMIT_WINDOW_MS } from "./config";

interface BucketEntry {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 5_000;
const buckets = new Map<string, BucketEntry>();

function pruneExpired(now: number): void {
  for (const [key, entry] of buckets) {
    if (now >= entry.resetAt) {
      buckets.delete(key);
    }
  }
  // Hard cap to prevent unbounded memory growth under rotating IPs
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

export function getClientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[0].slice(0, 64);
  }
  return "local";
}

export function checkRateLimit(
  ip: string,
  namespace: string,
  maxRequests: number,
  windowMs: number = RATE_LIMIT_WINDOW_MS
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (buckets.size >= MAX_BUCKETS) {
    pruneExpired(now);
  }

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
