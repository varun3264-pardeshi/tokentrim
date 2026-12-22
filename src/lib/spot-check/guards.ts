import {
  SPOT_CHECK_RATE_LIMIT_MAX,
  SPOT_CHECK_WINDOW_MS,
} from './types';

export const MAX_SPOT_CHECK_RATE_BUCKETS = 10_000;

const spotCheckBuckets = new Map<string, number[]>();

function pruneSpotCheckBuckets(nowMs: number, windowMs: number): void {
  const cutoff = nowMs - windowMs;
  for (const [key, timestamps] of spotCheckBuckets) {
    if (timestamps.every((ts) => ts <= cutoff)) {
      spotCheckBuckets.delete(key);
    }
  }
  while (spotCheckBuckets.size >= MAX_SPOT_CHECK_RATE_BUCKETS) {
    const oldestKey = spotCheckBuckets.keys().next().value;
    if (oldestKey === undefined) break;
    spotCheckBuckets.delete(oldestKey);
  }
}

export interface SpotCheckRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Tight bounded per-IP sliding-window rate limiter for `POST /api/spot-check`.
 * Kept separate from `/api/intake` so a live comparison never exhausts intake quota.
 */
export function checkSpotCheckRateLimit(
  ip: string,
  nowMs: number = Date.now(),
  maxRequests: number = SPOT_CHECK_RATE_LIMIT_MAX,
  windowMs: number = SPOT_CHECK_WINDOW_MS,
): SpotCheckRateLimitResult {
  const cutoff = nowMs - windowMs;
  const existing = spotCheckBuckets.get(ip);
  if (!existing) {
    pruneSpotCheckBuckets(nowMs, windowMs);
  }
  const active = (existing ?? []).filter((ts) => ts > cutoff);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000),
    );
    spotCheckBuckets.set(ip, active);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  active.push(nowMs);
  spotCheckBuckets.set(ip, active);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - active.length),
    retryAfterSeconds: 0,
  };
}

export function resetSpotCheckGuardsForTesting(): void {
  spotCheckBuckets.clear();
}
