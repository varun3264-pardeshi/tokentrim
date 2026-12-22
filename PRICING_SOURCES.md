# TokenTrim Pricing Sources

All per-1M-token rates below were verified against official provider pricing documentation on **2026-12-18** and match `src/lib/catalog/models.ts` 1-to-1.

> **Scope & Context-Cliff Note:** Rates below reflect **standard short-context paid-tier API pricing** (`<100K–272K` input tokens depending on provider). Long-context surcharges, priority/fast-lane multipliers, explicit cache storage fees, and negotiated enterprise discounts can increase or decrease real invoices above those thresholds. DeepSeek's off-peak scheduling window (50% off peak rates) is modeled under `batchDiscount` for asynchronous deferrable jobs. All tier classifications (`MODEL_TIERS.md`) are transparent engineering judgment calls backed by the linked sources.

## OpenAI
- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- Prompt caching (GPT-6.3 Astra): write $8.00 / read $0.40 per 1M tokens (automatic prefix caching; 95% off reads) — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Prompt caching (GPT-6.2 Sol): write $2.00 / read $0.10 per 1M tokens (automatic prefix caching; 95% off reads) — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Prompt caching (GPT-6 Luna): write $0.10 / read $0.01 per 1M tokens (automatic prefix caching; 90% off reads) — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Batch API: 50% off standard rates (24-hour asynchronous turnaround) — https://platform.openai.com/docs/pricing — checked 2026-12-18
- Note: Rates above apply to short-context requests (up to 272K input tokens). Context window is 1,050,000 tokens across the GPT-6 lineup.

## Anthropic
- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-18
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-18
- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.10 / output $0.50 per 1M tokens — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-18
- Prompt caching (Claude Opus 5.5, 5-min TTL): write $5.00 / read $0.20 per 1M tokens (1.25x write, 0.05x read) — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-18
- Prompt caching (Claude Sonnet 5.5, 5-min TTL): write $2.50 / read $0.10 per 1M tokens (1.25x write, 0.05x read) — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-18
- Prompt caching (Claude Haiku 5.5, 5-min TTL): write $0.125 / read $0.01 per 1M tokens (1.25x write, 0.10x read) — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-18
- Batch API: 50% off standard rates (Message Batches API; stacks with prompt caching) — https://docs.anthropic.com/en/docs/about-claude/pricing — checked 2026-12-18
- Note: Claude Haiku 5.5 rates apply to prompts up to 100K input tokens.

## Google Gemini
- Gemini 4 Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Gemini 4 Hydrogen (`gemini-4-hydrogen`): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`): input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (Gemini 4 Carbon): write $4.00 / read $0.20 per 1M tokens (implicit caching; 95% off reads) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (Gemini 4 Hydrogen): write $1.50 / read $0.075 per 1M tokens (implicit caching; 95% off reads) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (Gemini 2.5 Flash-Lite): write $0.10 / read $0.01 per 1M tokens (90% off reads; excludes $1.00/1M/hr explicit storage fee) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Batch API: 50% off standard rates — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Note: Google has announced a 1.25x cache-write modifier for Gemini 4 models taking effect January 12, 2027; as of 2026-12-18 implicit cache writes remain at 1.0x standard input.

## Mistral
- Mistral Large 4 (`mistral-large-4`): input $1.36 / output $4.18 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Mistral Small 4 (`mistral-small-4`): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Ministral 3 3B (`ministral-3-3b`): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching (Mistral Large 4): write $1.36 / read $0.14 per 1M tokens (~90% off reads) — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching (Mistral Small 4): write $0.15 / read $0.015 per 1M tokens (90% off reads) — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching (Ministral 3 3B): write $0.10 / read $0.01 per 1M tokens (90% off reads) — https://mistral.ai/pricing — checked 2026-12-18
- Batch API: 50% off standard rates — https://docs.mistral.ai/capabilities/batch/ — checked 2026-12-18

## DeepSeek
- DeepSeek-V4-Pro (`deepseek-v4-pro`, Peak/Standard): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- DeepSeek-V4.1-Flash (`deepseek-flash`, Peak/Standard): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- DeepSeek-V4.1-Flash Off-Peak (`deepseek-flash-offpeak`, Off-Peak Window): input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching (DeepSeek-V4-Pro): write $1.32 / read $0.044 per 1M tokens (automatic context caching; ~96.7% off reads) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching (DeepSeek-V4.1-Flash): write $0.30 / read $0.006 per 1M tokens (automatic context caching; 98% off reads) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching (DeepSeek-V4.1-Flash Off-Peak): write $0.15 / read $0.003 per 1M tokens (automatic context caching; 98% off reads) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Batch API / Off-Peak Scheduling: 50% off standard peak rates during off-peak UTC windows (outside 01:00–04:00 and 06:00–10:00 UTC Mon–Fri) and weekends for `deepseek-v4-pro` and `deepseek-flash`; `deepseek-flash-offpeak` is already priced at the off-peak floor (no additional batch discount) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Note: DeepSeek's official API retired legacy `deepseek-chat` and `deepseek-reasoner` aliases in favor of `deepseek-v4-pro` and `deepseek-flash`; the third catalog entry represents the official off-peak execution tier of `deepseek-flash`.

## Together AI (Open-Weight Llama)
- Llama 4 Maverick 17B-128E FP8 (`llama-4-maverick-17b-fp8`): input $0.27 / output $0.85 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Llama 4 Scout 17B-16E FP8 (`llama-4-scout-17b-fp8`): input $0.18 / output $0.40 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Llama 3.1 8B Instruct Turbo (`llama-3.1-8b-instruct-turbo`): input $0.18 / output $0.18 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching: not billed as a separate per-token serverless tier (modeled as unsupported / `null`) — https://www.together.ai/pricing — checked 2026-12-18
- Batch API: 50% off standard serverless rates for asynchronous batch jobs — https://docs.together.ai/docs/batch-inference — checked 2026-12-18
