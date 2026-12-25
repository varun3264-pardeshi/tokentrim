export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'mistral'
  | 'deepseek'
  | 'together';

export type ModelTierClass = 'flagship' | 'mid' | 'small';

export type TaskType =
  | 'chat'
  | 'classification_extraction'
  | 'summarisation'
  | 'code_generation'
  | 'rag_qa'
  | 'agentic_multistep';

export type QualityTier = 'frontier' | 'strong' | 'fast';

export type QualityRequirement =
  | 'must_stay_frontier'
  | 'good_enough'
  | 'cheapest_that_works';

export interface ModelPricing {
  /** Standard input token price in USD per 1,000,000 tokens */
  inputPer1M: number;
  /** Standard output token price in USD per 1,000,000 tokens */
  outputPer1M: number;
  /** Prompt cache write price in USD per 1,000,000 tokens, or null if caching is unsupported */
  cacheWritePer1M: number | null;
  /** Prompt cache read (hit) price in USD per 1,000,000 tokens, or null if caching is unsupported */
  cacheReadPer1M: number | null;
  /** Batch / async discount fraction (e.g. 0.5 for 50% off), or null if unsupported */
  batchDiscount: number | null;
  /** Official provider pricing documentation URL */
  pricingUrl: string;
}

export interface ModelSpec {
  id: string;
  name: string;
  providerId: ProviderId;
  providerName: string;
  tierClass: ModelTierClass;
  pricing: ModelPricing;
  taskTiers: Record<TaskType, QualityTier>;
  contextWindow: number;
  tradeOffNote: string;
  /** True when pricing only applies during off-peak UTC/async windows (not 24/7 real-time traffic). */
  offPeakOnly?: boolean;
}

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  pricingUrl: string;
}
