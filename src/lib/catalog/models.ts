import type { ModelSpec, ProviderId, ProviderInfo } from './types';

export const PROVIDERS: readonly ProviderInfo[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    pricingUrl: 'https://openai.com/api/pricing/',
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    pricingUrl: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
  },
  {
    id: 'google',
    name: 'Google Gemini',
    pricingUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
  },
  {
    id: 'mistral',
    name: 'Mistral',
    pricingUrl: 'https://mistral.ai/pricing',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    pricingUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
  },
  {
    id: 'together',
    name: 'Together AI',
    pricingUrl: 'https://www.together.ai/pricing',
  },
] as const;

export const MODEL_CATALOG: readonly ModelSpec[] = [
  // =========================================================================
  // OpenAI
  // =========================================================================
  {
    id: 'gpt-6.3-astra',
    name: 'GPT-6.3 Astra',
    providerId: 'openai',
    providerName: 'OpenAI',
    tierClass: 'flagship',
    pricing: {
      inputPer1M: 8.0,
      outputPer1M: 40.0,
      cacheWritePer1M: 8.0,
      cacheReadPer1M: 0.4,
      batchDiscount: 0.5,
      pricingUrl: 'https://openai.com/api/pricing/',
    },
    taskTiers: {
      chat: 'frontier',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'frontier',
      rag_qa: 'frontier',
      agentic_multistep: 'frontier',
    },
    contextWindow: 1_050_000,
    tradeOffNote:
      'Top-ranked reasoning and coding flagship; highest per-token cost in the catalog, best reserved for complex multi-step or ambiguous tasks.',
  },
  {
    id: 'gpt-6.2-sol',
    name: 'GPT-6.2 Sol',
    providerId: 'openai',
    providerName: 'OpenAI',
    tierClass: 'mid',
    pricing: {
      inputPer1M: 2.0,
      outputPer1M: 10.0,
      cacheWritePer1M: 2.0,
      cacheReadPer1M: 0.1,
      batchDiscount: 0.5,
      pricingUrl: 'https://openai.com/api/pricing/',
    },
    taskTiers: {
      chat: 'strong',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'strong',
      rag_qa: 'frontier',
      agentic_multistep: 'strong',
    },
    contextWindow: 1_050_000,
    tradeOffNote:
      '75% cheaper than GPT-6.3 Astra with the same 1.05M context window; slight step down on deepest multi-step reasoning.',
  },
  {
    id: 'gpt-6-luna',
    name: 'GPT-6 Luna',
    providerId: 'openai',
    providerName: 'OpenAI',
    tierClass: 'small',
    pricing: {
      inputPer1M: 0.1,
      outputPer1M: 0.5,
      cacheWritePer1M: 0.1,
      cacheReadPer1M: 0.01,
      batchDiscount: 0.5,
      pricingUrl: 'https://openai.com/api/pricing/',
    },
    taskTiers: {
      chat: 'fast',
      classification_extraction: 'strong',
      summarisation: 'fast',
      code_generation: 'fast',
      rag_qa: 'fast',
      agentic_multistep: 'fast',
    },
    contextWindow: 1_050_000,
    tradeOffNote:
      'Ultra-low-cost OpenAI tier for high-volume extraction and routing; noticeably weaker on complex code synthesis and multi-hop reasoning.',
  },

  // =========================================================================
  // Anthropic
  // =========================================================================
  {
    id: 'claude-opus-5-5',
    name: 'Claude Opus 5.5',
    providerId: 'anthropic',
    providerName: 'Anthropic',
    tierClass: 'flagship',
    pricing: {
      inputPer1M: 4.0,
      outputPer1M: 20.0,
      cacheWritePer1M: 5.0,
      cacheReadPer1M: 0.2,
      batchDiscount: 0.5,
      pricingUrl: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
    },
    taskTiers: {
      chat: 'frontier',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'frontier',
      rag_qa: 'frontier',
      agentic_multistep: 'frontier',
    },
    contextWindow: 200_000,
    tradeOffNote:
      'Frontier agentic reasoning and software engineering leader; 1.25x cache write premium pays off quickly on repeated system prefixes.',
  },
  {
    id: 'claude-sonnet-5-5',
    name: 'Claude Sonnet 5.5',
    providerId: 'anthropic',
    providerName: 'Anthropic',
    tierClass: 'mid',
    pricing: {
      inputPer1M: 2.0,
      outputPer1M: 10.0,
      cacheWritePer1M: 2.5,
      cacheReadPer1M: 0.1,
      batchDiscount: 0.5,
      pricingUrl: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
    },
    taskTiers: {
      chat: 'frontier',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'frontier',
      rag_qa: 'frontier',
      agentic_multistep: 'strong',
    },
    contextWindow: 200_000,
    tradeOffNote:
      'Half the cost of Opus 5.5 while retaining frontier quality for coding, chat, and RAG; minor trade-off on deepest autonomous agent loops.',
  },
  {
    id: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    providerId: 'anthropic',
    providerName: 'Anthropic',
    tierClass: 'small',
    pricing: {
      inputPer1M: 0.1,
      outputPer1M: 0.5,
      cacheWritePer1M: 0.125,
      cacheReadPer1M: 0.01,
      batchDiscount: 0.5,
      pricingUrl: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
    },
    taskTiers: {
      chat: 'fast',
      classification_extraction: 'strong',
      summarisation: 'strong',
      code_generation: 'fast',
      rag_qa: 'fast',
      agentic_multistep: 'fast',
    },
    contextWindow: 200_000,
    tradeOffNote:
      'Fast, low-cost Anthropic model strong at structured extraction and summaries; less suited to ambiguous multi-file engineering tasks.',
  },

  // =========================================================================
  // Google Gemini
  // =========================================================================
  {
    id: 'gemini-4-carbon',
    name: 'Gemini 4 Carbon',
    providerId: 'google',
    providerName: 'Google Gemini',
    tierClass: 'flagship',
    pricing: {
      inputPer1M: 4.0,
      outputPer1M: 20.0,
      cacheWritePer1M: 4.0,
      cacheReadPer1M: 0.2,
      batchDiscount: 0.5,
      pricingUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    },
    taskTiers: {
      chat: 'frontier',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'frontier',
      rag_qa: 'frontier',
      agentic_multistep: 'frontier',
    },
    contextWindow: 1_000_000,
    tradeOffNote:
      'Frontier reasoning flagship with 1M context and 95% implicit cache read discount; matches Opus 5.5 pricing with 5x larger context window.',
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    providerId: 'google',
    providerName: 'Google Gemini',
    tierClass: 'mid',
    pricing: {
      inputPer1M: 1.5,
      outputPer1M: 7.5,
      cacheWritePer1M: 1.5,
      cacheReadPer1M: 0.075,
      batchDiscount: 0.5,
      pricingUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    },
    taskTiers: {
      chat: 'strong',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'strong',
      rag_qa: 'frontier',
      agentic_multistep: 'strong',
    },
    contextWindow: 1_000_000,
    tradeOffNote:
      'High-throughput 1M-context workhorse at 62.5% less than Carbon; slight reduction in deep reasoning headroom.',
  },
  {
    id: 'gemini-2.5-flash-lite',
    name: 'Gemini 2.5 Flash-Lite',
    providerId: 'google',
    providerName: 'Google Gemini',
    tierClass: 'small',
    pricing: {
      inputPer1M: 0.1,
      outputPer1M: 0.4,
      cacheWritePer1M: 0.1,
      cacheReadPer1M: 0.01,
      batchDiscount: 0.5,
      pricingUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    },
    taskTiers: {
      chat: 'fast',
      classification_extraction: 'strong',
      summarisation: 'fast',
      code_generation: 'fast',
      rag_qa: 'fast',
      agentic_multistep: 'fast',
    },
    contextWindow: 1_000_000,
    tradeOffNote:
      'Lowest-cost 1M-context Gemini option for high-volume triage and classification; trades away frontier nuance and coding depth.',
  },

  // =========================================================================
  // Mistral
  // =========================================================================
  {
    id: 'mistral-large-4',
    name: 'Mistral Large 4',
    providerId: 'mistral',
    providerName: 'Mistral',
    tierClass: 'flagship',
    pricing: {
      inputPer1M: 1.36,
      outputPer1M: 4.18,
      cacheWritePer1M: 1.36,
      cacheReadPer1M: 0.14,
      batchDiscount: 0.5,
      pricingUrl: 'https://mistral.ai/pricing',
    },
    taskTiers: {
      chat: 'strong',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'strong',
      rag_qa: 'frontier',
      agentic_multistep: 'strong',
    },
    contextWindow: 256_000,
    tradeOffNote:
      'Strong multilingual and RAG flagship priced well below US frontier labs; trails top frontier models on hardest coding benchmarks.',
  },
  {
    id: 'mistral-small-4',
    name: 'Mistral Small 4',
    providerId: 'mistral',
    providerName: 'Mistral',
    tierClass: 'mid',
    pricing: {
      inputPer1M: 0.15,
      outputPer1M: 0.6,
      cacheWritePer1M: 0.15,
      cacheReadPer1M: 0.015,
      batchDiscount: 0.5,
      pricingUrl: 'https://mistral.ai/pricing',
    },
    taskTiers: {
      chat: 'fast',
      classification_extraction: 'strong',
      summarisation: 'strong',
      code_generation: 'fast',
      rag_qa: 'strong',
      agentic_multistep: 'fast',
    },
    contextWindow: 128_000,
    tradeOffNote:
      'Highly economical mid-tier model for grounded RAG, extraction, and summaries; limited depth for complex software engineering.',
  },
  {
    id: 'ministral-3-3b',
    name: 'Ministral 3 3B',
    providerId: 'mistral',
    providerName: 'Mistral',
    tierClass: 'small',
    pricing: {
      inputPer1M: 0.1,
      outputPer1M: 0.1,
      cacheWritePer1M: 0.1,
      cacheReadPer1M: 0.01,
      batchDiscount: 0.5,
      pricingUrl: 'https://mistral.ai/pricing',
    },
    taskTiers: {
      chat: 'fast',
      classification_extraction: 'fast',
      summarisation: 'fast',
      code_generation: 'fast',
      rag_qa: 'fast',
      agentic_multistep: 'fast',
    },
    contextWindow: 128_000,
    tradeOffNote:
      'Lowest output price in the catalog ($0.10/1M); ideal for ultra-cheap tagging and routing, but prone to errors on complex reasoning.',
  },

  // =========================================================================
  // DeepSeek
  // =========================================================================
  {
    id: 'deepseek-v4-pro',
    name: 'DeepSeek-V4-Pro',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    tierClass: 'flagship',
    pricing: {
      inputPer1M: 1.32,
      outputPer1M: 3.96,
      cacheWritePer1M: 1.32,
      cacheReadPer1M: 0.044,
      batchDiscount: 0.5,
      pricingUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    },
    taskTiers: {
      chat: 'strong',
      classification_extraction: 'frontier',
      summarisation: 'frontier',
      code_generation: 'frontier',
      rag_qa: 'strong',
      agentic_multistep: 'frontier',
    },
    contextWindow: 1_000_000,
    tradeOffNote:
      'Frontier coding and reasoning at ~5x lower cost than Opus/Carbon; no native vision and requires off-peak scheduling for 50% async discount.',
  },
  {
    id: 'deepseek-flash',
    name: 'DeepSeek-V4.1-Flash',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    tierClass: 'mid',
    pricing: {
      inputPer1M: 0.3,
      outputPer1M: 1.2,
      cacheWritePer1M: 0.3,
      cacheReadPer1M: 0.006,
      batchDiscount: 0.5,
      pricingUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    },
    taskTiers: {
      chat: 'strong',
      classification_extraction: 'strong',
      summarisation: 'strong',
      code_generation: 'strong',
      rag_qa: 'strong',
      agentic_multistep: 'strong',
    },
    contextWindow: 1_000_000,
    tradeOffNote:
      'Exceptional price-to-performance ratio with 98% automatic cache read savings; trails frontier flagships on hardest open-ended tasks.',
  },
  {
    id: 'deepseek-flash-offpeak',
    name: 'DeepSeek-V4.1-Flash (Off-Peak)',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    tierClass: 'small',
    pricing: {
      inputPer1M: 0.15,
      outputPer1M: 0.6,
      cacheWritePer1M: 0.15,
      cacheReadPer1M: 0.003,
      batchDiscount: null,
      pricingUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    },
    taskTiers: {
      chat: 'strong',
      classification_extraction: 'strong',
      summarisation: 'strong',
      code_generation: 'strong',
      rag_qa: 'strong',
      agentic_multistep: 'strong',
    },
    contextWindow: 1_000_000,
    offPeakOnly: true,
    tradeOffNote:
      'Identical quality to DeepSeek-V4.1-Flash at 50% off, but restricted to off-peak UTC windows and weekends (only recommended for deferrable/batch workloads).',
  },

  // =========================================================================
  // Together AI (Open-Weight Llama)
  // =========================================================================
  {
    id: 'llama-4-maverick-17b-fp8',
    name: 'Llama 4 Maverick (17B-128E FP8)',
    providerId: 'together',
    providerName: 'Together AI',
    tierClass: 'flagship',
    pricing: {
      inputPer1M: 0.27,
      outputPer1M: 0.85,
      cacheWritePer1M: null,
      cacheReadPer1M: null,
      batchDiscount: 0.5,
      pricingUrl: 'https://www.together.ai/pricing',
    },
    taskTiers: {
      chat: 'strong',
      classification_extraction: 'frontier',
      summarisation: 'strong',
      code_generation: 'strong',
      rag_qa: 'strong',
      agentic_multistep: 'strong',
    },
    contextWindow: 1_000_000,
    tradeOffNote:
      'High-value open-weight MoE flagship on Together AI; no serverless per-token prompt caching, so repetitive prefixes cannot be cached.',
  },
  {
    id: 'llama-4-scout-17b-fp8',
    name: 'Llama 4 Scout (17B-16E FP8)',
    providerId: 'together',
    providerName: 'Together AI',
    tierClass: 'mid',
    pricing: {
      inputPer1M: 0.18,
      outputPer1M: 0.4,
      cacheWritePer1M: null,
      cacheReadPer1M: null,
      batchDiscount: 0.5,
      pricingUrl: 'https://www.together.ai/pricing',
    },
    taskTiers: {
      chat: 'fast',
      classification_extraction: 'strong',
      summarisation: 'strong',
      code_generation: 'fast',
      rag_qa: 'strong',
      agentic_multistep: 'fast',
    },
    contextWindow: 1_000_000,
    tradeOffNote:
      'Economical open-weight long-context model for RAG and summarisation; no serverless prompt caching and lighter reasoning capacity.',
  },
  {
    id: 'llama-3.1-8b-instruct-turbo',
    name: 'Llama 3.1 8B Instruct Turbo',
    providerId: 'together',
    providerName: 'Together AI',
    tierClass: 'small',
    pricing: {
      inputPer1M: 0.18,
      outputPer1M: 0.18,
      cacheWritePer1M: null,
      cacheReadPer1M: null,
      batchDiscount: 0.5,
      pricingUrl: 'https://www.together.ai/pricing',
    },
    taskTiers: {
      chat: 'fast',
      classification_extraction: 'fast',
      summarisation: 'fast',
      code_generation: 'fast',
      rag_qa: 'fast',
      agentic_multistep: 'fast',
    },
    contextWindow: 131_072,
    tradeOffNote:
      'Fast open-weight 8B workhorse with symmetric $0.18/1M pricing; best for simple routing and classification, not complex reasoning.',
  },
] as const;

const MODEL_BY_ID: ReadonlyMap<string, ModelSpec> = new Map(
  MODEL_CATALOG.map((model) => [model.id, model]),
);

export function getModelById(id: string): ModelSpec | undefined {
  return MODEL_BY_ID.get(id);
}

export function getModelsByProvider(providerId: ProviderId): ModelSpec[] {
  return MODEL_CATALOG.filter((model) => model.providerId === providerId);
}

export function getSmallestModelForProvider(providerId: ProviderId): ModelSpec {
  const smallModel = MODEL_CATALOG.find(
    (model) => model.providerId === providerId && model.tierClass === 'small',
  );
  if (!smallModel) {
    throw new Error(`No small-tier model found for provider: ${providerId}`);
  }
  return smallModel;
}
