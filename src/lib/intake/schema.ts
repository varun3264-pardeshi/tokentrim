import { z } from 'zod';
import { MODEL_CATALOG } from '@/lib/catalog';
import type {
  QualityRequirement,
  TaskType,
} from '@/lib/catalog';

export const INTAKE_MAX_INPUT_LENGTH = 2000;
export const INTAKE_MIN_INPUT_LENGTH = 10;
export const INTAKE_MAX_LINES = 8;
export const INTAKE_TIMEOUT_MS = 10_000;

export const VALID_MODEL_IDS = MODEL_CATALOG.map((m) => m.id) as [
  string,
  ...string[],
];

export const TASK_TYPES: readonly TaskType[] = [
  'chat',
  'classification_extraction',
  'summarisation',
  'code_generation',
  'rag_qa',
  'agentic_multistep',
] as const;

export const QUALITY_REQUIREMENTS: readonly QualityRequirement[] = [
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
] as const;

export const INFERRED_FIELD_KEYS = [
  'name',
  'modelId',
  'taskType',
  'qualityRequirement',
  'requestsPerMonth',
  'avgInputTokens',
  'avgOutputTokens',
  'repeatedPrefixShare',
  'batchDeferrableShare',
] as const;

export type InferredFieldKey = (typeof INFERRED_FIELD_KEYS)[number];

export const TaskTypeSchema = z.enum([
  'chat',
  'classification_extraction',
  'summarisation',
  'code_generation',
  'rag_qa',
  'agentic_multistep',
]);

export const QualityRequirementSchema = z.enum([
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
]);

export const InferredFieldKeySchema = z.enum(INFERRED_FIELD_KEYS);

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(
      INTAKE_MIN_INPUT_LENGTH,
      `Please describe your workload in at least ${INTAKE_MIN_INPUT_LENGTH} characters.`,
    )
    .max(
      INTAKE_MAX_INPUT_LENGTH,
      `Description must be ${INTAKE_MAX_INPUT_LENGTH} characters or fewer.`,
    ),
});

export const IntakeLineSchema = z.object({
  name: z.string().trim().min(1).max(80),
  modelId: z.enum(VALID_MODEL_IDS),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  requestsPerMonth: z.number().finite().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().finite().int().min(1).max(200_000),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchDeferrableShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(InferredFieldKeySchema).default([]),
  inferenceNote: z.string().trim().max(240).optional(),
});

export type IntakeLine = z.infer<typeof IntakeLineSchema>;

export const IntakeExtractionSchema = z.object({
  lines: z.array(IntakeLineSchema).min(1).max(INTAKE_MAX_LINES),
  summaryNote: z.string().trim().max(300).optional(),
});

export type IntakeExtraction = z.infer<typeof IntakeExtractionSchema>;

export type IntakeValidationErrorCode =
  | 'empty_output'
  | 'invalid_json'
  | 'schema_mismatch';

export type IntakeValidationResult =
  | { ok: true; data: IntakeExtraction }
  | { ok: false; code: IntakeValidationErrorCode; error: string };

/**
 * Strips optional markdown code fences (```json ... ```) from LLM output
 * without altering inner JSON content.
 */
function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

/**
 * Parses and strictly validates raw LLM JSON output against `IntakeExtractionSchema`.
 * Never silently coerces invalid model IDs or out-of-range numbers into bogus estimates.
 */
export function parseAndValidateIntakePayload(
  rawText: string,
): IntakeValidationResult {
  const cleaned = stripCodeFences(rawText);
  if (!cleaned) {
    return {
      ok: false,
      code: 'empty_output',
      error: 'The AI returned an empty response. Please enter your workload manually.',
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      code: 'invalid_json',
      error:
        'The AI returned malformed JSON that could not be parsed. Please enter your workload manually.',
    };
  }

  const validated = IntakeExtractionSchema.safeParse(parsedJson);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    const path = firstIssue?.path.length ? firstIssue.path.join('.') : 'root';
    return {
      ok: false,
      code: 'schema_mismatch',
      error: `The AI output failed validation at "${path}": ${firstIssue?.message ?? 'invalid schema'}. Please review and enter your workload manually.`,
    };
  }

  // Deduplicate inferredFields on every line for clean UI badges
  const normalizedLines = validated.data.lines.map((line) => ({
    ...line,
    inferredFields: Array.from(new Set(line.inferredFields)),
  }));

  return {
    ok: true,
    data: {
      lines: normalizedLines,
      summaryNote: validated.data.summaryNote,
    },
  };
}
