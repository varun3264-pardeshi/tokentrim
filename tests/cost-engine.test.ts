import { describe, expect, it } from 'vitest';

import { getModelById } from '@/lib/catalog';
import {
  CACHE_HIT_RATIO,
  CACHE_MIN_INPUT_TOKENS,
  calculateBaseMonthlyCost,
  calculatePortfolio,
  calculateWorkloadLine,
  LEVER_ORDER,
  METERLINE_COMMITTED_DISCOUNT,
  resolveCtaTier,
  ROUTING_EASY_SHARE,
  type WorkloadLine,
} from '@/lib/cost-engine';

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: 'wl-1',
    name: 'Test Workload',
    modelId: 'gpt-6.3-astra',
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    repeatedPrefixShare: 0.5,
    batchDeferrableShare: 0.3,
    ...overrides,
  };
}

describe('TokenTrim deterministic cost engine', () => {
  it('1. computes exact baseline token cost math deterministically', () => {
    const astra = getModelById('gpt-6.3-astra')!;
    // 100,000 req * (2,000 in * $8/1M + 500 out * $40/1M)
    // Input: 200M tokens * $8/1M = $1,600
    // Output: 50M tokens * $40/1M = $2,000
    // Total: $3,600
    const base = calculateBaseMonthlyCost(astra, 100_000, 2_000, 500);
    expect(base).toBeCloseTo(3_600, 6);

    const line = makeLine({
      modelId: 'gpt-6.3-astra',
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
    });
    const runA = calculateWorkloadLine(line);
    const runB = calculateWorkloadLine(line);

    expect(runA.currentMonthlyCost).toBeCloseTo(3_600, 6);
    expect(runA).toEqual(runB);
  });

  it('2. selects the cheapest eligible model downgrade per (taskType, qualityRequirement)', () => {
    // must_stay_frontier on agentic_multistep:
    // Frontier models: gpt-6.3-astra ($8/$40), claude-opus-5-5 ($4/$20),
    // gemini-4-carbon ($4/$20), deepseek-v4-pro ($1.32/$3.96) -> picks deepseek-v4-pro
    const frontierAgentic = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.3-astra',
        taskType: 'agentic_multistep',
        qualityRequirement: 'must_stay_frontier',
      }),
    );
    expect(frontierAgentic.recommendedModel.id).toBe('deepseek-v4-pro');
    expect(frontierAgentic.levers.downgrade).toBeGreaterThan(0);

    // good_enough on classification_extraction:
    // Frontier/strong models include gemini-2.5-flash-lite ($0.10/$0.40),
    // gpt-6-luna ($0.10/$0.50), claude-haiku-5-5 ($0.10/$0.50) -> picks gemini-2.5-flash-lite
    const goodEnoughExtract = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.3-astra',
        taskType: 'classification_extraction',
        qualityRequirement: 'good_enough',
      }),
    );
    expect(goodEnoughExtract.recommendedModel.id).toBe('gemini-2.5-flash-lite');
    expect(goodEnoughExtract.levers.downgrade).toBeGreaterThan(0);

    // cheapest_that_works on chat:
    // Includes fast models -> ministral-3-3b ($0.10/$0.10) is cheapest
    const cheapestChat = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.3-astra',
        taskType: 'chat',
        qualityRequirement: 'cheapest_that_works',
      }),
    );
    expect(cheapestChat.recommendedModel.id).toBe('ministral-3-3b');

    // Already on cheapest eligible model -> keep current, $0 downgrade savings
    const alreadyCheapest = calculateWorkloadLine(
      makeLine({
        modelId: 'ministral-3-3b',
        taskType: 'chat',
        qualityRequirement: 'cheapest_that_works',
      }),
    );
    expect(alreadyCheapest.recommendedModel.id).toBe('ministral-3-3b');
    expect(alreadyCheapest.levers.downgrade).toBe(0);
  });

  it('3. enforces strict no-double-counting invariants and applies caching on the recommended model only', () => {
    const line = makeLine({
      modelId: 'gpt-6.3-astra',
      taskType: 'code_generation',
      qualityRequirement: 'must_stay_frontier',
      requestsPerMonth: 250_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 1_000,
      repeatedPrefixShare: 0.7,
      batchDeferrableShare: 0.4,
    });

    const result = calculateWorkloadLine(line);
    expect(result.leverOrder).toEqual(LEVER_ORDER);

    const selfServeSum =
      result.levers.downgrade +
      result.levers.caching +
      result.levers.batch +
      result.levers.routing;
    const totalLeverSum = selfServeSum + result.levers.committedCapacity;

    // Strict waterfall invariants
    expect(result.currentMonthlyCost - result.selfServeOptimizedCost).toBeCloseTo(
      selfServeSum,
      6,
    );
    expect(result.currentMonthlyCost - result.optimizedMonthlyCost).toBeCloseTo(
      totalLeverSum,
      6,
    );
    expect(result.monthlySavings).toBeCloseTo(totalLeverSum, 6);
    expect(result.annualSavings).toBeCloseTo(result.monthlySavings * 12, 6);

    // Proof that caching was calculated on the RECOMMENDED model (deepseek-v4-pro),
    // NOT the replaced model (gpt-6.3-astra)
    expect(result.recommendedModel.id).toBe('deepseek-v4-pro');
    const rec = result.recommendedModel;
    const prefixTokens =
      line.requestsPerMonth * line.avgInputTokens * line.repeatedPrefixShare;
    const expectedRecCacheRate =
      CACHE_HIT_RATIO * rec.pricing.cacheReadPer1M! +
      (1 - CACHE_HIT_RATIO) * rec.pricing.cacheWritePer1M!;
    const expectedRecCachingSavings =
      (prefixTokens * (rec.pricing.inputPer1M - expectedRecCacheRate)) /
      1_000_000;

    const astra = getModelById('gpt-6.3-astra')!;
    const hypotheticalAstraCacheRate =
      CACHE_HIT_RATIO * astra.pricing.cacheReadPer1M! +
      (1 - CACHE_HIT_RATIO) * astra.pricing.cacheWritePer1M!;
    const hypotheticalAstraCachingSavings =
      (prefixTokens * (astra.pricing.inputPer1M - hypotheticalAstraCacheRate)) /
      1_000_000;

    expect(result.levers.caching).toBeCloseTo(expectedRecCachingSavings, 6);
    expect(result.levers.caching).toBeLessThan(
      hypotheticalAstraCachingSavings / 4,
    );
  });

  it('4. calculates prompt caching write+read blended math and returns $0 when unsupported or below prefix threshold', () => {
    // Claude Sonnet 5.5 is the cheapest frontier model for chat ($2/$10, write $2.50, read $0.10)
    const sonnetLine = makeLine({
      modelId: 'claude-sonnet-5-5',
      taskType: 'chat',
      qualityRequirement: 'must_stay_frontier',
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 200,
      repeatedPrefixShare: 0.8,
      batchDeferrableShare: 0,
    });
    const sonnetResult = calculateWorkloadLine(sonnetLine);
    expect(sonnetResult.recommendedModel.id).toBe('claude-sonnet-5-5');

    // Blended cache rate = 0.95 * 0.10 + 0.05 * 2.50 = 0.095 + 0.125 = 0.22 / 1M
    // Prefix tokens = 100,000 * 2,000 * 0.8 = 160M
    // Savings = 160 * (2.00 - 0.22) = $284.80
    expect(sonnetResult.levers.caching).toBeCloseTo(284.8, 6);

    // Below minimum input token threshold (< 512) -> $0 caching
    const shortInputResult = calculateWorkloadLine(
      makeLine({
        modelId: 'claude-sonnet-5-5',
        taskType: 'chat',
        qualityRequirement: 'must_stay_frontier',
        avgInputTokens: CACHE_MIN_INPUT_TOKENS - 1,
        repeatedPrefixShare: 0.9,
      }),
    );
    expect(shortInputResult.levers.caching).toBe(0);

    // Unsupported provider (Together AI: cacheReadPer1M === null) -> $0 caching
    // Llama 4 Maverick is the cheapest frontier model for classification_extraction ($0.27/$0.85)
    const togetherResult = calculateWorkloadLine(
      makeLine({
        modelId: 'llama-4-maverick-17b-fp8',
        taskType: 'classification_extraction',
        qualityRequirement: 'must_stay_frontier',
        requestsPerMonth: 100_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        repeatedPrefixShare: 0.9,
        batchDeferrableShare: 0,
      }),
    );
    expect(togetherResult.recommendedModel.id).toBe('llama-4-maverick-17b-fp8');
    expect(togetherResult.levers.caching).toBe(0);
  });

  it('5. stacks batch pricing strictly on post-cache cost and returns $0 when batch is unsupported', () => {
    const line = makeLine({
      modelId: 'claude-sonnet-5-5',
      taskType: 'chat',
      qualityRequirement: 'must_stay_frontier',
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      repeatedPrefixShare: 0.5,
      batchDeferrableShare: 0.6,
    });
    const result = calculateWorkloadLine(line);
    expect(result.recommendedModel.id).toBe('claude-sonnet-5-5');

    const downgradedBaseCost =
      result.currentMonthlyCost - result.levers.downgrade;
    const postCacheCost = downgradedBaseCost - result.levers.caching;
    const expectedBatchSavings =
      postCacheCost *
      line.batchDeferrableShare *
      result.recommendedModel.pricing.batchDiscount!;

    expect(result.levers.caching).toBeGreaterThan(0);
    expect(result.levers.batch).toBeCloseTo(expectedBatchSavings, 6);
    // Strictly less than naive batch-on-base-cost
    expect(result.levers.batch).toBeLessThan(
      downgradedBaseCost *
        line.batchDeferrableShare *
        result.recommendedModel.pricing.batchDiscount!,
    );

    // Unsupported batch provider model: deepseek-flash-offpeak (batchDiscount: null)
    // On code_generation + good_enough, deepseek-flash-offpeak ($0.15/$0.60, strong) is cheapest eligible
    const noBatchResult = calculateWorkloadLine(
      makeLine({
        modelId: 'deepseek-flash-offpeak',
        taskType: 'code_generation',
        qualityRequirement: 'good_enough',
        batchDeferrableShare: 1.0,
      }),
    );
    expect(noBatchResult.recommendedModel.id).toBe('deepseek-flash-offpeak');
    expect(noBatchResult.levers.batch).toBe(0);
  });

  it('6. applies smart routing for must_stay_frontier and zeroes it out when already on a small model', () => {
    // Frontier chat -> claude-sonnet-5-5 (mid tier) -> routes 40% to claude-haiku-5-5 (small tier)
    const frontierResult = calculateWorkloadLine(
      makeLine({
        modelId: 'claude-opus-5-5',
        taskType: 'chat',
        qualityRequirement: 'must_stay_frontier',
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        repeatedPrefixShare: 0,
        batchDeferrableShare: 0,
      }),
    );
    expect(frontierResult.recommendedModel.id).toBe('claude-sonnet-5-5');
    expect(frontierResult.routingAssumedSplit.easyShare).toBe(
      ROUTING_EASY_SHARE,
    );
    expect(frontierResult.routingAssumedSplit.primaryShare).toBeCloseTo(
      1 - ROUTING_EASY_SHARE,
      6,
    );
    expect(frontierResult.routingAssumedSplit.targetModel?.id).toBe(
      'claude-haiku-5-5',
    );
    expect(frontierResult.levers.routing).toBeGreaterThan(0);

    // Verify exact routing savings: 40% * (sonnetCost - haikuCost)
    const sonnetCost = calculateBaseMonthlyCost(
      getModelById('claude-sonnet-5-5')!,
      100_000,
      1_000,
      500,
    );
    const haikuCost = calculateBaseMonthlyCost(
      getModelById('claude-haiku-5-5')!,
      100_000,
      1_000,
      500,
    );
    expect(frontierResult.levers.routing).toBeCloseTo(
      ROUTING_EASY_SHARE * (sonnetCost - haikuCost),
      6,
    );

    // Small model recommendation -> smart routing must be $0 (no overlap with downgrade)
    const smallResult = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.3-astra',
        taskType: 'chat',
        qualityRequirement: 'cheapest_that_works',
      }),
    );
    expect(smallResult.recommendedModel.tierClass).toBe('small');
    expect(smallResult.levers.routing).toBe(0);
    expect(smallResult.routingAssumedSplit.easyShare).toBe(0);
    expect(smallResult.routingAssumedSplit.primaryShare).toBe(1);
    expect(smallResult.routingAssumedSplit.targetModel).toBeNull();
    expect(smallResult.routingRationale.toLowerCase()).toContain('small-tier');
  });

  it('7. applies Meterline 20% committed capacity strictly on post-routing spend', () => {
    const result = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.3-astra',
        taskType: 'chat',
        qualityRequirement: 'must_stay_frontier',
        requestsPerMonth: 200_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        repeatedPrefixShare: 0.5,
        batchDeferrableShare: 0.25,
      }),
    );

    expect(result.levers.committedCapacity).toBeCloseTo(
      result.selfServeOptimizedCost * METERLINE_COMMITTED_DISCOUNT,
      6,
    );
    expect(result.optimizedMonthlyCost).toBeCloseTo(
      result.selfServeOptimizedCost * (1 - METERLINE_COMMITTED_DISCOUNT),
      6,
    );
    // Strictly less than 20% of baseline cost because earlier levers reduced spend first
    expect(result.levers.committedCapacity).toBeLessThan(
      result.currentMonthlyCost * METERLINE_COMMITTED_DISCOUNT,
    );
  });

  it('8. aggregates portfolio totals and classifies CTA tier thresholds accurately', () => {
    // High-value portfolio (>= $1,000/mo savings)
    const highValue = calculatePortfolio([
      makeLine({
        id: 'a',
        name: 'Primary Chat',
        modelId: 'gpt-6.3-astra',
        requestsPerMonth: 100_000,
      }),
      makeLine({
        id: 'b',
        name: 'Batch Summaries',
        modelId: 'claude-opus-5-5',
        taskType: 'summarisation',
        qualityRequirement: 'good_enough',
        requestsPerMonth: 80_000,
      }),
    ]);

    expect(highValue.lines).toHaveLength(2);
    expect(highValue.ctaTier).toBe('meterline_high_value');
    expect(highValue.monthlySavings).toBeGreaterThanOrEqual(1_000);
    expect(highValue.annualSavings).toBeCloseTo(
      highValue.monthlySavings * 12,
      6,
    );

    const portfolioLeverSum =
      highValue.levers.downgrade +
      highValue.levers.caching +
      highValue.levers.batch +
      highValue.levers.routing +
      highValue.levers.committedCapacity;
    expect(
      highValue.currentMonthlyCost - highValue.optimizedMonthlyCost,
    ).toBeCloseTo(portfolioLeverSum, 6);

    // Already-efficient portfolio (< $50/mo savings)
    const alreadyEfficient = calculatePortfolio([
      makeLine({
        id: 'tiny',
        modelId: 'ministral-3-3b',
        taskType: 'chat',
        qualityRequirement: 'cheapest_that_works',
        requestsPerMonth: 10_000,
        avgInputTokens: 200,
        avgOutputTokens: 100,
        repeatedPrefixShare: 0,
        batchDeferrableShare: 0,
      }),
    ]);
    expect(alreadyEfficient.monthlySavings).toBeLessThan(50);
    expect(alreadyEfficient.ctaTier).toBe('already_efficient');

    // Standard portfolio ($50 <= savings < $1,000)
    const standard = calculatePortfolio([
      makeLine({
        id: 'mid',
        modelId: 'gpt-6.2-sol',
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        requestsPerMonth: 15_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        repeatedPrefixShare: 0,
        batchDeferrableShare: 0,
      }),
    ]);
    expect(standard.monthlySavings).toBeGreaterThanOrEqual(50);
    expect(standard.monthlySavings).toBeLessThan(1_000);
    expect(standard.ctaTier).toBe('standard');

    // Direct threshold boundary & non-finite guard checks
    expect(resolveCtaTier(1_000)).toBe('meterline_high_value');
    expect(resolveCtaTier(999.99)).toBe('standard');
    expect(resolveCtaTier(50)).toBe('standard');
    expect(resolveCtaTier(49.99)).toBe('already_efficient');
    expect(resolveCtaTier(Number.NaN)).toBe('already_efficient');
    expect(resolveCtaTier(Number.POSITIVE_INFINITY)).toBe('already_efficient');

    // Empty portfolio
    const empty = calculatePortfolio([]);
    expect(empty.currentMonthlyCost).toBe(0);
    expect(empty.monthlySavings).toBe(0);
    expect(empty.ctaTier).toBe('already_efficient');
  });

  it('9. returns top-3 ranked eligible model options and a crisp recommendation reason', () => {
    const result = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.3-astra',
        taskType: 'rag_qa',
        qualityRequirement: 'must_stay_frontier',
      }),
    );

    expect(result.topThreeOptions).toHaveLength(3);
    expect(result.topThreeOptions[0].monthlyCost).toBeLessThanOrEqual(
      result.topThreeOptions[1].monthlyCost,
    );
    expect(result.topThreeOptions[1].monthlyCost).toBeLessThanOrEqual(
      result.topThreeOptions[2].monthlyCost,
    );

    for (const option of result.topThreeOptions) {
      expect(option.qualityTier).toBe('frontier');
      expect(option.tradeOffNote.length).toBeGreaterThan(10);
      expect(option.savingsVsCurrent).toBeCloseTo(
        result.currentMonthlyCost - option.monthlyCost,
        6,
      );
    }

    expect(result.recommendationReason.length).toBeGreaterThan(20);
    expect(result.recommendationReason).toContain(result.recommendedModel.name);
  });

  it('10. validates unknown modelId and sanitizes invalid/out-of-range numeric inputs', () => {
    expect(() =>
      calculateWorkloadLine(makeLine({ modelId: 'nonexistent-model-99' })),
    ).toThrow(/Unknown modelId/);

    const sanitized = calculateWorkloadLine(
      makeLine({
        requestsPerMonth: -500,
        avgInputTokens: Number.NaN,
        avgOutputTokens: Number.POSITIVE_INFINITY,
        repeatedPrefixShare: 2.5,
        batchDeferrableShare: -0.4,
      }),
    );

    expect(sanitized.line.requestsPerMonth).toBe(0);
    expect(sanitized.line.avgInputTokens).toBe(0);
    expect(sanitized.line.avgOutputTokens).toBe(0);
    expect(sanitized.line.repeatedPrefixShare).toBe(1);
    expect(sanitized.line.batchDeferrableShare).toBe(0);
    expect(sanitized.currentMonthlyCost).toBe(0);
    expect(sanitized.optimizedMonthlyCost).toBe(0);
    expect(sanitized.monthlySavings).toBe(0);
    expect(Number.isNaN(sanitized.monthlySavings)).toBe(false);
  });

  it('11. excludes off-peak-only models from synchronous 24/7 chat workloads while allowing them for deferrable batch jobs', () => {
    // Live 24/7 customer chat (batchDeferrableShare = 0) must NOT recommend deepseek-flash-offpeak
    const liveChat = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.2-sol',
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 300,
        repeatedPrefixShare: 0.2,
        batchDeferrableShare: 0,
      }),
    );

    expect(liveChat.recommendedModel.id).not.toBe('deepseek-flash-offpeak');
    expect(
      liveChat.topThreeOptions.some(
        (opt) => opt.model.id === 'deepseek-flash-offpeak',
      ),
    ).toBe(false);
    expect(liveChat.routingAssumedSplit.targetModel?.id).not.toBe(
      'deepseek-flash-offpeak',
    );

    // Nightly deferrable batch job (batchDeferrableShare = 0.8) MAY recommend deepseek-flash-offpeak
    const nightlyBatch = calculateWorkloadLine(
      makeLine({
        modelId: 'gpt-6.2-sol',
        taskType: 'code_generation',
        qualityRequirement: 'good_enough',
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 300,
        repeatedPrefixShare: 0.2,
        batchDeferrableShare: 0.8,
      }),
    );

    expect(nightlyBatch.recommendedModel.id).toBe('deepseek-flash-offpeak');
  });
});
