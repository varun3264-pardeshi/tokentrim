/**
 * Abuse protection & cost safety guards for `POST /api/intake`.
 *
 * MVP scope note: state is held in memory per server/serverless instance.
 * Production scaling to multi-region/high traffic should swap this store
 * for Upstash Redis / Vercel KV (documented in ARCHITECTURE.md).
 */

export const DAILY_SPEND_CAP_USD = 5.0;
export const RATE_LIMIT_MAX_REQUESTS = 10;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// Conservative worst-case estimate per intake call (used to reserve budget before LLM call).
// Example: ~1,500 input tokens + ~1,000 output tokens on gpt-4o-mini / equivalent small parser model.
export const ESTIMATED_MAX_CALL_COST_USD = 0.005;

interface RateBucket {
  timestamps: number[];
}

interface DailySpendState {
  utcDate: string;
  spentUsd: number;
}

export const MAX_RATE_BUCKETS = 10_000;

const rateBuckets = new Map<string, RateBucket>();

function pruneRateBuckets(nowMs: number, windowMs: number): void {
  const cutoff = nowMs - windowMs;
  for (const [key, bucket] of rateBuckets) {
    if (bucket.timestamps.every((ts) => ts <= cutoff)) {
      rateBuckets.delete(key);
    }
  }
  while (rateBuckets.size >= MAX_RATE_BUCKETS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey === undefined) break;
    rateBuckets.delete(oldestKey);
  }
}

let spendState: DailySpendState = {
  utcDate: getUtcDateKey(),
  spentUsd: 0,
};

function getUtcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function getNextUtcMidnightIso(now: Date = new Date()): string {
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0),
  );
  return next.toISOString();
}

export function getClientIp(headers: Headers): string {
  // Only trust platform-specific headers when explicitly running behind that proxy
  if (process.env.TRUST_CLOUDFLARE_HEADERS === 'true') {
    const cfIp = headers.get('cf-connecting-ip')?.trim();
    if (cfIp) return cfIp.slice(0, 64);
  }
  if (process.env.VERCEL === '1') {
    const vercelIp = headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
    if (vercelIp) return vercelIp.slice(0, 64);
  }
  if (process.env.TRUST_PROXY_HEADERS === 'true') {
    const realIp = headers.get('x-real-ip')?.trim();
    if (realIp) return realIp.slice(0, 64);
  }
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    // Take rightmost entry appended by the nearest proxy when no trusted edge header exists
    const parts = forwarded
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last.slice(0, 64);
  }
  return 'unknown';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  ip: string,
  nowMs: number = Date.now(),
  maxRequests: number = RATE_LIMIT_MAX_REQUESTS,
  windowMs: number = RATE_LIMIT_WINDOW_MS,
): RateLimitResult {
  const cutoff = nowMs - windowMs;
  const existing = rateBuckets.get(ip);
  if (!existing) {
    pruneRateBuckets(nowMs, windowMs);
  }
  const bucket = existing ?? { timestamps: [] };
  const active = bucket.timestamps.filter((ts) => ts > cutoff);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000),
    );
    rateBuckets.set(ip, { timestamps: active });
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  active.push(nowMs);
  rateBuckets.set(ip, { timestamps: active });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - active.length),
    retryAfterSeconds: 0,
  };
}

export interface SpendCheckResult {
  allowed: boolean;
  spentUsd: number;
  capUsd: number;
  remainingUsd: number;
  resetAtIso: string;
  utcDate: string;
}

function syncSpendDay(now: Date): void {
  const today = getUtcDateKey(now);
  if (spendState.utcDate !== today) {
    spendState = { utcDate: today, spentUsd: 0 };
  }
}

export function getDailySpendStatus(
  now: Date = new Date(),
  capUsd: number = DAILY_SPEND_CAP_USD,
): SpendCheckResult {
  syncSpendDay(now);
  return {
    allowed: spendState.spentUsd < capUsd,
    spentUsd: spendState.spentUsd,
    capUsd,
    remainingUsd: Math.max(0, capUsd - spendState.spentUsd),
    resetAtIso: getNextUtcMidnightIso(now),
    utcDate: spendState.utcDate,
  };
}

/**
 * Atomically reserves `estimatedCostUsd` from today's cap before invoking the LLM.
 * Prevents concurrent requests from overshooting the hard $5/day cap.
 */
export function reserveDailySpend(
  estimatedCostUsd: number = ESTIMATED_MAX_CALL_COST_USD,
  now: Date = new Date(),
  capUsd: number = DAILY_SPEND_CAP_USD,
): SpendCheckResult {
  syncSpendDay(now);
  const safeEstimate = Math.max(0, estimatedCostUsd);
  if (spendState.spentUsd + safeEstimate > capUsd) {
    return {
      allowed: false,
      spentUsd: spendState.spentUsd,
      capUsd,
      remainingUsd: Math.max(0, capUsd - spendState.spentUsd),
      resetAtIso: getNextUtcMidnightIso(now),
      utcDate: spendState.utcDate,
    };
  }

  spendState.spentUsd += safeEstimate;
  return {
    allowed: true,
    spentUsd: spendState.spentUsd,
    capUsd,
    remainingUsd: Math.max(0, capUsd - spendState.spentUsd),
    resetAtIso: getNextUtcMidnightIso(now),
    utcDate: spendState.utcDate,
  };
}

/**
 * Adjusts today's reserved spend to match actual reported token usage.
 * Guards against cross-midnight drift by ignoring reservations from a previous UTC day.
 */
export function reconcileDailySpend(
  reservedUsd: number,
  actualUsd: number,
  reservedUtcDate?: string,
  now: Date = new Date(),
): void {
  syncSpendDay(now);
  if (reservedUtcDate && spendState.utcDate !== reservedUtcDate) {
    return;
  }
  const delta = Math.max(0, actualUsd) - Math.max(0, reservedUsd);
  spendState.spentUsd = Math.max(0, spendState.spentUsd + delta);
}

export function resetIntakeGuardsForTesting(): void {
  rateBuckets.clear();
  spendState = {
    utcDate: getUtcDateKey(),
    spentUsd: 0,
  };
}
