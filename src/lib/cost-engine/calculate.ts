import {
  getModelById,
  MODEL_CATALOG,
  type ModelSpec,
  type QualityRequirement,
  type QualityTier,
  type TaskType,
} from '@/lib/catalog';

import type {
  CtaTier,
  LeverBreakdown,
  LeverKey,
  ModelOption,
  PortfolioResult,
  RoutingAssumedSplit,
  WorkloadLine,
  WorkloadLineResult,
} from './types';

/**
 * Exact sequential order of the non-double-counting optimization waterfall.
 *
 * Step 0: Current Monthly Cost (baseline on current model)
 * Step 1: Model Downgrade (cheapest eligible model meeting qualityRequirement for taskType)
 * Step 2: Prompt Caching (applied strictly on the RECOMMENDED model's input tokens)
 * Step 3: Batch Pricing (applied strictly on the POST-CACHE cost of the RECOMMENDED model)
 * Step 4: Smart Routing (applied strictly on the POST-BATCH cost when recommended is not 'small')
 * Step 5: Meterline Committed Capacity (flat 20% discount applied on the POST-ROUTING cost)
 */
export const LEVER_ORDER: readonly LeverKey[] = [
  'downgrade',
  'caching',
  'batch',
  'routing',
  'committedCapacity',
] as const;

/** Minimum average input tokens required for prompt caching to apply (provider prefix threshold). */
export const CACHE_MIN_INPUT_TOKENS = 512;

/**
 * Steady-state prompt cache hit ratio (95% cache reads / 5% cache writes) when a provider
 * charges a cache write rate (`cacheWritePer1M !== null`). When `cacheWritePer1M === null`
 * and `cacheReadPer1M !== null`, 100% of cached prefix tokens are billed at `cacheReadPer1M`.
 */
export const CACHE_HIT_RATIO = 0.95;

/**
 * Estimated share of routine/easy requests (40%) eligible for smart routing to a small-tier
 * model when the recommended primary model is not already in the 'small' tier.
 */
export const ROUTING_EASY_SHARE = 0.4;

/** Flat 20% committed-capacity discount offered by Meterline on post-routing spend. */
export const METERLINE_COMMITTED_DISCOUNT = 0.2;

/**
 * Minimum deferrable/batch share (50%) required before recommending an off-peak-only
 * pricing tier (e.g. DeepSeek off-peak UTC hours). Synchronous 24/7 traffic such as
 * live customer chat cannot rely on off-peak-only pricing.
 */
export const OFF_PEAK_MIN_BATCH_SHARE = 0.5;

/** Monthly savings thresholds (USD) for portfolio CTA tiering. */
export const CTA_HIGH_VALUE_THRESHOLD = 1000;
export const CTA_ALREADY_EFFICIENT_THRESHOLD = 50;

const ALLOWED_TIERS_BY_REQUIREMENT: Record<
  QualityRequirement,
  readonly QualityTier[]
> = {
  must_stay_frontier: ['frontier'],
  good_enough: ['frontier', 'strong'],
  cheapest_that_works: ['frontier', 'strong', 'fast'],
};

const VALID_TASK_TYPES: ReadonlySet<TaskType> = new Set([
  'chat',
  'classification_extraction',
  'summarisation',
  'code_generation',
  'rag_qa',
  'agentic_multistep',
]);

const VALID_QUALITY_REQUIREMENTS: ReadonlySet<QualityRequirement> = new Set([
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
]);

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: 'Must stay frontier',
  good_enough: 'Good enough',
  cheapest_that_works: 'Cheapest that works',
};

const TASK_LABELS: Record<TaskType, string> = {
  chat: 'chat',
  classification_extraction: 'classification & extraction',
  summarisation: 'summarisation',
  code_generation: 'code generation',
  rag_qa: 'RAG Q&A',
  agentic_multistep: 'agentic multi-step workflows',
};

function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

