import type {
  ModelSpec,
  QualityRequirement,
  QualityTier,
  TaskType,
} from '@/lib/catalog';

export type LeverKey =
  | 'downgrade'
  | 'caching'
  | 'batch'
  | 'routing'
  | 'committedCapacity';

export type CtaTier = 'meterline_high_value' | 'standard' | 'already_efficient';

/**
 * Input describing a single LLM workload line item in a user's portfolio.
 */
export interface WorkloadLine {
  id: string;
  name: string;
  modelId: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  /** Fraction of input tokens that are a repeated prefix eligible for prompt caching (0..1). */
  repeatedPrefixShare: number;
  /** Fraction of requests that can be deferred to async/batch APIs (0..1). */
  batchDeferrableShare: number;
}

/**
 * Sequential, non-overlapping monthly savings (USD) attributed to each lever.
 */
export interface LeverBreakdown {
  downgrade: number;
  caching: number;
  batch: number;
  routing: number;
  committedCapacity: number;
}

/**
 * Smart routing split details for a workload line.
 */
export interface RoutingAssumedSplit {
  /** Fraction of requests routed to the small-tier model (0..1). */
  easyShare: number;
  /** Fraction of requests remaining on the recommended primary model (0..1). */
  primaryShare: number;
  /** Small-tier model used for routine requests, or null if routing is not applied. */
  targetModel: ModelSpec | null;
}

/**
 * Candidate model option ranked by base monthly cost on the workload.
 */
export interface ModelOption {
  model: ModelSpec;
  monthlyCost: number;
  qualityTier: QualityTier;
  tradeOffNote: string;
  /** Current monthly cost minus this option's base monthly cost (positive = savings). */
  savingsVsCurrent: number;
}

/**
 * Full deterministic optimization breakdown for a single workload line.
 */
export interface WorkloadLineResult {
  line: WorkloadLine;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  recommendationReason: string;
  currentMonthlyCost: number;
  /** Monthly cost after self-serve levers (downgrade, caching, batch, routing). */
  selfServeOptimizedCost: number;
  /** Final monthly cost after Meterline 20% committed-capacity discount. */
  optimizedMonthlyCost: number;
  /** Total monthly savings including Meterline committed capacity (USD). */
  monthlySavings: number;
  /** Annualized savings (`monthlySavings * 12`) in USD. */
  annualSavings: number;
  levers: LeverBreakdown;
  leverOrder: readonly LeverKey[];
  routingAssumedSplit: RoutingAssumedSplit;
  routingRationale: string;
  topThreeOptions: ModelOption[];
}

/**
 * Aggregated optimization result across all workload lines in a portfolio.
 */
export interface PortfolioResult {
  lines: WorkloadLineResult[];
  currentMonthlyCost: number;
  selfServeOptimizedCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  levers: LeverBreakdown;
  leverOrder: readonly LeverKey[];
  ctaTier: CtaTier;
}
