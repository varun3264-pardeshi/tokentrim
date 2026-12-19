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

const rateBuckets = new Map<string, RateBucket>();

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
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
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
  const bucket = rateBuckets.get(ip) ?? { timestamps: [] };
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
    };
  }

  spendState.spentUsd += safeEstimate;
  return {
    allowed: true,
    spentUsd: spendState.spentUsd,
    capUsd,
    remainingUsd: Math.max(0, capUsd - spendState.spentUsd),
    resetAtIso: getNextUtcMidnightIso(now),
  };
}

/**
 * Adjusts today's reserved spend to match actual reported token usage.
 */
export function reconcileDailySpend(
  reservedUsd: number,
  actualUsd: number,
  now: Date = new Date(),
): void {
  syncSpendDay(now);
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
