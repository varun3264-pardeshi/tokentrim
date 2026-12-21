import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as createReportPost } from '@/app/api/reports/route';
import { GET as getReportGet } from '@/app/api/reports/[id]/route';
import { calculatePortfolio, type WorkloadLine } from '@/lib/cost-engine';
import {
  CreateReportRequestSchema,
  getPublicReportById,
  getStoredReportById,
  isValidReportId,
  resetReportsStoreForTesting,
  saveReport,
  sendReportEmail,
  toPublicReport,
  type StoredReport,
} from '@/lib/reports';

const sampleLine: WorkloadLine = {
  id: 'wl-support',
  name: 'Support chatbot',
  modelId: 'gpt-6.3-astra',
  taskType: 'chat',
  qualityRequirement: 'good_enough',
  requestsPerMonth: 100_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  repeatedPrefixShare: 0.5,
  batchDeferrableShare: 0.2,
};

describe('reports lead capture, privacy stripping & storage', () => {
  const originalStoreMode = process.env.REPORTS_STORE_MODE;
  const originalResendKey = process.env.RESEND_API_KEY;
  const originalResendFrom = process.env.RESEND_FROM_EMAIL;

  beforeEach(() => {
    process.env.REPORTS_STORE_MODE = 'memory';
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    resetReportsStoreForTesting();
  });

  afterEach(() => {
    if (originalStoreMode === undefined) {
      delete process.env.REPORTS_STORE_MODE;
    } else {
      process.env.REPORTS_STORE_MODE = originalStoreMode;
    }
    if (originalResendKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = originalResendKey;
    }
    if (originalResendFrom === undefined) {
      delete process.env.RESEND_FROM_EMAIL;
    } else {
      process.env.RESEND_FROM_EMAIL = originalResendFrom;
    }
  });

  it('recomputes portfolio savings server-side and ignores spoofed client totals', async () => {
    const req = new Request('http://localhost:3000/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-real-ip': '203.0.113.42',
      },
      body: JSON.stringify({
        lines: [sampleLine],
        email: 'founder@acme.example',
        companyName: 'Acme Corp',
        role: 'CTO',
        monthlySpendBand: '25k_100k',
        ctaIntent: 'meterline_call',
        // Spoofed fields that must NOT be trusted or persisted
        monthlySavings: 999_999,
        annualSavings: 12_000_000,
      }),
    });

    const response = await createReportPost(req);
    expect(response.status).toBe(201);
    const json = (await response.json()) as {
      ok: boolean;
      id: string;
      shareUrl: string;
      emailSent: boolean;
      emailReason?: string;
    };

    expect(json.ok).toBe(true);
    expect(isValidReportId(json.id)).toBe(true);
    expect(json.shareUrl).toBe(`http://localhost:3000/r/${json.id}`);
    expect(json.emailSent).toBe(false);
    expect(json.emailReason).toBe('email_not_configured');

    const expectedPortfolio = calculatePortfolio([sampleLine]);
    const stored = await getStoredReportById(json.id);
    expect(stored).not.toBeNull();
    expect(stored!.portfolio.monthlySavings).toBeCloseTo(
      expectedPortfolio.monthlySavings,
      6,
    );
    expect(stored!.portfolio.monthlySavings).not.toBe(999_999);
    expect(stored!.email).toBe('founder@acme.example');
    expect(stored!.companyName).toBe('Acme Corp');
    expect(stored!.role).toBe('CTO');
  });

  it('strictly strips email, companyName, role, and spend band in toPublicReport and GET /api/reports/[id]', async () => {
    const stored: StoredReport = {
      id: 'AbCdEf123456',
      createdAt: '2026-12-21T04:00:00.000Z',
      ctaIntent: 'save_report',
      monthlySpendBand: 'over_100k',
      portfolio: calculatePortfolio([sampleLine]),
      email: 'private@secret.example',
      companyName: 'Secret Inc',
      role: 'VP Engineering',
    };

    await saveReport(stored);

    const projected = toPublicReport(stored);
    expect('email' in projected).toBe(false);
    expect('companyName' in projected).toBe(false);
    expect('role' in projected).toBe(false);
    expect('monthlySpendBand' in projected).toBe(false);

    const res = await getReportGet(
      new Request('http://localhost:3000/api/reports/AbCdEf123456'),
      { params: Promise.resolve({ id: 'AbCdEf123456' }) },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      report: Record<string, unknown>;
    };
    expect(body.ok).toBe(true);
    expect(body.report.email).toBeUndefined();
    expect(body.report.companyName).toBeUndefined();
    expect(body.report.role).toBeUndefined();
    expect(body.report.monthlySpendBand).toBeUndefined();
  });

  it('rejects invalid request payloads and oversized Content-Length headers', async () => {
    expect(
      CreateReportRequestSchema.safeParse({
        lines: [],
        ctaIntent: 'save_report',
      }).success,
    ).toBe(false);

    expect(
      CreateReportRequestSchema.safeParse({
        lines: [sampleLine],
        email: 'not-an-email',
      }).success,
    ).toBe(false);

    expect(
      CreateReportRequestSchema.safeParse({
        lines: [{ ...sampleLine, modelId: 'hallucinated-model-999' }],
      }).success,
    ).toBe(false);

    const oversizedReq = new Request('http://localhost:3000/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'content-length': '20000',
      },
      body: JSON.stringify({ lines: [sampleLine] }),
    });
    const oversizedRes = await createReportPost(oversizedReq);
    expect(oversizedRes.status).toBe(413);
  });

  it('saves, reads, and returns null/404 for missing reports', async () => {
    expect(await getPublicReportById('MissingId123')).toBeNull();

    const stored: StoredReport = {
      id: 'ValidId_9876',
      createdAt: '2026-12-21T04:05:00.000Z',
      ctaIntent: 'price_drop_alert',
      monthlySpendBand: '5k_25k',
      portfolio: calculatePortfolio([sampleLine]),
      email: 'ops@example.com',
      companyName: null,
      role: null,
    };
    await saveReport(stored);

    const fetched = await getPublicReportById('ValidId_9876');
    expect(fetched).not.toBeNull();
    expect(fetched!.id).toBe('ValidId_9876');
    expect(fetched!.ctaIntent).toBe('price_drop_alert');

    const missingRes = await getReportGet(
      new Request('http://localhost:3000/api/reports/MissingId123'),
      { params: Promise.resolve({ id: 'MissingId123' }) },
    );
    expect(missingRes.status).toBe(404);
  });

  it('validates report ID format strictly and rejects traversal/short IDs with 404', async () => {
    expect(isValidReportId('AbCd1234')).toBe(true);
    expect(isValidReportId('abc_123-XYZ9')).toBe(true);
    expect(isValidReportId('short')).toBe(false);
    expect(isValidReportId('../etc/passwd')).toBe(false);
    expect(isValidReportId('id with spaces')).toBe(false);
    expect(isValidReportId('a'.repeat(33))).toBe(false);

    const badRes = await getReportGet(
      new Request('http://localhost:3000/api/reports/bad!id'),
      { params: Promise.resolve({ id: 'bad!id' }) },
    );
    expect(badRes.status).toBe(404);
  });

  it('returns email_not_configured cleanly when Resend environment variables are absent', async () => {
    const result = await sendReportEmail({
      to: 'dev@example.com',
      shareUrl: 'http://localhost:3000/r/AbCdEf123456',
      monthlySavings: 1200,
      annualSavings: 14400,
      ctaIntent: 'save_report',
    });
    expect(result).toEqual({ sent: false, reason: 'email_not_configured' });
  });
});