function clampRatio(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

/**
 * Validates modelId, taskType, and qualityRequirement and sanitizes numeric inputs.
 */
export function sanitizeWorkloadLine(line: WorkloadLine): WorkloadLine {
  const currentModel = getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(
      `Unknown modelId "${line.modelId}". Expected a valid model ID from MODEL_CATALOG.`,
    );
  }
  if (!VALID_TASK_TYPES.has(line.taskType)) {
    throw new Error(`Invalid taskType "${String(line.taskType)}".`);
  }
  if (!VALID_QUALITY_REQUIREMENTS.has(line.qualityRequirement)) {
    throw new Error(
      `Invalid qualityRequirement "${String(line.qualityRequirement)}".`,
    );
  }

  return {
    ...line,
    requestsPerMonth: sanitizeNonNegative(line.requestsPerMonth),
    avgInputTokens: sanitizeNonNegative(line.avgInputTokens),
    avgOutputTokens: sanitizeNonNegative(line.avgOutputTokens),
    repeatedPrefixShare: clampRatio(line.repeatedPrefixShare),
    batchDeferrableShare: clampRatio(line.batchDeferrableShare),
  };
}

/**
 * Computes raw monthly token spend (USD) for a model before caching, batch, routing, or commitment.
 */
export function calculateBaseMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  const inputCost =
    (requestsPerMonth * avgInputTokens * model.pricing.inputPer1M) / 1_000_000;
  const outputCost =
    (requestsPerMonth * avgOutputTokens * model.pricing.outputPer1M) /
    1_000_000;
  return inputCost + outputCost;
}

/**
 * Computes prompt caching monthly savings (USD) on a specific model.
 * Never exceeds that model's input token spend.
 */
function calculatePromptCachingSavings(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  repeatedPrefixShare: number,
): number {
  const { inputPer1M, cacheWritePer1M, cacheReadPer1M } = model.pricing;

  const repeatedPrefixTokens = avgInputTokens * repeatedPrefixShare;
  if (
    cacheReadPer1M === null ||
    repeatedPrefixShare <= 0 ||
    repeatedPrefixTokens < CACHE_MIN_INPUT_TOKENS ||
    requestsPerMonth <= 0
  ) {
    return 0;
  }

  const effectiveCacheRatePer1M =
    cacheWritePer1M !== null
      ? CACHE_HIT_RATIO * cacheReadPer1M +
        (1 - CACHE_HIT_RATIO) * cacheWritePer1M
      : cacheReadPer1M;

  const totalInputCost =
    (requestsPerMonth * avgInputTokens * inputPer1M) / 1_000_000;
  const prefixTokens = requestsPerMonth * avgInputTokens * repeatedPrefixShare;
  const standardPrefixCost = (prefixTokens * inputPer1M) / 1_000_000;
  const cachedPrefixCost = (prefixTokens * effectiveCacheRatePer1M) / 1_000_000;
  const rawSavings = Math.max(0, standardPrefixCost - cachedPrefixCost);

  return Math.min(totalInputCost, rawSavings);
}

/**
 * Computes batch pricing monthly savings (USD) on a model's post-cache monthly spend.
 */
function calculateBatchSavings(
  model: ModelSpec,
  postCacheCost: number,
  batchDeferrableShare: number,
): number {
  if (
    model.pricing.batchDiscount === null ||
    batchDeferrableShare <= 0 ||
    postCacheCost <= 0
  ) {
    return 0;
  }
  return postCacheCost * batchDeferrableShare * model.pricing.batchDiscount;
}

/**
 * Returns false for time-window-restricted off-peak models when the workload is
 * predominantly real-time/24-7 (batchDeferrableShare < OFF_PEAK_MIN_BATCH_SHARE),
 * unless the user is already explicitly running that model.
 */
function isModelEligibleForWorkload(
  model: ModelSpec,
  line: WorkloadLine,
): boolean {
  if (
    model.offPeakOnly &&
    line.batchDeferrableShare < OFF_PEAK_MIN_BATCH_SHARE &&
    line.modelId !== model.id
  ) {
    return false;
  }
  return true;
}

