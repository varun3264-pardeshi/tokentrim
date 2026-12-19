'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  getModelById,
  getModelsByProvider,
  PROVIDERS,
} from '@/lib/catalog';
import type {
  ProviderId,
  QualityRequirement,
  TaskType,
} from '@/lib/catalog';
import { calculatePortfolio } from '@/lib/cost-engine';
import type { PortfolioResult, WorkloadLine } from '@/lib/cost-engine';
import {
  INTAKE_MAX_INPUT_LENGTH,
  INTAKE_MAX_LINES,
} from '@/lib/intake/schema';
import type { InferredFieldKey, IntakeLine } from '@/lib/intake/schema';

const STORAGE_KEY = 'tokentrim:workload:v1';

const EXAMPLE_DESCRIPTION =
  'We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.';

const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: 'Chat / Assistant',
  classification_extraction: 'Classification / Extraction',
  summarisation: 'Summarisation',
  code_generation: 'Code Generation',
  rag_qa: 'RAG / Q&A',
  agentic_multistep: 'Agentic / Multi-step',
};

const QUALITY_LABELS: Record<QualityRequirement, { label: string; hint: string }> = {
  must_stay_frontier: {
    label: 'Must stay frontier',
    hint: 'Highest quality tier only',
  },
  good_enough: {
    label: 'Good enough is fine',
    hint: 'Strong or frontier models',
  },
  cheapest_that_works: {
    label: 'Cheapest that works',
    hint: 'Any eligible tier',
  },
};

interface EditableWorkloadLine extends WorkloadLine {
  inferredFields: InferredFieldKey[];
  inferenceNote?: string;
}

interface PersistedState {
  description: string;
  lines: EditableWorkloadLine[];
}

