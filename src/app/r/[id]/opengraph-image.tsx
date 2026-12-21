import { ImageResponse } from 'next/og';
import { getPublicReportById } from '@/lib/reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const alt = 'TokenTrim LLM Cost Optimization Report';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

interface OgImageProps {
  params: Promise<{ id: string }>;
}

function formatUsd(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: abs >= 100 || abs === 0 ? 0 : 2,
    maximumFractionDigits: abs >= 100 || abs === 0 ? 0 : 2,
  }).format(abs);
  return amount < 0 ? `-${formatted}` : formatted;
}

export default async function ReportOpenGraphImage({ params }: OgImageProps) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-start',
            backgroundColor: '#020617',
            padding: '72px',
            color: '#f8fafc',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              padding: '8px 18px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid rgba(52, 211, 153, 0.4)',
              color: '#a7f3d0',
              fontSize: 20,
              fontWeight: 600,
            }}
          >
            TokenTrim by Meterline
          </div>
          <div
            style={{
              marginTop: 32,
              fontSize: 64,
              fontWeight: 800,
              letterSpacing: '-0.03em',
            }}
          >
            Report not found
          </div>
          <div
            style={{
              marginTop: 16,
              fontSize: 28,
              color: '#94a3b8',
            }}
          >
            Run your own deterministic LLM cost estimate at TokenTrim.
          </div>
        </div>
      ),
      size,
    );
  }

  const { portfolio } = report;
  const monthlySavings = formatUsd(portfolio.monthlySavings);
  const annualSavings = formatUsd(portfolio.annualSavings);
  const currentMonthly = formatUsd(portfolio.currentMonthlyCost);
  const optimizedMonthly = formatUsd(portfolio.optimizedMonthlyCost);
  const lineCount = portfolio.lines.length;
  const reductionPct =
    portfolio.currentMonthlyCost > 0 && portfolio.monthlySavings > 0
      ? Math.round((portfolio.monthlySavings / portfolio.currentMonthlyCost) * 100)
      : 0;

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#020617',
          backgroundImage:
            'radial-gradient(circle at 85% 15%, rgba(16, 185, 129, 0.22), transparent 45%)',
          padding: '64px 72px',
          color: '#f8fafc',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        {/* Top row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '10px 20px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid rgba(52, 211, 153, 0.45)',
              color: '#a7f3d0',
              fontSize: 22,
              fontWeight: 600,
            }}
          >
            TokenTrim by Meterline
          </div>
          <div
            style={{
              display: 'flex',
              padding: '8px 18px',
              borderRadius: '9999px',
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              border: '1px solid #334155',
              color: '#cbd5e1',
              fontSize: 18,
              fontWeight: 500,
            }}
          >
            Deterministic • Zero PII
          </div>
        </div>

        {/* Main savings hero */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div
            style={{
              fontSize: 24,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              color: '#6ee7b7',
              fontWeight: 600,
            }}
          >
            Projected Annual Savings
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '24px',
            }}
          >
            <span
              style={{
                fontSize: 96,
                fontWeight: 800,
                letterSpacing: '-0.04em',
                color: '#ffffff',
                lineHeight: 1,
              }}
            >
              {annualSavings}
            </span>
            <span
              style={{
                fontSize: 38,
                fontWeight: 700,
                color: '#34d399',
              }}
            >
              {monthlySavings}/mo
            </span>
          </div>
          <div
            style={{
              marginTop: 8,
              fontSize: 26,
              color: '#cbd5e1',
            }}
          >
            {currentMonthly}/mo → {optimizedMonthly}/mo ({reductionPct}% lower)
            across {lineCount} workload line{lineCount === 1 ? '' : 's'}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #1e293b',
            paddingTop: '24px',
            fontSize: 20,
            color: '#94a3b8',
          }}
        >
          <div>
            downgrade → caching → batch → routing → committed capacity
          </div>
          <div style={{ color: '#e2e8f0', fontWeight: 600 }}>
            Zero AI used in math
          </div>
        </div>
      </div>
    ),
    size,
  );
}