/**
 * Selects the cheapest small-tier model for smart routing:
 * prefers a small model from the same provider, falling back to the cheapest overall small model.
 * Excludes off-peak-only models for synchronous 24/7 workloads.
 */
function selectRoutingSmallModel(
  recommendedModel: ModelSpec,
  line: WorkloadLine,
): ModelSpec | null {
  const { requestsPerMonth, avgInputTokens, avgOutputTokens } = line;
  const sameProviderSmall = MODEL_CATALOG.filter(
    (m) =>
      m.providerId === recommendedModel.providerId &&
      m.tierClass === 'small' &&
      isModelEligibleForWorkload(m, line),
  );
  const candidates =
    sameProviderSmall.length > 0
      ? sameProviderSmall
      : MODEL_CATALOG.filter(
          (m) => m.tierClass === 'small' && isModelEligibleForWorkload(m, line),
        );

  if (candidates.length === 0) {
    return null;
  }

  const ranked = [...candidates].sort((a, b) => {
    const costDiff =
      calculateBaseMonthlyCost(
        a,
        requestsPerMonth,
        avgInputTokens,
        avgOutputTokens,
      ) -
      calculateBaseMonthlyCost(
        b,
        requestsPerMonth,
        avgInputTokens,
        avgOutputTokens,
      );
    if (costDiff !== 0) return costDiff;
    return a.id.localeCompare(b.id);
  });

  return ranked[0] ?? null;
}

function buildRecommendationReason(
  currentModel: ModelSpec,
  recommendedModel: ModelSpec,
  downgradeSavings: number,
  currentMonthlyCost: number,
  cachingSavings: number,
  batchSavings: number,
  routingSavings: number,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
): string {
  const qualityLabel = QUALITY_LABELS[qualityRequirement];
  const taskLabel = TASK_LABELS[taskType];

  if (recommendedModel.id !== currentModel.id) {
    const pct =
      currentMonthlyCost > 0
        ? Math.round((downgradeSavings / currentMonthlyCost) * 100)
        : 0;
    return `Switch from ${currentModel.name} to ${recommendedModel.name} to cut base token spend by ${pct}% while meeting your "${qualityLabel}" requirement for ${taskLabel}.`;
  }

  const currentMeetsRequirement =
    ALLOWED_TIERS_BY_REQUIREMENT[qualityRequirement].includes(
      currentModel.taskTiers[taskType],
    );
  if (!currentMeetsRequirement) {
    return `Kept ${currentModel.name} because it is cheaper than all models meeting "${qualityLabel}" for ${taskLabel}; consider upgrading if quality is insufficient.`;
  }

  const activeLevers: string[] = [];
  if (cachingSavings > 0) activeLevers.push('prompt caching');
  if (batchSavings > 0) activeLevers.push('batch pricing');
  if (routingSavings > 0) activeLevers.push('smart routing');

  if (activeLevers.length > 0) {
    return `Keep ${currentModel.name} as the lowest-cost model meeting "${qualityLabel}" for ${taskLabel}, and reduce spend with ${activeLevers.join(', ')}.`;
  }

  return `Keep ${currentModel.name} — it is already the most cost-effective model meeting "${qualityLabel}" for ${taskLabel}.`;
}

/**
 * Runs the deterministic, sequential, non-double-counting optimization waterfall
 * for a single workload line.
 */
