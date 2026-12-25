'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FlaskConical,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { WorkloadLineResult } from '@/lib/cost-engine';
import type { SpotCheckSideResult } from '@/lib/spot-check';

const MAX_PROMPT_LENGTH = 600;
const MIN_PROMPT_LENGTH = 10;

interface LiveSpotCheckProps {
  lines: WorkloadLineResult[];
}

interface SpotCheckApiResponse {
  ok?: boolean;
  fallback?: boolean;
  reason?: string;
  message?: string;
  error?: string;
  note?: string;
  isProxyComparison?: boolean;
  sameBackendModel?: boolean;
  current?: SpotCheckSideResult;
  recommended?: SpotCheckSideResult;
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

export function LiveSpotCheck({ lines }: LiveSpotCheckProps) {
  const defaultLineId = useMemo(() => {
    const changed = lines.find(
      (item) => item.recommendedModel.id !== item.currentModel.id,
    );
    return changed?.line.id ?? lines[0]?.line.id ?? '';
  }, [lines]);

  const [selectedLineId, setSelectedLineId] = useState<string>(defaultLineId);
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [comparison, setComparison] = useState<{
    current: SpotCheckSideResult;
    recommended: SpotCheckSideResult;
    isProxyComparison?: boolean;
    sameBackendModel?: boolean;
    note?: string;
  } | null>(null);

  const selected =
    lines.find((item) => item.line.id === selectedLineId) ?? lines[0];

  const currentModelId = selected?.currentModel.id ?? '';
  const recommendedModelId = selected?.recommendedModel.id ?? '';

  useEffect(() => {
    setComparison(null);
  }, [currentModelId, recommendedModelId]);

  if (!selected) return null;

  const currentCostPer1k =
    selected.line.requestsPerMonth > 0
      ? (selected.currentMonthlyCost / selected.line.requestsPerMonth) * 1000
      : 0;
  const recommendedCostPer1k =
    selected.line.requestsPerMonth > 0
      ? ((selected.currentMonthlyCost - selected.levers.downgrade) /
          selected.line.requestsPerMonth) *
        1000
      : 0;
  const diffPer1k = currentCostPer1k - recommendedCostPer1k;

  async function handleCompare(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < MIN_PROMPT_LENGTH) {
      setNotice(
        `Please enter at least ${MIN_PROMPT_LENGTH} characters for a meaningful side-by-side test.`,
      );
      return;
    }

    setIsLoading(true);
    setNotice(null);
    setComparison(null);

    try {
      const response = await fetch('/api/spot-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          currentModelId: selected.currentModel.id,
          recommendedModelId: selected.recommendedModel.id,
        }),
      });

      const payload = (await response.json()) as SpotCheckApiResponse;

      if (response.status === 503) {
        setNotice(
          payload.message ??
            'Live spot-check is currently unavailable because no API keys are configured in this environment. Your deterministic cost breakdown above is unaffected.',
        );
        return;
      }

      if (response.status === 429) {
        setNotice(
          payload.message ??
            payload.error ??
            'Spot-check rate limit reached (3 tests per 15 minutes). Please wait a bit before running another comparison.',
        );
        return;
      }

      if (!response.ok || !payload.ok || !payload.current || !payload.recommended) {
        setNotice(
          payload.message ??
            payload.error ??
            'Could not run the live spot-check right now. Please try again later.',
        );
        return;
      }

      setComparison({
        current: payload.current,
        recommended: payload.recommended,
        isProxyComparison: payload.isProxyComparison,
        sameBackendModel: payload.sameBackendModel,
        note: payload.note,
      });
    } catch {
      setNotice(
        'Network error or timeout while running the live spot-check. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section
      aria-labelledby="spot-check-heading"
      className="rounded-2xl border border-slate-800 bg-slate-950/75 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Optional Bonus • Live Spot-Check
          </div>
          <h3
            id="spot-check-heading"
            className="mt-1 text-lg font-semibold text-white"
          >
            Test one real prompt side-by-side before switching
          </h3>
          <p className="mt-1 text-sm text-slate-300">
            Sanity-check quality and latency between your current model and the
            recommended option. Limited to 3 tests per 15 minutes.
          </p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300">
          Est. downgrade diff:{' '}
          <span className="font-mono font-semibold text-emerald-300">
            {diffPer1k > 0
              ? `Save ${formatUsd(diffPer1k)} / 1k calls`
              : 'Same model tier'}
          </span>
        </div>
      </div>

      <form onSubmit={handleCompare} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="spot-check-line"
              className="block text-xs font-medium text-slate-300"
            >
              Workload line to compare
            </label>
            <select
              id="spot-check-line"
              value={selected.line.id}
              onChange={(e) => {
                setSelectedLineId(e.target.value);
                setComparison(null);
                setNotice(null);
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
            >
              {lines.map((item) => (
                <option key={item.line.id} value={item.line.id}>
                  {item.line.name}: {item.currentModel.name} →{' '}
                  {item.recommendedModel.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <div className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-200">
              <span className="truncate font-medium text-white">
                {selected.currentModel.name}
              </span>
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <span className="truncate font-medium text-emerald-300">
                {selected.recommendedModel.name}
              </span>
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="spot-check-prompt"
            className="block text-xs font-medium text-slate-300"
          >
            Real prompt sample
          </label>
          <textarea
            id="spot-check-prompt"
            rows={3}
            maxLength={MAX_PROMPT_LENGTH}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Classify this support ticket as billing, bug, or feature request and summarize in one sentence: 'My invoice shows two charges for May after upgrading seats.'"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
          />
          <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
            <span>Do not paste secrets or customer PII.</span>
            <span>
              {prompt.length} / {MAX_PROMPT_LENGTH}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/15 px-4 py-2.5 text-sm font-semibold text-sky-100 transition hover:bg-sky-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Running comparison…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Compare side-by-side
            </>
          )}
        </button>
      </form>

      {notice && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
            aria-hidden="true"
          />
          <span>{notice}</span>
        </div>
      )}

      {comparison && (
        <div className="mt-5 space-y-3">
          {(comparison.sameBackendModel || comparison.isProxyComparison) && (
            <div
              role="status"
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                comparison.sameBackendModel
                  ? 'border-rose-400/40 bg-rose-500/10 text-rose-100'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-100'
              }`}
            >
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  comparison.sameBackendModel
                    ? 'text-rose-300'
                    : 'text-amber-300'
                }`}
                aria-hidden="true"
              />
              <span>
                {comparison.sameBackendModel
                  ? `Same-model fallback: both sides ran on ${comparison.current.executedModel} because only one live model was available on this demo key. Do not treat this output as a cross-model quality diff—only the projected cost per 1k calls reflects ${selected.currentModel.name} vs. ${selected.recommendedModel.name}.`
                  : `Tier-proxy preview: this free deployment ran ${comparison.current.executedModel} vs. ${comparison.recommended.executedModel} as distinct live tier proxies rather than calling ${selected.currentModel.name} and ${selected.recommendedModel.name} natively.`}
              </span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                key: 'current',
                label: 'Current model',
                modelName: selected.currentModel.name,
                fallbackCostPer1k: currentCostPer1k,
                accent: 'border-slate-700',
                side: comparison.current,
              },
              {
                key: 'recommended',
                label: 'Recommended model',
                modelName: selected.recommendedModel.name,
                fallbackCostPer1k: recommendedCostPer1k,
                accent: 'border-emerald-500/40',
                side: comparison.recommended,
              },
            ].map(({ key, label, modelName, fallbackCostPer1k, accent, side }) => (
              <div
                key={key}
                className={`flex flex-col rounded-xl border ${accent} bg-slate-900/80 p-4`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {side.isProxy ? `${label} (tier proxy)` : label}
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {side.isProxy
                        ? `${side.executedModel} (proxy for ${modelName})`
                        : modelName}
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-300">
                    <div className="font-mono text-emerald-300">
                      {side.error
                        ? '—'
                        : `${formatUsd(
                            side.estimatedCostPer1kUsd > 0
                              ? side.estimatedCostPer1kUsd
                              : fallbackCostPer1k,
                          )} / 1k calls`}
                    </div>
                    <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {side.latencyMs} ms
                    </div>
                  </div>
                </div>

                {side.executedModel && (
                  <div className="mt-2 inline-flex w-fit items-center rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                    Executed via: {side.executedModel} ({side.provider})
                  </div>
                )}

                <div className="mt-3 flex-1 whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-xs leading-relaxed text-slate-200">
                  {side.text
                    ? side.text
                    : side.error ?? 'No response returned for this model.'}
                </div>
              </div>
            ))}
          </div>
          {comparison.note && (
            <p className="text-xs leading-relaxed text-slate-400">
              {comparison.note}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
