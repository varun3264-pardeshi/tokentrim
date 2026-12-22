import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { calculatePortfolio, type WorkloadLine } from '@/lib/cost-engine';
import { getClientIp } from '@/lib/intake';
import {
  CreateReportRequestSchema,
  REPORT_MAX_BODY_BYTES,
  saveReport,
  sendReportEmail,
  type StoredReport,
} from '@/lib/reports';

export const runtime = 'nodejs';

const MAX_REPORT_RATE_BUCKETS = 10_000;
const REPORT_RATE_LIMIT_MAX = 15;
const REPORT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const reportRateBuckets = new Map<string, number[]>();

function pruneReportRateBuckets(nowMs: number): void {
  const cutoff = nowMs - REPORT_RATE_LIMIT_WINDOW_MS;
  for (const [key, timestamps] of reportRateBuckets) {
    if (timestamps.every((ts) => ts <= cutoff)) {
      reportRateBuckets.delete(key);
    }
  }
  while (reportRateBuckets.size >= MAX_REPORT_RATE_BUCKETS) {
    const oldestKey = reportRateBuckets.keys().next().value;
    if (oldestKey === undefined) break;
    reportRateBuckets.delete(oldestKey);
  }
}

function checkReportRateLimit(ip: string, nowMs: number = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const cutoff = nowMs - REPORT_RATE_LIMIT_WINDOW_MS;
  const existing = reportRateBuckets.get(ip);
  if (!existing) {
    pruneReportRateBuckets(nowMs);
  }
  const active = (existing ?? []).filter((ts) => ts > cutoff);

  if (active.length >= REPORT_RATE_LIMIT_MAX) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + REPORT_RATE_LIMIT_WINDOW_MS - nowMs) / 1000),
    );
    reportRateBuckets.set(ip, active);
    return { allowed: false, retryAfterSeconds };
  }

  active.push(nowMs);
  reportRateBuckets.set(ip, active);
  return { allowed: true, retryAfterSeconds: 0 };
}

function generateReportId(): string {
  return crypto.randomBytes(12).toString('base64url');
}

function resolveBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const vercelUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
  }
  try {
    const origin = new URL(request.url).origin;
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
      return origin;
    }
  } catch {
    // Fall back to safe localhost origin below
  }
  return 'http://localhost:3000';
}

export async function POST(request: Request): Promise<NextResponse> {
  // 1. Reject oversized payloads before parsing JSON
  const contentLengthHeader = request.headers.get('content-length');
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : Number.NaN;
  if (Number.isFinite(contentLength) && contentLength > REPORT_MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Request payload is too large (max 16 KB).',
      },
      { status: 413 },
    );
  }

  // 2. Bounded per-IP rate limiting (reusing non-spoofable edge IP helper)
  const clientIp = getClientIp(request.headers);
  const rate = checkReportRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many report saves. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      },
    );
  }

  // 3. Read, size-check (prevents chunked/missing Content-Length bypass), and parse JSON body
  let rawBody: unknown;
  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > REPORT_MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Request payload is too large (max 16 KB).' },
        { status: 413 },
      );
    }
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid JSON request body.' },
      { status: 400 },
    );
  }

  const parsed = CreateReportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          'Please check your report details and try again.',
      },
      { status: 400 },
    );
  }

  // 4. Recompute portfolio deterministically server-side to prevent spoofing
  const normalizedLines: WorkloadLine[] = parsed.data.lines.map((line, idx) => ({
    id: line.id || `line-${idx + 1}`,
    name: line.name,
    modelId: line.modelId,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchDeferrableShare: line.batchDeferrableShare,
  }));

  const portfolio = calculatePortfolio(normalizedLines);
  const id = generateReportId();
  const normalizedEmail = parsed.data.email?.trim() || null;

  const storedReport: StoredReport = {
    id,
    createdAt: new Date().toISOString(),
    ctaIntent: parsed.data.ctaIntent,
    monthlySpendBand: parsed.data.monthlySpendBand ?? null,
    portfolio,
    email: normalizedEmail,
    companyName: parsed.data.companyName?.trim() || null,
    role: parsed.data.role?.trim() || null,
  };

  // 5. Persist report
  try {
    await saveReport(storedReport);
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'Could not save your report right now. Please try again.',
      },
      { status: 500 },
    );
  }

  const shareUrl = `${resolveBaseUrl(request)}/r/${id}`;

  // 6. Send transactional email if recipient email was supplied
  let emailSent = false;
  let emailReason: string | undefined;

  if (normalizedEmail) {
    const emailResult = await sendReportEmail({
      to: normalizedEmail,
      shareUrl,
      monthlySavings: portfolio.monthlySavings,
      annualSavings: portfolio.annualSavings,
      ctaIntent: storedReport.ctaIntent,
      companyName: storedReport.companyName,
    });
    emailSent = emailResult.sent;
    emailReason = emailResult.reason;
  }

  return NextResponse.json(
    {
      ok: true,
      id,
      shareUrl,
      emailSent,
      ...(emailReason ? { emailReason } : {}),
    },
    { status: 201 },
  );
}
