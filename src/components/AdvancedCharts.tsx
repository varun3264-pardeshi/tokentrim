'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import type { LeverKey, PortfolioResult } from '@/lib/cost-engine';

interface AdvancedChartsProps {
  portfolio: PortfolioResult;
}

const LEVER_COLORS: Record<LeverKey, { label: string; color: string }> = {
  downgrade: { label: 'Model downgrade', color: '#8b5cf6' },
  caching: { label: 'Prompt caching', color: '#38bdf8' },
  batch: { label: 'Batch pricing', color: '#34d399' },
  routing: { label: 'Smart routing', color: '#fbbf24' },
  committedCapacity: { label: 'Meterline 20%', color: '#f472b6' },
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

interface ProjectionPoint {
  month: string;
  current: number;
  selfServe: number;
  meterline: number;
}

interface ProjectionTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ProjectionPoint }>;
}

function ProjectionTooltip({ active, payload }: ProjectionTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const saved = Math.max(0, point.current - point.meterline);

  return (
    <div className="rounded-xl border border-violet-500/40 bg-[#070a1e] p-3 text-xs shadow-2xl">
      <div className="font-semibold text-white">Cumulative by {point.month}</div>
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-4 text-slate-300">
          <span>Current trajectory</span>
          <span className="font-mono font-semibold text-rose-300">
            {formatUsd(point.current)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 text-slate-300">
          <span>Self-serve optimized</span>
          <span className="font-mono font-semibold text-cyan-300">
            {formatUsd(point.selfServe)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 text-slate-300">
          <span>With Meterline 20%</span>
          <span className="font-mono font-semibold text-violet-300">
            {formatUsd(point.meterline)}
          </span>
        </div>
      </div>
      <div className="mt-2 border-t border-violet-500/20 pt-1.5 font-mono font-semibold text-emerald-300">
        Total saved: {formatUsd(saved)}
      </div>
    </div>
  );
}

interface DonutSlice {
  key: LeverKey;
  name: string;
  value: number;
  sharePct: number;
  color: string;
}

interface DonutTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DonutSlice }>;
}

function DonutTooltip({ active, payload }: DonutTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const slice = payload[0].payload;
  return (
    <div className="rounded-xl border border-violet-500/40 bg-[#070a1e] p-3 text-xs shadow-2xl">
      <div className="flex items-center gap-2 font-semibold text-white">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: slice.color }}
          aria-hidden="true"
        />
        {slice.name}
      </div>
      <div className="mt-1 font-mono text-sm font-bold text-cyan-300">
        {formatUsd(slice.value)} / mo ({slice.sharePct.toFixed(1)}%)
      </div>
    </div>
  );
}

export function AdvancedCharts({ portfolio }: AdvancedChartsProps) {
  const projectionData: ProjectionPoint[] = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    return {
      month: `M${m}`,
      current: Math.round(portfolio.currentMonthlyCost * m * 100) / 100,
      selfServe: Math.round(portfolio.selfServeOptimizedCost * m * 100) / 100,
      meterline: Math.round(portfolio.optimizedMonthlyCost * m * 100) / 100,
    };
  });

  const totalSavings = portfolio.monthlySavings;
  const donutData: DonutSlice[] = portfolio.leverOrder
    .map((key) => {
      const value = Math.max(0, portfolio.levers[key]);
      return {
        key,
        name: LEVER_COLORS[key].label,
        value,
        sharePct: totalSavings > 0 ? (value / totalSavings) * 100 : 0,
        color: LEVER_COLORS[key].color,
      };
    })
    .filter((d) => d.value > 0.01);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Chart 1: 12-Month Cumulative Spend Trajectory */}
      <div className="rounded-2xl border border-violet-500/25 bg-slate-950/70 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              12-Month Trajectory
            </div>
            <h3 className="mt-1 text-base font-semibold text-white">
              Cumulative Annual Spend Forecast
            </h3>
          </div>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-200">
            -{formatUsd(portfolio.annualSavings)}/yr
          </span>
        </div>

        <div
          className="mt-4 h-60 w-full"
          role="img"
          aria-label="Area chart comparing 12-month cumulative spend across current trajectory, self-serve optimization, and Meterline committed capacity"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={projectionData}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="tt-grad-current" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#fb7185" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#fb7185" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="tt-grad-self" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="tt-grad-meterline" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={{ stroke: '#334155' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatAxisUsd}
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip content={<ProjectionTooltip />} />
              <Area
                type="monotone"
                dataKey="current"
                stroke="#fb7185"
                strokeWidth={2}
                strokeDasharray="4 4"
                fill="url(#tt-grad-current)"
              />
              <Area
                type="monotone"
                dataKey="selfServe"
                stroke="#38bdf8"
                strokeWidth={2}
                fill="url(#tt-grad-self)"
              />
              <Area
                type="monotone"
                dataKey="meterline"
                stroke="#a78bfa"
                strokeWidth={2.5}
                fill="url(#tt-grad-meterline)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-400" aria-hidden="true" />
            Current ({formatUsd(portfolio.currentMonthlyCost * 12)}/yr)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
            Self-serve ({formatUsd(portfolio.selfServeOptimizedCost * 12)}/yr)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-violet-400" aria-hidden="true" />
            Meterline ({formatUsd(portfolio.optimizedMonthlyCost * 12)}/yr)
          </span>
        </div>
      </div>

      {/* Chart 2: Savings Mix Donut Chart */}
      <div className="rounded-2xl border border-violet-500/25 bg-slate-950/70 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-violet-300">
              <PieChartIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Savings Mix
            </div>
            <h3 className="mt-1 text-base font-semibold text-white">
              Share by Optimization Lever
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-400">
            {donutData.length} active lever{donutData.length === 1 ? '' : 's'}
          </span>
        </div>

        {donutData.length > 0 ? (
          <div className="mt-4 grid items-center gap-4 sm:grid-cols-[200px_1fr]">
            <div
              className="relative mx-auto h-52 w-52"
              role="img"
              aria-label="Donut chart showing percentage share of monthly savings by optimization lever"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={84}
                    paddingAngle={3}
                    stroke="rgba(7, 10, 30, 0.9)"
                    strokeWidth={2}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Monthly
                </span>
                <span className="font-mono text-base font-bold text-white">
                  {formatUsd(totalSavings)}
                </span>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs">
              {donutData.map((slice) => (
                <li
                  key={slice.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2"
                >
                  <span className="inline-flex items-center gap-2 text-slate-200">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    {slice.name}
                  </span>
                  <span className="font-mono font-semibold text-white">
                    {slice.sharePct.toFixed(0)}%{' '}
                    <span className="text-slate-400">
                      ({formatUsd(slice.value)})
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-300">
            No additional savings levers triggered for this workload.
          </div>
        )}
      </div>
    </div>
  );
}
