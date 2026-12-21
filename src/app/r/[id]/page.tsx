import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, TrendingDown } from 'lucide-react';
import { ResultsDashboard } from '@/components/ResultsDashboard';
import { getPublicReportById } from '@/lib/reports';

export const dynamic = 'force-dynamic';

interface ReportPageProps {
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

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return {
      title: 'Report not found | TokenTrim',
      description: 'This shared LLM cost optimization report could not be found.',
    };
  }

  const monthly = formatUsd(report.portfolio.monthlySavings);
  const annual = formatUsd(report.portfolio.annualSavings);
  const lineCount = report.portfolio.lines.length;
  const title = `Save ${monthly}/mo (${annual}/yr) — TokenTrim Report`;
  const description = `Deterministic LLM cost optimization across ${lineCount} workload line${lineCount === 1 ? '' : 's'}. Zero AI used in math, zero personal info shared.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function PublicReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    notFound();
  }

  const createdDate = new Date(report.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-200">
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            TokenTrim by Meterline
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Shared LLM Savings Report
          </h1>
          <p className="inline-flex items-center gap-1.5 text-sm text-slate-400">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Generated {createdDate} • Report ID{' '}
            <span className="font-mono text-slate-300">{report.id}</span>
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to calculator
        </Link>
      </div>

      <ResultsDashboard portfolio={report.portfolio} isPublicView />
    </main>
  );
}
