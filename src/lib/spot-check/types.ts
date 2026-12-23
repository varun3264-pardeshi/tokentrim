import { z } from 'zod';
import { VALID_MODEL_IDS } from '@/lib/intake';

export const SPOT_CHECK_MIN_PROMPT_LENGTH = 10;
export const SPOT_CHECK_MAX_PROMPT_LENGTH = 600;
export const SPOT_CHECK_MAX_BODY_BYTES = 4_096;
export const SPOT_CHECK_MAX_OUTPUT_TOKENS = 220;
export const SPOT_CHECK_TIMEOUT_MS = 25_000;
export const SPOT_CHECK_RATE_LIMIT_MAX = 3;
export const SPOT_CHECK_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const SPOT_CHECK_ESTIMATED_MAX_CALL_COST_USD = 0.015;

export const SpotCheckRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(
      SPOT_CHECK_MIN_PROMPT_LENGTH,
      `Please enter at least ${SPOT_CHECK_MIN_PROMPT_LENGTH} characters to compare.`,
    )
    .max(
      SPOT_CHECK_MAX_PROMPT_LENGTH,
      `Prompt must be ${SPOT_CHECK_MAX_PROMPT_LENGTH} characters or fewer.`,
    ),
  currentModelId: z.enum(VALID_MODEL_IDS),
  recommendedModelId: z.enum(VALID_MODEL_IDS),
});

export type SpotCheckRequest = z.infer<typeof SpotCheckRequestSchema>;

export interface SpotCheckSideResult {
  requestedModelId: string;
  executedModel: string;
  provider: 'openai' | 'anthropic' | 'google';
  text: string | null;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostPer1kUsd: number;
  error?: string;
}

export interface SpotCheckResponse {
  ok: true;
  current: SpotCheckSideResult;
  recommended: SpotCheckSideResult;
  note: string;
}
