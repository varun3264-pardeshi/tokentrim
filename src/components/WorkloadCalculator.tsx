'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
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
  IntakeLineSchema,
} from '@/lib/intake/schema';
import type { InferredFieldKey, IntakeLine } from '@/lib/intake/schema';
import { ResultsDashboard } from '@/components/ResultsDashboard';
import { CSV_MAX_BYTES, parseUsageCsv, SAMPLE_USAGE_CSV } from '@/lib/import';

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
  const [csvNotice, setCsvNotice] = useState<{
    tone: 'success' | 'warning';
    text: string;
  } | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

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
          const validLines: EditableWorkloadLine[] = parsed.lines.flatMap(
            (line) => {
              if (!line || typeof line.id !== 'string') return [];
              const checked = IntakeLineSchema.safeParse(line);
              if (!checked.success) return [];
              return [{ ...checked.data, id: line.id }];
            },
          );
          if (validLines.length > 0) {
            setLines(validLines);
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
    setCsvNotice(null);
    setShowSummary(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  function applyCsvImport(rawCsv: string) {
    setShowSummary(false);
    const result = parseUsageCsv(rawCsv);
    if (!result.ok) {
      setCsvNotice({ tone: 'warning', text: result.error });
      return;
    }

    const imported: EditableWorkloadLine[] = result.lines.map((line) => ({
      ...line,
      inferredFields: ['taskType', 'qualityRequirement'],
    }));

    const isSingleBlankDefault =
      lines.length === 1 &&
      lines[0].name === 'Customer support chat' &&
      lines[0].modelId === 'gpt-6.3-astra' &&
      lines[0].requestsPerMonth === 40_000 &&
      lines[0].avgInputTokens === 1_200 &&
      lines[0].avgOutputTokens === 350;

    if (isSingleBlankDefault) {
      setLines(imported);
      setCsvNotice({
        tone: 'success',
        text: `${result.mappedNote} Review task type and quality requirement on each line before calculating.`,
      });
      return;
    }

    const availableSlots = Math.max(0, INTAKE_MAX_LINES - lines.length);
    if (availableSlots === 0) {
      setCsvNotice({
        tone: 'warning',
        text: `You already have the maximum of ${INTAKE_MAX_LINES} workload lines. Remove a line or click Reset before importing more.`,
      });
      return;
    }

    const appended = imported.slice(0, availableSlots);
    const droppedCount = imported.length - appended.length;
    setLines((prev) => [...prev, ...appended]);
    setCsvNotice({
      tone: 'success',
      text: `Appended ${appended.length} line${appended.length === 1 ? '' : 's'} to your existing ${lines.length} line${lines.length === 1 ? '' : 's'}${droppedCount > 0 ? ` (${droppedCount} omitted to stay within the ${INTAKE_MAX_LINES}-line cap)` : ''}. ${result.mappedNote} Review task type and quality requirement before calculating.`,
    });
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Clear value so re-uploading the same file triggers onChange again
    e.target.value = '';
    if (!file) return;

    if (file.size > CSV_MAX_BYTES) {
      setCsvNotice({
        tone: 'warning',
        text: `CSV file exceeds the ${Math.round(CSV_MAX_BYTES / 1024)} KB limit.`,
      });
      return;
    }

    try {
      const text = await file.text();
      applyCsvImport(text);
    } catch {
      setCsvNotice({
        tone: 'warning',
        text: 'Could not read the selected CSV file. Please try again.',
      });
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
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-sm sm:p-6"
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
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base text-slate-100 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 sm:text-sm"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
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
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="sr-only"
              aria-label="Import usage CSV file"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import Usage CSV
            </button>
            <button
              type="button"
              onClick={() => applyCsvImport(SAMPLE_USAGE_CSV)}
              className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              Load sample CSV
            </button>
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

        {csvNotice && (
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
              csvNotice.tone === 'success'
                ? 'border-sky-500/30 bg-sky-500/10 text-sky-100'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}
          >
            {csvNotice.tone === 'success' ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-sky-300"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                aria-hidden="true"
              />
            )}
            <span>{csvNotice.text}</span>
          </div>
        )}

        {lines.map((line, index) => {
          const currentModel = getModelById(line.modelId);
          const providerId: ProviderId = currentModel?.providerId ?? 'openai';
          const providerModels = getModelsByProvider(providerId);
          const isInferred = (field: InferredFieldKey) =>
            line.inferredFields.includes(field);

          return (
            <div
              key={line.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"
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
                  <p className="mt-1 text-[11px] text-slate-400">
                    ~750 words ≈ 1,000 tokens
                  </p>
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
                  <p className="mt-1 text-[11px] text-slate-400">
                    ~750 words ≈ 1,000 tokens
                  </p>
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
                  <p className="mt-1 text-[11px] text-slate-400">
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
                    aria-valuetext={`${Math.round(line.repeatedPrefixShare * 100)} percent repeated prefix`}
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
                  <p className="mt-1 text-[11px] text-slate-400">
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
                    aria-valuetext={`${Math.round(line.batchDeferrableShare * 100)} percent batch deferrable`}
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
                  <p className="mt-1 text-[11px] text-slate-400">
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
            onClick={() => {
              setShowSummary(true);
              requestAnimationFrame(() => {
                resultsRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
                const heading = document.getElementById('results-heading');
                heading?.focus({ preventScroll: true });
              });
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            Calculate savings breakdown
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Full Deterministic Results Dashboard */}
      {portfolio && (
        <div ref={resultsRef}>
          <ResultsDashboard portfolio={portfolio} />
        </div>
      )}
    </div>
  );
}
