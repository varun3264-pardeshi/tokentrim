'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  GitBranch,
  Info,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { SaveReportPanel, type CtaIntent } from '@/components/SaveReportPanel';
import { LiveSpotCheck } from '@/components/LiveSpotCheck';
import { AdvancedCharts } from '@/components/AdvancedCharts';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { QualityTier } from '@/lib/catalog';
import type {
  LeverKey,
  PortfolioResult,
  WorkloadLineResult,
} from '@/lib/cost-engine';

interface ResultsDashboardProps {
  portfolio: PortfolioResult;
  isPublicView?: boolean;
}

interface LeverMeta {
  key: LeverKey;
  step: number;
  label: string;
  shortLabel: string;
  color: string;
  badgeClass: string;
  description: string;
}

const LEVER_META: Record<LeverKey, LeverMeta> = {
  downgrade: {
    key: 'downgrade',
    step: 1,
    label: 'Model downgrade',
    shortLabel: 'Downgrade',
    color: '#34d399', // emerald-400
    badgeClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
    description:
      'Switch to the lowest-cost model that still meets your quality tier for each task.',
  },
  caching: {
    key: 'caching',
    step: 2,
    label: 'Prompt caching',
    shortLabel: 'Caching',
    color: '#38bdf8', // sky-400
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
    description:
      'Applied to repeated input prefixes on the recommended model only.',
  },
  batch: {
    key: 'batch',
    step: 3,
    label: 'Batch pricing',
    shortLabel: 'Batch',
    color: '#a78bfa', // violet-400
    badgeClass: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
    description:
      'Async batch discount applied strictly to post-cache spend on the recommended model.',
  },
  routing: {
    key: 'routing',
    step: 4,
    label: 'Smart routing',
    shortLabel: 'Routing',
    color: '#fbbf24', // amber-400
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
    description:
      'Routes routine requests to a smaller model on remaining post-batch spend.',
  },
  committedCapacity: {
    key: 'committedCapacity',
    step: 5,
    label: 'Meterline 20% committed discount',
    shortLabel: 'Meterline 20%',
    color: '#fb923c', // orange-400
    badgeClass: 'border-orange-400/40 bg-orange-500/15 text-orange-200',
    description:
      'Flat 20% committed-capacity discount applied to post-routing spend.',
  },
};

const QUALITY_TIER_BADGES: Record<
  QualityTier,
  { label: string; className: string }
> = {
  frontier: {
    label: 'Frontier',
    className: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
  },
  strong: {
    label: 'Strong',
    className: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
  },
  fast: {
    label: 'Fast',
    className: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  },
};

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

function formatAxisUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`;
  return `$${Math.round(value)}`;
}

function formatSavingsPercent(savings: number, baseline: number): string {
  if (baseline <= 0 || savings <= 0) return '0%';
  return `${Math.round((savings / baseline) * 100)}%`;
}

interface ChartDatum {
  key: LeverKey;
  name: string;
  fullLabel: string;
  savings: number;
  sharePercent: number;
  color: string;
  description: string;
  step: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}

function LeverTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="max-w-xs rounded-xl border border-slate-700 bg-slate-950 p-3 shadow-xl">
      <div className="flex items-center gap-2 text-xs font-semibold text-white">
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm"
          style={{ backgroundColor: item.color }}
          aria-hidden="true"
        />
        Step {item.step}: {item.fullLabel}
      </div>
      <div className="mt-1.5 font-mono text-base font-bold text-white">
        {formatUsd(item.savings)}/mo
        <span className="ml-2 text-xs font-normal text-slate-300">
          ({item.sharePercent.toFixed(1)}% of savings)
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">
        {item.description}
      </p>
    </div>
  );
}

function WorkloadLineCard({ result }: { result: WorkloadLineResult }) {
  const {
    line,
    currentModel,
    recommendedModel,
    recommendationReason,
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    levers,
    leverOrder,
    routingAssumedSplit,
    routingRationale,
    topThreeOptions,
  } = result;

  const modelChanged = currentModel.id !== recommendedModel.id;
  const activeLevers = leverOrder.filter((key) => levers[key] > 0.01);
  const pctSaved = formatSavingsPercent(monthlySavings, currentMonthlyCost);

  return (
    <article
      aria-labelledby={`line-result-heading-${line.id}`}
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6"
    >
      {/* Card header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4
              id={`line-result-heading-${line.id}`}
              className="text-lg font-semibold text-white"
            >
              {line.name}
            </h4>
            {monthlySavings > 0 && (
              <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                {pctSaved} reduction
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-200">
            <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-medium text-slate-200">
              {currentModel.name}{' '}
              <span className="font-mono text-slate-400">
                ({formatUsd(currentMonthlyCost)}/mo)
              </span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span
              className={`rounded-md border px-2 py-0.5 font-medium ${
                modelChanged
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-slate-950 text-slate-100'
              }`}
            >
              {modelChanged
                ? `Switch to ${recommendedModel.name}`
                : `Keep ${recommendedModel.name}`}
            </span>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Line savings
          </div>
          <div className="mt-0.5 font-mono text-xl font-bold text-emerald-300">
            {formatUsd(monthlySavings)}/mo
          </div>
          <div className="font-mono text-xs text-slate-300">
            {formatUsd(annualSavings)}/yr • Now {formatUsd(optimizedMonthlyCost)}/mo
          </div>
        </div>
      </div>

      {/* Recommendation reason & routing rationale */}
      <div className="mt-4 space-y-2.5">
        <p className="text-sm leading-relaxed text-slate-200">
          {recommendationReason}
        </p>

        {routingRationale && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
              routingAssumedSplit.targetModel
                ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
                : 'border-slate-800 bg-slate-950/60 text-slate-300'
            }`}
          >
            <GitBranch
              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                routingAssumedSplit.targetModel
                  ? 'text-amber-300'
                  : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span>
              <strong className="font-semibold text-white">
                Smart routing:
              </strong>{' '}
              {routingRationale}
            </span>
          </div>
        )}
      </div>

      {/* Per-line sequential lever pills */}
      {activeLevers.length > 0 && (
        <div
          className="mt-4 flex flex-wrap gap-2"
          aria-label={`Savings levers for ${line.name}`}
        >
          {activeLevers.map((key) => {
            const meta = LEVER_META[key];
            return (
              <span
                key={key}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${meta.badgeClass}`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                {meta.shortLabel}:{' '}
                <span className="font-mono font-semibold">
                  {formatUsd(levers[key])}/mo
                </span>
              </span>
            );
          })}
        </div>
      )}

      {/* Top-3 Model Option Comparison Table */}
      {topThreeOptions.length > 0 && (
        <div className="mt-5">
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
            <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
              <caption className="sr-only">
                Top 3 eligible model options for {line.name}
              </caption>
              <thead className="bg-slate-900/90 text-xs uppercase tracking-wider text-slate-300">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Model
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Provider
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Monthly cost
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Quality tier
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Savings vs current
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Trade-off note
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-200">
                {topThreeOptions.map((option) => {
                  const isRecommended = option.model.id === recommendedModel.id;
                  const isCurrent = option.model.id === currentModel.id;
                  const tierBadge = QUALITY_TIER_BADGES[option.qualityTier];

                  return (
                    <tr
                      key={option.model.id}
                      className={
                        isRecommended ? 'bg-emerald-500/5' : 'hover:bg-slate-900/50'
                      }
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-white">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{option.model.name}</span>
                          {isRecommended && (
                            <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-200">
                              Recommended
                            </span>
                          )}
                          {isCurrent && (
                            <span className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[11px] font-medium text-slate-200">
                              Current
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                        {option.model.providerName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-white">
                        {formatUsd(option.monthlyCost)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${tierBadge.className}`}
                        >
                          {tierBadge.label}
                        </span>
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 font-mono font-medium ${
                          option.savingsVsCurrent > 0
                            ? 'text-emerald-300'
                            : option.savingsVsCurrent < 0
                              ? 'text-amber-300'
                              : 'text-slate-300'
                        }`}
                      >
                        {option.savingsVsCurrent > 0
                          ? `+${formatUsd(option.savingsVsCurrent)}/mo`
                          : option.savingsVsCurrent < 0
                            ? `${formatUsd(option.savingsVsCurrent)}/mo`
                            : 'No change'}
                      </td>
                      <td className="min-w-[220px] px-4 py-3 text-xs leading-relaxed text-slate-300">
                        {option.tradeOffNote}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            Base token costs shown before prompt caching, batch pricing, smart
            routing, and Meterline committed capacity.
          </p>
        </div>
      )}
    </article>
  );
}

export function ResultsDashboard({
  portfolio,
  isPublicView = false,
}: ResultsDashboardProps) {
  const [activeIntent, setActiveIntent] = useState<CtaIntent | null>(null);
  const workloadLines = portfolio.lines.map((item) => item.line);

  const totalSavings = portfolio.monthlySavings;
  const selfServeSavings = Math.max(
    0,
    portfolio.currentMonthlyCost - portfolio.selfServeOptimizedCost,
  );
  const savingsPct = formatSavingsPercent(
    portfolio.monthlySavings,
    portfolio.currentMonthlyCost,
  );

  const chartData: ChartDatum[] = portfolio.leverOrder.map((key) => {
    const meta = LEVER_META[key];
    const savings = Math.max(0, portfolio.levers[key]);
    const sharePercent = totalSavings > 0 ? (savings / totalSavings) * 100 : 0;
    return {
      key,
      name: meta.shortLabel,
      fullLabel: meta.label,
      savings,
      sharePercent,
      color: meta.color,
      description: meta.description,
      step: meta.step,
    };
  });

  const hasChartSavings = chartData.some((d) => d.savings > 0.01);

  return (
    <section
      aria-labelledby="results-heading"
      className="space-y-6 rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-4 sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            Deterministic Results
          </div>
          <h2
            id="results-heading"
            tabIndex={-1}
            className="mt-1 text-2xl font-bold tracking-tight text-white focus:outline-none"
          >
            Your LLM Cost Optimization Report
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Calculated across {portfolio.lines.length} workload line
            {portfolio.lines.length === 1 ? '' : 's'} using official provider
            pricing and a sequential, non-double-counting waterfall.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isPublicView && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-200">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Shared public report — email &amp; company removed
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Zero AI used in math
          </span>
        </div>
      </div>

      {/* 1. Headline Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Current monthly spend
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-white">
            {formatUsd(portfolio.currentMonthlyCost)}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Baseline on current models
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Optimized monthly spend
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-emerald-300">
            {formatUsd(portfolio.optimizedMonthlyCost)}
          </div>
          <div className="mt-1 text-xs text-slate-300">
            Self-serve: {formatUsd(portfolio.selfServeOptimizedCost)}/mo
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-emerald-200">
            Monthly savings
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-emerald-300">
            {formatUsd(portfolio.monthlySavings)}
          </div>
          <div className="mt-1 text-xs text-emerald-100/90">
            {savingsPct} lower than baseline
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-emerald-200">
            Projected annual savings
          </div>
          <div className="mt-1.5 font-mono text-3xl font-bold text-white">
            {formatUsd(portfolio.annualSavings)}
          </div>
          <div className="mt-1 text-xs text-emerald-200">
            12 × monthly savings (incl. Meterline)
          </div>
        </div>
      </div>

      {/* 2. Responsive Recharts Sequential Lever Chart */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
              <BarChart3
                className="h-5 w-5 text-emerald-300"
                aria-hidden="true"
              />
              Monthly savings by sequential lever
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              Each lever applies strictly to the remaining spend after the
              previous lever so savings are never double-counted:{' '}
              <span className="font-mono text-xs text-emerald-200">
                downgrade → caching → batch → routing → committedCapacity
              </span>
              .
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300">
            Self-serve subtotal:{' '}
            <span className="font-mono font-semibold text-white">
              {formatUsd(selfServeSavings)}/mo
            </span>
          </div>
        </div>

        {hasChartSavings ? (
          <div className="mt-5 h-72 w-full" role="img" aria-label="Bar chart showing monthly savings contributed by each sequential optimization lever: downgrade, caching, batch, routing, and Meterline 20% committed discount.">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1e293b"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#cbd5e1', fontSize: 12 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatAxisUsd}
                  tick={{ fill: '#cbd5e1', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                />
                <Tooltip
                  content={<LeverTooltip />}
                  cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                />
                <Bar dataKey="savings" radius={[6, 6, 0, 0]} maxBarSize={72}>
                  {chartData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-6 text-sm text-slate-300">
            <Info className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span>
              No additional lever savings were found for the current inputs.
            </span>
          </div>
        )}

        {/* Accessible legend / exact numeric readout */}
        <ul
          className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
          aria-label="Sequential lever legend and monthly savings"
        >
          {chartData.map((item) => (
            <li
              key={item.key}
              className="rounded-xl border border-slate-800 bg-slate-900/60 p-3"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {item.step}. {item.fullLabel}
                </span>
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-white">
                {formatUsd(item.savings)}/mo
              </div>
              <div className="text-[11px] text-slate-400">
                {item.sharePercent.toFixed(0)}% of total savings
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* 3 & 4. Per-line breakdown cards + Top-3 comparison tables */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-white">
            Workload-by-workload breakdown
          </h3>
          <p className="text-sm text-slate-300">
            Recommended change, routing rationale, and top 3 eligible model
            options for each line item.
          </p>
        </div>

        <div className="space-y-5">
          {portfolio.lines.map((res) => (
            <WorkloadLineCard key={res.line.id} result={res} />
          ))}
        </div>
      </div>

      {/* 4a. Advanced Charts: 12-Month Cumulative Projection + Savings Mix Donut */}
      <AdvancedCharts portfolio={portfolio} />

      {/* 4b. Optional Live Spot-Check (private calculator view only) */}
      {!isPublicView && <LiveSpotCheck lines={portfolio.lines} />}

      {/* 5. Public View CTA or Honest CTA Tier Block */}
      {isPublicView ? (
        <aside
          aria-labelledby="public-cta-heading"
          className="rounded-2xl border border-emerald-400/30 bg-slate-950/80 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <h3
                id="public-cta-heading"
                className="text-xl font-bold text-white"
              >
                Want to model your own LLM workloads?
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Enter your models and token volumes to get a deterministic
                breakdown across downgrades, prompt caching, batch pricing,
                smart routing, and committed capacity.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              Audit your own LLM stack — free, no login
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      ) : (
        <>
          {portfolio.ctaTier === 'meterline_high_value' && (
            <aside
              aria-labelledby="cta-heading"
              className="rounded-2xl border border-orange-400/40 bg-gradient-to-br from-orange-950/40 via-slate-900 to-slate-950 p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/40 bg-orange-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-orange-200">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    High-value committed capacity opportunity
                  </div>
                  <h3
                    id="cta-heading"
                    className="mt-2 text-xl font-bold text-white"
                  >
                    Unlock an extra{' '}
                    {formatUsd(portfolio.levers.committedCapacity)}/mo with
                    Meterline committed capacity
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-200">
                    With {formatUsd(portfolio.monthlySavings)}/mo in total
                    projected savings ({formatUsd(portfolio.annualSavings)}/yr),
                    your volume qualifies for Meterline&apos;s flat 20%
                    committed-capacity discount on top of your self-serve
                    optimizations. Lock in reserved throughput and lower unit
                    economics with a quick sizing review.
                  </p>
                </div>
                <button
                  type="button"
                  aria-expanded={activeIntent === 'meterline_call'}
                  onClick={() => setActiveIntent('meterline_call')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-orange-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-orange-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
                >
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  Book a Meterline capacity call
                </button>
              </div>
              {activeIntent === 'meterline_call' && (
                <SaveReportPanel
                  lines={workloadLines}
                  ctaIntent="meterline_call"
                  onClose={() => setActiveIntent(null)}
                />
              )}
            </aside>
          )}

          {portfolio.ctaTier === 'already_efficient' && (
            <aside
              aria-labelledby="cta-heading"
              className="rounded-2xl border border-emerald-400/30 bg-slate-950/70 p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Already efficient
                  </div>
                  <h3
                    id="cta-heading"
                    className="mt-2 text-xl font-bold text-white"
                  >
                    Your setup is already running efficiently
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Self-serve savings:{' '}
                    <strong className="font-mono text-white">
                      {formatUsd(selfServeSavings)}/mo
                    </strong>
                    . Total projected savings are under $50/month (
                    {formatUsd(portfolio.monthlySavings)}/mo), so we won&apos;t
                    invent artificial optimizations. Meterline&apos;s 20%
                    committed discount is{' '}
                    <strong className="text-slate-200">
                      optional if you scale past $1k/mo
                    </strong>
                    . Provider prices drop regularly—we can let you know when
                    cheaper eligible models land.
                  </p>
                </div>
                <button
                  type="button"
                  aria-expanded={activeIntent === 'price_drop_alert'}
                  onClick={() => setActiveIntent('price_drop_alert')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-5 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Notify me when prices drop for my stack
                </button>
              </div>
              {activeIntent === 'price_drop_alert' && (
                <SaveReportPanel
                  lines={workloadLines}
                  ctaIntent="price_drop_alert"
                  onClose={() => setActiveIntent(null)}
                />
              )}
            </aside>
          )}

          {portfolio.ctaTier === 'standard' && (
            <aside
              aria-labelledby="cta-heading"
              className="rounded-2xl border border-slate-700 bg-slate-950/70 p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-sky-200">
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Actionable self-serve savings
                  </div>
                  <h3
                    id="cta-heading"
                    className="mt-2 text-xl font-bold text-white"
                  >
                    Save or share this {formatUsd(portfolio.monthlySavings)}/mo
                    savings breakdown
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    You can capture {formatUsd(selfServeSavings)}/mo immediately
                    with self-serve changes. As your usage grows, Meterline
                    committed capacity can also add an extra 20% off
                    post-routing spend (currently{' '}
                    {formatUsd(portfolio.levers.committedCapacity)}/mo).
                  </p>
                </div>
                <button
                  type="button"
                  aria-expanded={activeIntent === 'save_report'}
                  onClick={() => setActiveIntent('save_report')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  Save / share report
                </button>
              </div>
              {activeIntent === 'save_report' && (
                <SaveReportPanel
                  lines={workloadLines}
                  ctaIntent="save_report"
                  onClose={() => setActiveIntent(null)}
                />
              )}
            </aside>
          )}
        </>
      )}

      {/* Transparent Methodology Strip — visible on both private & shared /r/[id] views */}
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
          <Info className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          Engine assumptions:
        </span>
        <span>95% cache hit ratio (min 512 repeated prefix tokens)</span>
        <span aria-hidden="true">•</span>
        <span>40% routine-request routing split</span>
        <span aria-hidden="true">•</span>
        <span>20% flat Meterline committed discount (post-routing)</span>
        <span aria-hidden="true">•</span>
        <span>Sequential waterfall — zero double-counting</span>
      </div>
    </section>
  );
}