function createBlankLine(index: number): EditableWorkloadLine {
  return {
    id: `line-${Date.now()}-${index}`,
    name: index === 1 ? 'Customer support chat' : `Workload line ${index}`,
    modelId: 'gpt-6.3-astra',
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    requestsPerMonth: 40_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 350,
    repeatedPrefixShare: 0.4,
    batchDeferrableShare: 0,
    inferredFields: [],
  };
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount >= 100 ? 0 : 2,
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

function InferredBadge() {
  return (
    <span className="ml-2 inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300">
      Inferred
    </span>
  );
}

export function WorkloadCalculator() {
  const [hydrated, setHydrated] = useState(false);
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState<EditableWorkloadLine[]>([createBlankLine(1)]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    tone: 'warning' | 'success' | 'info';
    text: string;
  } | null>(null);
  const [showSummary, setShowSummary] = useState(false);

  // Restore saved state from localStorage once on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (typeof parsed.description === 'string') {
          setDescription(parsed.description);
        }
        if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
          const validLines = parsed.lines.filter(
            (line): line is EditableWorkloadLine =>
              Boolean(line && typeof line.id === 'string' && getModelById(line.modelId)),
          );
          if (validLines.length > 0) {
            setLines(
              validLines.map((line) => ({
                ...line,
                inferredFields: Array.isArray(line.inferredFields)
                  ? line.inferredFields
                  : [],
              })),
            );
          }
        }
      }
    } catch {
      // Ignore corrupted localStorage payloads and fall back to defaults
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist form state across reloads
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedState = { description, lines };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, description, lines]);

  const portfolio: PortfolioResult | null = useMemo(() => {
    if (!showSummary) return null;
    try {
      return calculatePortfolio(lines);
    } catch {
      return null;
    }
  }, [lines, showSummary]);

  function updateLine<K extends keyof EditableWorkloadLine>(
    id: string,
    field: K,
    value: EditableWorkloadLine[K],
  ) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const nextInferred = line.inferredFields.filter(
          (f) => f !== (field as InferredFieldKey),
        );
        return {
          ...line,
          [field]: value,
          inferredFields: nextInferred,
        };
      }),
    );
  }

  function handleProviderChange(id: string, providerId: ProviderId) {
    const providerModels = getModelsByProvider(providerId);
    const defaultModel = providerModels[0];
    if (!defaultModel) return;
    updateLine(id, 'modelId', defaultModel.id);
  }

  function addLine() {
    if (lines.length >= INTAKE_MAX_LINES) return;
    setLines((prev) => [...prev, createBlankLine(prev.length + 1)]);
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.id !== id)));
  }

  function resetAll() {
    setDescription('');
    setLines([createBlankLine(1)]);
    setIntakeNotice(null);
    setShowSummary(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  async function handlePlainEnglishExtract(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setIntakeNotice({
        tone: 'warning',
        text: 'Please enter at least 10 characters describing your LLM workload, or edit the manual form below.',
      });
      return;
    }

    setIsExtracting(true);
    setIntakeNotice(null);
    setShowSummary(false);

    try {
      const response = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: trimmed }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        data?: { lines: IntakeLine[]; summaryNote?: string };
        fallback?: boolean;
        message?: string;
      };

      if (!response.ok || !payload.ok || !payload.data?.lines?.length) {
        setIntakeNotice({
          tone: 'warning',
          text:
            payload.message ??
            'AI intake could not parse your description. Please fill in your workload manually below.',
        });
        return;
      }

      const extracted: EditableWorkloadLine[] = payload.data.lines.map(
        (line, idx) => ({
          id: `ai-${Date.now()}-${idx}`,
          name: line.name,
          modelId: line.modelId,
          taskType: line.taskType,
          qualityRequirement: line.qualityRequirement,
          requestsPerMonth: line.requestsPerMonth,
          avgInputTokens: line.avgInputTokens,
          avgOutputTokens: line.avgOutputTokens,
          repeatedPrefixShare: line.repeatedPrefixShare,
          batchDeferrableShare: line.batchDeferrableShare,
          inferredFields: line.inferredFields,
          inferenceNote: line.inferenceNote,
        }),
      );

      setLines(extracted);
      setIntakeNotice({
        tone: 'success',
        text: payload.data.summaryNote
          ? `Extracted ${extracted.length} workload line${extracted.length > 1 ? 's' : ''}. ${payload.data.summaryNote} Review all highlighted Inferred fields before calculating.`
          : `Extracted ${extracted.length} workload line${extracted.length > 1 ? 's' : ''}. Review and edit any highlighted Inferred fields before calculating.`,
      });
    } catch {
      setIntakeNotice({
        tone: 'warning',
        text: 'Network error while calling AI intake. The manual form below still works without AI.',
      });
    } finally {
      setIsExtracting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Step 1: Plain-English Intake */}
      <section
        aria-labelledby="intake-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Optional AI Shortcut
            </div>
            <h2
              id="intake-heading"
              className="mt-1 text-xl font-semibold text-white"
            >
              Describe your LLM workload in plain English
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              AI only pre-fills the form fields below. All cost math is 100%
              deterministic TypeScript code.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDescription(EXAMPLE_DESCRIPTION)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            Try example
          </button>
        </div>

        <form onSubmit={handlePlainEnglishExtract} className="mt-4 space-y-3">
          <div>
            <label htmlFor="plain-english-input" className="sr-only">
              Plain-English workload description
            </label>
            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={INTAKE_MAX_INPUT_LENGTH}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={EXAMPLE_DESCRIPTION}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>Max {INTAKE_MAX_INPUT_LENGTH} characters • Protected by rate limits &amp; $5/day spend cap</span>
              <span>
                {description.length} / {INTAKE_MAX_INPUT_LENGTH}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isExtracting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Extracting lines…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Parse workload into form
                </>
              )}
            </button>
            <span className="text-xs text-slate-400">
              Or skip AI and edit the lines manually below.
            </span>
          </div>
        </form>

        {intakeNotice && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              intakeNotice.tone === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            {intakeNotice.tone === 'success' ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                aria-hidden="true"
              />
            )}
            <span>{intakeNotice.text}</span>
          </div>
        )}
      </section>

      {/* Step 2: Structured Multi-line Workload Form */}
      <section aria-labelledby="workload-lines-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="workload-lines-heading"
              className="text-xl font-semibold text-white"
            >
              Workload lines ({lines.length}/{INTAKE_MAX_LINES})
            </h2>
            <p className="text-sm text-slate-400">
              Auto-saved in your browser across page reloads. No login required.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
            <button
              type="button"
              onClick={addLine}
              disabled={lines.length >= INTAKE_MAX_LINES}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add workload line
            </button>
          </div>
        </div>

        {lines.map((line, index) => {
          const currentModel = getModelById(line.modelId);
          const providerId: ProviderId = currentModel?.providerId ?? 'openai';
          const providerModels = getModelsByProvider(providerId);
          const isInferred = (field: InferredFieldKey) =>
            line.inferredFields.includes(field);

          return (
            <div
              key={line.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex-1 min-w-[220px]">
                  <label
                    htmlFor={`name-${line.id}`}
                    className="block text-xs font-medium text-slate-400"
                  >
                    Line {index + 1} name
                    {isInferred('name') && <InferredBadge />}
                  </label>
                  <input
                    id={`name-${line.id}`}
                    type="text"
                    value={line.name}
                    onChange={(e) => updateLine(line.id, 'name', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    aria-label={`Remove ${line.name}`}
                    className="mt-4 inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-2 text-xs text-slate-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>

              {line.inferenceNote && (
                <p className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  AI note: {line.inferenceNote}
                </p>
              )}

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Provider */}
                <div>
                  <label
                    htmlFor={`provider-${line.id}`}
                    className="block text-xs font-medium text-slate-300"
                  >
                    Current provider
                  </label>
                  <select
                    id={`provider-${line.id}`}
                    value={providerId}
                    onChange={(e) =>
                      handleProviderChange(line.id, e.target.value as ProviderId)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Model */}
                <div>
                  <label
                    htmlFor={`model-${line.id}`}
                    className="block text-xs font-medium text-slate-300"
                  >
                    Current model
                    {isInferred('modelId') && <InferredBadge />}
                  </label>
                  <select
                    id={`model-${line.id}`}
                    value={line.modelId}
                    onChange={(e) => updateLine(line.id, 'modelId', e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    {providerModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (${m.pricing.inputPer1M}/${m.pricing.outputPer1M} per 1M)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Requests per month */}
                <div>
                  <label
                    htmlFor={`requests-${line.id}`}
                    className="block text-xs font-medium text-slate-300"
                  >
                    Requests / month
                    {isInferred('requestsPerMonth') && <InferredBadge />}
                  </label>
                  <input
                    id={`requests-${line.id}`}
                    type="number"
                    min={1}
                    step={1000}
                    value={line.requestsPerMonth}
                    onChange={(e) =>
                      updateLine(
                        line.id,
                        'requestsPerMonth',
                        Math.max(1, Number(e.target.value) || 0),
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                {/* Avg Input Tokens */}
                <div>
                  <label
                    htmlFor={`input-tokens-${line.id}`}
                    className="block text-xs font-medium text-slate-300"
                  >
                    Avg input tokens / req
                    {isInferred('avgInputTokens') && <InferredBadge />}
                  </label>
                  <input
                    id={`input-tokens-${line.id}`}
                    type="number"
                    min={1}
                    step={50}
                    value={line.avgInputTokens}
                    onChange={(e) =>
                      updateLine(
                        line.id,
                        'avgInputTokens',
                        Math.max(1, Number(e.target.value) || 0),
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                {/* Avg Output Tokens */}
                <div>
                  <label
                    htmlFor={`output-tokens-${line.id}`}
                    className="block text-xs font-medium text-slate-300"
                  >
                    Avg output tokens / req
                    {isInferred('avgOutputTokens') && <InferredBadge />}
                  </label>
                  <input
                    id={`output-tokens-${line.id}`}
                    type="number"
                    min={1}
                    step={50}
                    value={line.avgOutputTokens}
                    onChange={(e) =>
                      updateLine(
                        line.id,
                        'avgOutputTokens',
                        Math.max(1, Number(e.target.value) || 0),
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                {/* Task type */}
                <div>
                  <label
                    htmlFor={`task-${line.id}`}
                    className="block text-xs font-medium text-slate-300"
                  >
                    Task type
                    {isInferred('taskType') && <InferredBadge />}
                  </label>
                  <select
                    id={`task-${line.id}`}
                    value={line.taskType}
                    onChange={(e) =>
                      updateLine(line.id, 'taskType', e.target.value as TaskType)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((task) => (
                      <option key={task} value={task}>
                        {TASK_TYPE_LABELS[task]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {/* Quality Requirement */}
                <div>
                  <label
                    htmlFor={`quality-${line.id}`}
                    className="block text-xs font-medium text-slate-300"
                  >
                    Quality requirement
                    {isInferred('qualityRequirement') && <InferredBadge />}
                  </label>
                  <select
                    id={`quality-${line.id}`}
                    value={line.qualityRequirement}
                    onChange={(e) =>
                      updateLine(
                        line.id,
                        'qualityRequirement',
                        e.target.value as QualityRequirement,
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    {(Object.keys(QUALITY_LABELS) as QualityRequirement[]).map(
                      (req) => (
                        <option key={req} value={req}>
                          {QUALITY_LABELS[req].label}
                        </option>
                      ),
                    )}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {QUALITY_LABELS[line.qualityRequirement].hint}
                  </p>
                </div>

                {/* Repeated prefix share */}
                <div>
                  <label
                    htmlFor={`prefix-${line.id}`}
                    className="flex items-center justify-between text-xs font-medium text-slate-300"
                  >
                    <span>
                      Repeated prefix
                      {isInferred('repeatedPrefixShare') && <InferredBadge />}
                    </span>
                    <span className="font-mono text-emerald-300">
                      {Math.round(line.repeatedPrefixShare * 100)}%
                    </span>
                  </label>
                  <input
                    id={`prefix-${line.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(line.repeatedPrefixShare * 100)}
                    onChange={(e) =>
                      updateLine(
                        line.id,
                        'repeatedPrefixShare',
                        Number(e.target.value) / 100,
                      )
                    }
                    className="mt-2.5 w-full accent-emerald-400"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    System prompt / shared context for caching math
                  </p>
                </div>

                {/* Batch deferrable share */}
                <div>
                  <label
                    htmlFor={`batch-${line.id}`}
                    className="flex items-center justify-between text-xs font-medium text-slate-300"
                  >
                    <span>
                      Can wait up to 24h
                      {isInferred('batchDeferrableShare') && <InferredBadge />}
                    </span>
                    <span className="font-mono text-emerald-300">
                      {Math.round(line.batchDeferrableShare * 100)}%
                    </span>
                  </label>
                  <input
                    id={`batch-${line.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(line.batchDeferrableShare * 100)}
                    onChange={(e) =>
                      updateLine(
                        line.id,
                        'batchDeferrableShare',
                        Number(e.target.value) / 100,
                      )
                    }
                    className="mt-2.5 w-full accent-emerald-400"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Eligible for async batch pricing discounts
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <p className="text-xs text-slate-400">
            Nothing is calculated automatically until you review the fields above
            and click calculate.
          </p>
          <button
            type="button"
            onClick={() => setShowSummary(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            Calculate savings breakdown
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Deterministic Preview Summary (full visual results page lands on Day 3) */}
      {portfolio && (
        <section
          aria-labelledby="preview-summary-heading"
          className="rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="preview-summary-heading"
              className="text-lg font-semibold text-white"
            >
              Deterministic Cost Breakdown Preview
            </h2>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              Zero AI used in math
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs uppercase tracking-wide text-slate-400">
                Current monthly spend
              </div>
              <div className="mt-1 text-2xl font-semibold text-white">
                {formatUsd(portfolio.currentMonthlyCost)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs uppercase tracking-wide text-slate-400">
                Optimized monthly spend
              </div>
              <div className="mt-1 text-2xl font-semibold text-emerald-400">
                {formatUsd(portfolio.optimizedMonthlyCost)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="text-xs uppercase tracking-wide text-slate-400">
                Projected annual savings
              </div>
              <div className="mt-1 text-2xl font-semibold text-emerald-300">
                {formatUsd(portfolio.annualSavings)}
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            {portfolio.lines.map((res) => (
              <div
                key={res.line.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-4 py-3 text-sm"
              >
                <div>
                  <div className="font-medium text-white">{res.line.name}</div>
                  <div className="text-xs text-slate-400">
                    {res.currentModel.name} →{' '}
                    <span className="text-emerald-300">
                      {res.recommendedModel.name}
                    </span>{' '}
                    • {res.recommendationReason}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-semibold text-emerald-300">
                    Save {formatUsd(res.monthlySavings)}/mo
                  </div>
                  <div className="text-xs text-slate-500">
                    {formatUsd(res.currentMonthlyCost)} →{' '}
                    {formatUsd(res.optimizedMonthlyCost)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
