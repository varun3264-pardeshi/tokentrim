import { getModelById } from '@/lib/catalog';
import type { WorkloadLine } from '@/lib/cost-engine';
import { INTAKE_MAX_LINES } from '@/lib/intake/schema';

export const CSV_MAX_BYTES = 512 * 1024; // 512 KB
export const CSV_MAX_ROWS = 10_000;

export const SAMPLE_USAGE_CSV = [
  'date,model,num_model_requests,n_context_tokens_total,n_generated_tokens_total,n_cached_context_tokens_total,note',
  '2026-12-01,gpt-4o,18000,25200000,6300000,10800000,"Customer support chat, tier 1"',
  '2026-12-02,gpt-4o,22000,30800000,7700000,13200000,"Customer support chat, tier 2"',
  '2026-12-02,claude-3-5-sonnet-20241022,12000,21600000,5400000,8640000,"Code review assistant"',
  '2026-12-03,claude-3-5-haiku-20241022,150000,45000000,9000000,0,"Nightly ticket tagging"',
].join('\n');

export type CsvImportResult =
  | {
      ok: true;
      lines: WorkloadLine[];
      skippedRows: number;
      mappedNote: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Legacy model aliases ordered from most specific to least specific prefix.
 * Every target ID must exist in `MODEL_CATALOG`.
 */
const LEGACY_MODEL_ALIASES: ReadonlyArray<{
  pattern: RegExp;
  targetId: string;
  label: string;
}> = [
  // OpenAI
  { pattern: /^gpt-4o-mini/i, targetId: 'gpt-6-luna', label: 'gpt-4o-mini' },
  { pattern: /^gpt-4\.1-mini/i, targetId: 'gpt-6-luna', label: 'gpt-4.1-mini' },
  { pattern: /^gpt-4\.1-nano/i, targetId: 'gpt-6-luna', label: 'gpt-4.1-nano' },
  { pattern: /^gpt-5-mini/i, targetId: 'gpt-6-luna', label: 'gpt-5-mini' },
  { pattern: /^o4-mini/i, targetId: 'gpt-6-luna', label: 'o4-mini' },
  { pattern: /^o3-mini/i, targetId: 'gpt-6-luna', label: 'o3-mini' },
  { pattern: /^gpt-4-turbo/i, targetId: 'gpt-6.2-sol', label: 'gpt-4-turbo' },
  { pattern: /^gpt-4\.1/i, targetId: 'gpt-6.2-sol', label: 'gpt-4.1' },
  { pattern: /^gpt-4o/i, targetId: 'gpt-6.2-sol', label: 'gpt-4o' },
  { pattern: /^gpt-4/i, targetId: 'gpt-6.3-astra', label: 'gpt-4' },
  { pattern: /^gpt-5/i, targetId: 'gpt-6.3-astra', label: 'gpt-5' },
  { pattern: /^o[13]\b/i, targetId: 'gpt-6.3-astra', label: 'o1/o3' },
  // Anthropic
  { pattern: /^claude-3-5-haiku/i, targetId: 'claude-haiku-5-5', label: 'claude-3-5-haiku' },
  { pattern: /^claude-3-haiku/i, targetId: 'claude-haiku-5-5', label: 'claude-3-haiku' },
  { pattern: /^claude-haiku/i, targetId: 'claude-haiku-5-5', label: 'claude-haiku' },
  { pattern: /^claude-3-5-sonnet/i, targetId: 'claude-sonnet-5-5', label: 'claude-3-5-sonnet' },
  { pattern: /^claude-3-7-sonnet/i, targetId: 'claude-sonnet-5-5', label: 'claude-3-7-sonnet' },
  { pattern: /^claude-sonnet/i, targetId: 'claude-sonnet-5-5', label: 'claude-sonnet' },
  { pattern: /^claude-3-opus/i, targetId: 'claude-opus-5-5', label: 'claude-3-opus' },
  { pattern: /^claude-opus/i, targetId: 'claude-opus-5-5', label: 'claude-opus' },
  // Google Gemini
  { pattern: /^gemini-2\.5-flash-lite/i, targetId: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite' },
  { pattern: /^gemini-2\.0-flash-lite/i, targetId: 'gemini-2.5-flash-lite', label: 'gemini-2.0-flash-lite' },
  { pattern: /^gemini-.*flash/i, targetId: 'gemini-4-hydrogen', label: 'gemini-flash' },
  { pattern: /^gemini-.*pro/i, targetId: 'gemini-4-carbon', label: 'gemini-pro' },
  // Mistral
  { pattern: /^ministral/i, targetId: 'ministral-3-3b', label: 'ministral' },
  { pattern: /^mistral-small/i, targetId: 'mistral-small-4', label: 'mistral-small' },
  { pattern: /^mistral-large/i, targetId: 'mistral-large-4', label: 'mistral-large' },
  // DeepSeek
  { pattern: /^deepseek-(r1|v3)/i, targetId: 'deepseek-v4-pro', label: 'deepseek-r1/v3' },
  { pattern: /^deepseek-(chat|flash)/i, targetId: 'deepseek-flash', label: 'deepseek-chat' },
  // Llama / Together
  { pattern: /^llama-.*scout/i, targetId: 'llama-4-scout-17b-fp8', label: 'llama-scout' },
  { pattern: /^llama-3\.1-8b/i, targetId: 'llama-3.1-8b-instruct-turbo', label: 'llama-3.1-8b' },
  { pattern: /^llama-(3|4)/i, targetId: 'llama-4-maverick-17b-fp8', label: 'llama-3/4' },
];

const MODEL_HEADERS = ['model', 'model_id', 'modelid', 'model_name', 'snapshot_id', 'snapshot'];
const REQUEST_HEADERS = [
  'num_model_requests',
  'n_requests',
  'requests',
  'request_count',
  'calls',
  'count',
];
const INPUT_TOKEN_HEADERS = [
  'n_context_tokens_total',
  'input_tokens_total',
  'input_tokens',
  'prompt_tokens',
  'uncached_input_tokens',
  'n_input_tokens',
];
const OUTPUT_TOKEN_HEADERS = [
  'n_generated_tokens_total',
  'output_tokens_total',
  'output_tokens',
  'completion_tokens',
  'n_output_tokens',
];
const CACHED_TOKEN_HEADERS = [
  'n_cached_context_tokens_total',
  'cache_read_input_tokens',
  'cached_tokens',
  'cache_read_tokens',
  'cached_prompt_tokens',
];

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const idx = headers.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Pure RFC-4180 CSV parser supporting quoted fields, escaped quotes (""),
 * embedded commas, and CRLF/LF newlines.
 */
function parseCsvRows(
  raw: string,
  maxRows: number,
): { rows: string[][]; unclosedQuote: boolean; truncated: boolean } {
  const input = raw.startsWith('\uFEFF') ? raw.slice(1) : raw;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      if (row.some((cell) => cell.trim().length > 0)) {
        rows.push(row);
        if (rows.length > maxRows) {
          return { rows, unclosedQuote: false, truncated: true };
        }
      }
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((cell) => cell.trim().length > 0)) {
        rows.push(row);
        if (rows.length > maxRows) {
          return { rows, unclosedQuote: false, truncated: true };
        }
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    return { rows, unclosedQuote: true, truncated: false };
  }

  row.push(field);
  if (row.some((cell) => cell.trim().length > 0)) {
    rows.push(row);
  }

  return {
    rows,
    unclosedQuote: false,
    truncated: rows.length > maxRows,
  };
}

function parseNonNegativeNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replaceAll(',', '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function resolveCatalogModel(
  rawModel: string,
): { modelId: string; mappedFromAlias: boolean } | null {
  const cleaned = rawModel.trim().toLowerCase();
  if (!cleaned) return null;

  const exact = getModelById(cleaned);
  if (exact) {
    return { modelId: exact.id, mappedFromAlias: false };
  }

  // Strip provider prefix like "openai/gpt-4o" or "anthropic/claude-3-5-sonnet"
  const withoutProvider = cleaned.includes('/')
    ? cleaned.slice(cleaned.lastIndexOf('/') + 1)
    : cleaned;

  const exactStripped = getModelById(withoutProvider);
  if (exactStripped) {
    return { modelId: exactStripped.id, mappedFromAlias: false };
  }

  for (const alias of LEGACY_MODEL_ALIASES) {
    if (alias.pattern.test(withoutProvider)) {
      if (getModelById(alias.targetId)) {
        return { modelId: alias.targetId, mappedFromAlias: true };
      }
    }
  }

  return null;
}

function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Parses an OpenAI-style or Anthropic-style usage CSV into aggregated `WorkloadLine[]`.
 * Never throws on malformed input.
 */
export function parseUsageCsv(rawCsv: string): CsvImportResult {
  if (typeof rawCsv !== 'string' || rawCsv.trim().length === 0) {
    return {
      ok: false,
      error: 'The CSV file is empty. Upload an OpenAI or Anthropic usage export.',
    };
  }

  if (rawCsv.length > CSV_MAX_BYTES || getUtf8ByteLength(rawCsv) > CSV_MAX_BYTES) {
    return {
      ok: false,
      error: `CSV file exceeds the ${Math.round(CSV_MAX_BYTES / 1024)} KB limit.`,
    };
  }

  const parsed = parseCsvRows(rawCsv, CSV_MAX_ROWS + 1);
  if (parsed.unclosedQuote) {
    return {
      ok: false,
      error:
        'Malformed CSV: detected an unclosed double-quote. Please re-export the file and try again.',
    };
  }

  if (parsed.truncated) {
    return {
      ok: false,
      error: `CSV exceeds the ${CSV_MAX_ROWS.toLocaleString('en-US')} row limit.`,
    };
  }

  const { rows } = parsed;
  if (rows.length < 2) {
    return {
      ok: false,
      error: 'CSV must include a header row and at least one usage data row.',
    };
  }

  const headers = rows[0].map(normalizeHeader);
  const modelIdx = findColumnIndex(headers, MODEL_HEADERS);
  const inputIdx = findColumnIndex(headers, INPUT_TOKEN_HEADERS);
  const outputIdx = findColumnIndex(headers, OUTPUT_TOKEN_HEADERS);
  const reqIdx = findColumnIndex(headers, REQUEST_HEADERS);
  const cachedIdx = findColumnIndex(headers, CACHED_TOKEN_HEADERS);

  if (modelIdx === -1 || inputIdx === -1 || outputIdx === -1) {
    return {
      ok: false,
      error:
        'Could not find required CSV columns. Expected a model column plus input and output token columns (e.g. model, n_context_tokens_total / input_tokens, n_generated_tokens_total / output_tokens).',
    };
  }

  interface AggregatedModel {
    modelId: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    cachedInputTokens: number;
    rawNames: Set<string>;
    hadAliasMapping: boolean;
  }

  const buckets = new Map<string, AggregatedModel>();
  let skippedRows = 0;
  let aliasedCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rawModel = row[modelIdx]?.trim() ?? '';
    const resolved = resolveCatalogModel(rawModel);
    const inputTokens = parseNonNegativeNumber(row[inputIdx]);
    const outputTokens = parseNonNegativeNumber(row[outputIdx]);
    const requests =
      reqIdx === -1 ? 1 : parseNonNegativeNumber(row[reqIdx]);
    const cachedTokens =
      cachedIdx === -1 ? 0 : (parseNonNegativeNumber(row[cachedIdx]) ?? 0);

    if (
      !resolved ||
      inputTokens === null ||
      outputTokens === null ||
      requests === null ||
      requests <= 0 ||
      (inputTokens === 0 && outputTokens === 0)
    ) {
      skippedRows++;
      continue;
    }

    if (resolved.mappedFromAlias) {
      aliasedCount++;
    }

    const existing = buckets.get(resolved.modelId);
    if (existing) {
      existing.requests += requests;
      existing.inputTokens += inputTokens;
      existing.outputTokens += outputTokens;
      existing.cachedInputTokens += cachedTokens;
      existing.rawNames.add(rawModel);
      existing.hadAliasMapping =
        existing.hadAliasMapping || resolved.mappedFromAlias;
    } else {
      buckets.set(resolved.modelId, {
        modelId: resolved.modelId,
        requests,
        inputTokens,
        outputTokens,
        cachedInputTokens: cachedTokens,
        rawNames: new Set([rawModel]),
        hadAliasMapping: resolved.mappedFromAlias,
      });
    }
  }

  if (buckets.size === 0) {
    return {
      ok: false,
      error:
        skippedRows > 0
          ? `No supported model rows could be mapped (${skippedRows} row${skippedRows === 1 ? '' : 's'} skipped).`
          : 'No valid usage rows were found in the CSV.',
    };
  }

  const ranked = Array.from(buckets.values())
    .sort(
      (a, b) =>
        b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens),
    )
    .slice(0, INTAKE_MAX_LINES);

  const lines: WorkloadLine[] = ranked.map((bucket, idx) => {
    const modelSpec = getModelById(bucket.modelId)!;
    const requestsPerMonth = Math.min(
      1_000_000_000,
      Math.max(1, Math.round(bucket.requests)),
    );
    const totalInput = bucket.inputTokens;
    const avgInputTokens = Math.min(
      2_000_000,
      Math.max(1, Math.round(totalInput / requestsPerMonth)),
    );
    const avgOutputTokens = Math.min(
      200_000,
      Math.max(1, Math.round(bucket.outputTokens / requestsPerMonth)),
    );
    const prefixRatio =
      totalInput > 0
        ? Math.min(1, Math.max(0, bucket.cachedInputTokens / totalInput))
        : 0;
    const repeatedPrefixShare = Math.round(prefixRatio * 100) / 100;

    return {
      id: `csv-${Date.now()}-${idx}`,
      name: `${modelSpec.name} (CSV import)`,
      modelId: bucket.modelId,
      taskType: 'chat',
      qualityRequirement: 'good_enough',
      requestsPerMonth,
      avgInputTokens,
      avgOutputTokens,
      repeatedPrefixShare,
      batchDeferrableShare: 0,
    };
  });

  const notes: string[] = [
    `Imported ${lines.length} workload line${lines.length === 1 ? '' : 's'} aggregated by model.`,
  ];
  if (aliasedCount > 0) {
    const aliasPairs = ranked
      .filter((b) => b.hadAliasMapping)
      .map((b) => {
        const spec = getModelById(b.modelId)!;
        const firstRaw = Array.from(b.rawNames)[0];
        return `${firstRaw} → ${spec.name}`;
      });
    notes.push(
      `Mapped legacy names (${aliasPairs.join(', ')}) to closest price-matched catalog equivalents—review before calculating.`,
    );
  }
  if (buckets.size > INTAKE_MAX_LINES) {
    notes.push(
      `Kept the top ${INTAKE_MAX_LINES} models by token volume.`,
    );
  }
  if (skippedRows > 0) {
    notes.push(
      `Skipped ${skippedRows} unmapped or invalid row${skippedRows === 1 ? '' : 's'}.`,
    );
  }

  return {
    ok: true,
    lines,
    skippedRows,
    mappedNote: notes.join(' '),
  };
}