export function calculateWorkloadLine(
  rawLine: WorkloadLine,
): WorkloadLineResult {
  const line = sanitizeWorkloadLine(rawLine);
  const currentModel = getModelById(line.modelId)!;

  // Step 0: Current Monthly Cost
  const currentMonthlyCost = calculateBaseMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );

  // Step 1: Model Downgrade
  const allowedTiers = ALLOWED_TIERS_BY_REQUIREMENT[line.qualityRequirement];
  const eligibleRanked = MODEL_CATALOG.filter(
    (model) =>
      allowedTiers.includes(model.taskTiers[line.taskType]) &&
      isModelEligibleForWorkload(model, line),
  )
    .map((model) => ({
      model,
      monthlyCost: calculateBaseMonthlyCost(
        model,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      ),
    }))
    .sort((a, b) => {
      if (a.monthlyCost !== b.monthlyCost) {
        return a.monthlyCost - b.monthlyCost;
      }
      if (a.model.pricing.outputPer1M !== b.model.pricing.outputPer1M) {
        return a.model.pricing.outputPer1M - b.model.pricing.outputPer1M;
      }
      if (a.model.pricing.inputPer1M !== b.model.pricing.inputPer1M) {
        return a.model.pricing.inputPer1M - b.model.pricing.inputPer1M;
      }
      return a.model.id.localeCompare(b.model.id);
    });

  const cheapestEligible = eligibleRanked[0];
  const shouldDowngrade =
    cheapestEligible !== undefined &&
    cheapestEligible.monthlyCost < currentMonthlyCost;

  const recommendedModel = shouldDowngrade
    ? cheapestEligible.model
    : currentModel;
  const downgradedBaseCost = shouldDowngrade
    ? cheapestEligible.monthlyCost
    : currentMonthlyCost;
  const downgradeSavings = Math.max(0, currentMonthlyCost - downgradedBaseCost);

  const topThreeOptions: ModelOption[] = eligibleRanked
    .slice(0, 3)
    .map(({ model, monthlyCost }) => ({
      model,
      monthlyCost,
      qualityTier: model.taskTiers[line.taskType],
      tradeOffNote: model.tradeOffNote,
      savingsVsCurrent: currentMonthlyCost - monthlyCost,
    }));

  // Step 2: Prompt Caching (applied strictly on the RECOMMENDED model)
  const cachingSavings = calculatePromptCachingSavings(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.repeatedPrefixShare,
  );
  const postCacheCost = downgradedBaseCost - cachingSavings;

  // Step 3: Batch Pricing (applied strictly on the POST-CACHE cost of the RECOMMENDED model)
  const batchSavings = calculateBatchSavings(
    recommendedModel,
    postCacheCost,
    line.batchDeferrableShare,
  );
  const postBatchCost = postCacheCost - batchSavings;

  // Step 4: Smart Routing (non-overlapping with full downgrade; skipped when already 'small')
  let routingSavings = 0;
  let routingAssumedSplit: RoutingAssumedSplit = {
    easyShare: 0,
    primaryShare: 1,
    targetModel: null,
  };
  let routingRationale: string;

  if (recommendedModel.tierClass === 'small') {
    routingRationale = `Not applied: ${recommendedModel.name} is already a small-tier model, so smart routing would overlap with the model downgrade.`;
  } else {
    const routingSmallModel = selectRoutingSmallModel(recommendedModel, line);

    if (routingSmallModel && postBatchCost > 0) {
      const smallBaseCost = calculateBaseMonthlyCost(
        routingSmallModel,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      );
      const smallCachingSavings = calculatePromptCachingSavings(
        routingSmallModel,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.repeatedPrefixShare,
      );
      const smallPostCacheCost = smallBaseCost - smallCachingSavings;
      const smallBatchSavings = calculateBatchSavings(
        routingSmallModel,
        smallPostCacheCost,
        line.batchDeferrableShare,
      );
      const smallPostBatchCost = smallPostCacheCost - smallBatchSavings;

      if (
        smallBaseCost < downgradedBaseCost &&
        smallPostBatchCost < postBatchCost
      ) {
        routingSavings =
          ROUTING_EASY_SHARE * (postBatchCost - smallPostBatchCost);
        routingAssumedSplit = {
          easyShare: ROUTING_EASY_SHARE,
          primaryShare: 1 - ROUTING_EASY_SHARE,
          targetModel: routingSmallModel,
        };
        routingRationale = `Routes an estimated ${Math.round(ROUTING_EASY_SHARE * 100)}% of routine requests from ${recommendedModel.name} to ${routingSmallModel.name} on post-cache, post-batch spend while keeping ${Math.round((1 - ROUTING_EASY_SHARE) * 100)}% on ${recommendedModel.name}.`;
        if (line.qualityRequirement === 'must_stay_frontier') {
          routingRationale +=
            ' Note: this is a heuristic for routine boilerplate — set to 0% if strict frontier-only output is required.';
        }
      } else {
        routingRationale = `Not applied: routing to ${routingSmallModel.name} does not reduce post-batch spend compared to ${recommendedModel.name}.`;
      }
    } else {
      routingRationale =
        'Not applied: zero remaining post-batch spend or no eligible small-tier routing target.';
    }
  }

  const postRoutingCost = postBatchCost - routingSavings;
  const selfServeOptimizedCost = postRoutingCost;

  // Step 5: Meterline Committed Capacity (flat 20% on post-routing spend)
  const committedCapacitySavings =
    postRoutingCost * METERLINE_COMMITTED_DISCOUNT;
  const optimizedMonthlyCost = postRoutingCost - committedCapacitySavings;

  const monthlySavings = currentMonthlyCost - optimizedMonthlyCost;
  const annualSavings = monthlySavings * 12;

  const levers: LeverBreakdown = {
    downgrade: downgradeSavings,
    caching: cachingSavings,
    batch: batchSavings,
    routing: routingSavings,
    committedCapacity: committedCapacitySavings,
  };

  const recommendationReason = buildRecommendationReason(
    currentModel,
    recommendedModel,
    downgradeSavings,
    currentMonthlyCost,
    cachingSavings,
    batchSavings,
    routingSavings,
    line.taskType,
    line.qualityRequirement,
  );

  return {
    line,
    currentModel,
    recommendedModel,
    recommendationReason,
    currentMonthlyCost,
    selfServeOptimizedCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    levers,
    leverOrder: LEVER_ORDER,
    routingAssumedSplit,
    routingRationale,
    topThreeOptions,
  };
}

/**
 * Determines the portfolio CTA tier from total monthly savings (USD).
 */
export function resolveCtaTier(monthlySavings: number): CtaTier {
  if (
    !Number.isFinite(monthlySavings) ||
    monthlySavings < CTA_ALREADY_EFFICIENT_THRESHOLD
  ) {
    return 'already_efficient';
  }
  if (monthlySavings >= CTA_HIGH_VALUE_THRESHOLD) {
    return 'meterline_high_value';
  }
  return 'standard';
}

/**
 * Aggregates deterministic optimization results across an entire portfolio of workloads.
 */
export function calculatePortfolio(lines: WorkloadLine[]): PortfolioResult {
  const lineResults = lines.map((line) => calculateWorkloadLine(line));

  let currentMonthlyCost = 0;
  let selfServeOptimizedCost = 0;
  let optimizedMonthlyCost = 0;
  let monthlySavings = 0;

  const levers: LeverBreakdown = {
    downgrade: 0,
    caching: 0,
    batch: 0,
    routing: 0,
    committedCapacity: 0,
  };

  for (const result of lineResults) {
    currentMonthlyCost += result.currentMonthlyCost;
    selfServeOptimizedCost += result.selfServeOptimizedCost;
    optimizedMonthlyCost += result.optimizedMonthlyCost;
    monthlySavings += result.monthlySavings;

    levers.downgrade += result.levers.downgrade;
    levers.caching += result.levers.caching;
    levers.batch += result.levers.batch;
    levers.routing += result.levers.routing;
    levers.committedCapacity += result.levers.committedCapacity;
  }

  const annualSavings = monthlySavings * 12;
  const ctaTier = resolveCtaTier(monthlySavings);

  return {
    lines: lineResults,
    currentMonthlyCost,
    selfServeOptimizedCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    levers,
    leverOrder: LEVER_ORDER,
    ctaTier,
  };
}
