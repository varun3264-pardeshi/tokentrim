# TokenTrim Test Suite

This document lists all 5 automated Vitest test suites (34 tests total) covering the deterministic cost calculation engine (`cost-engine`), plain-English intake validation and guards (`intake`), lead capture and PII stripping (`reports`), Usage CSV import (`csv-import`), and Live Spot-Check (`spot-check`).

## How to Run Tests

On macOS / Linux:

```bash
npm test
```

On Windows PowerShell 5.1:

```powershell
npm.cmd test
```

Additional verification checks:

```powershell
npm.cmd run type-check
npm.cmd run lint
```

## Test Files

### `tests/cost-engine.test.ts`

Unit tests for `calculateBaseMonthlyCost`, `calculateWorkloadLine`, `calculatePortfolio`, `resolveCtaTier`, and `sanitizeWorkloadLine` (powered by Vitest).

| # | Test Case | What It Covers |
|---|-----------|----------------|
| 1 | `computes exact baseline token cost math deterministically` | Verifies exact monthly USD token math (`requestsPerMonth * (avgInputTokens * inputPer1M + avgOutputTokens * outputPer1M) / 1_000_000`) on `gpt-6.3-astra` and confirms identical outputs across repeated runs. |
| 2 | `selects the cheapest eligible model downgrade per (taskType, qualityRequirement)` | Verifies model filtering and ranking across `must_stay_frontier`, `good_enough`, and `cheapest_that_works`, plus keeping the current model (`downgrade = $0`) when already on the cheapest eligible option. |
| 3 | `enforces strict no-double-counting invariants and applies caching on the recommended model only` | Proves `currentMonthlyCost - selfServeOptimizedCost === downgrade + caching + batch + routing` and `currentMonthlyCost - optimizedMonthlyCost === sum(all 5 levers)` within `1e-6`, verifies `leverOrder`, and proves prompt caching is calculated strictly on the recommended model's rates rather than the replaced model's rates. |
| 4 | `calculates prompt caching write+read blended math and returns $0 when unsupported or below prefix threshold` | Verifies the 95% cache read / 5% cache write blended rate on Anthropic's 1.25x cache write pricing (`claude-sonnet-5-5`), verifies `$0` when `avgInputTokens < 512`, and verifies `$0` on providers without prompt caching (`llama-4-maverick-17b-fp8`). |
| 5 | `stacks batch pricing strictly on post-cache cost and returns $0 when batch is unsupported` | Verifies batch savings are calculated strictly on `postCacheCost` (never double-counting caching savings) and returns `$0` for models with `batchDiscount: null` (`deepseek-flash-offpeak`). |
| 6 | `applies smart routing for must_stay_frontier and zeroes it out when already on a small model` | Verifies 40% routine-request routing to the same-provider small model (`claude-haiku-5-5`) when the recommended model is non-small, and confirms `$0` routing savings + rationale when the recommended model is already in the `small` tier. |
| 7 | `applies Meterline 20% committed capacity strictly on post-routing spend` | Verifies `committedCapacity === selfServeOptimizedCost * 0.20` and `optimizedMonthlyCost === selfServeOptimizedCost * 0.80` (strictly post-routing, never 20% of baseline). |
| 8 | `aggregates portfolio totals and classifies CTA tier thresholds accurately` | Verifies multi-line portfolio aggregation, portfolio-level waterfall invariants, annualization (`monthlySavings * 12`), empty portfolio handling, and all three CTA tiers (`meterline_high_value >= $1,000/mo`, `standard`, `already_efficient < $50/mo`). |
| 9 | `returns top-3 ranked eligible model options and a crisp recommendation reason` | Verifies `topThreeOptions` returns up to 3 eligible models sorted by ascending base monthly cost with `qualityTier`, `tradeOffNote`, and `savingsVsCurrent`, plus a human-readable `recommendationReason`. |
| 10 | `validates unknown modelId and sanitizes invalid/out-of-range numeric inputs` | Verifies clear error throwing on unknown `modelId` and clamping of negative, `NaN`, `Infinity`, and out-of-range (`< 0` or `> 1`) numeric fields without producing `NaN` or negative costs. |

### `tests/intake.test.ts`

Unit tests for `parseAndValidateIntakePayload`, `IntakeRequestSchema`, `checkRateLimit`, `reserveDailySpend`, and `reconcileDailySpend` (`src/lib/intake/`).

| # | Test Case | What It Covers |
|---|-----------|----------------|
| 1 | `parses valid multi-line LLM JSON output and deduplicates inferredFields` | Verifies valid multi-line extraction (support bot + nightly tagging job) and deduplication of `inferredFields` badges. |
| 2 | `strips optional markdown json code fences before validating` | Confirms optional ```` ```json ... ``` ```` wrappers around valid JSON are stripped cleanly before parsing. |
| 3 | `rejects unknown hallucinated modelId values with schema_mismatch` | Confirms hallucinated/unknown model IDs fail strict Zod enum validation instead of silently coercing. |
| 4 | `rejects malformed JSON and empty LLM output cleanly` | Verifies `empty_output` and `invalid_json` fallback error codes with user-facing messages. |
| 5 | `rejects out-of-range numeric fields and enforces request length cap` | Verifies rejection of `repeatedPrefixShare > 1` and enforces `INTAKE_MIN_INPUT_LENGTH` / `INTAKE_MAX_INPUT_LENGTH`. |
| 6 | `enforces per-IP sliding-window rate limits` | Verifies requests 1–10 succeed, request 11 is blocked with `retryAfterSeconds > 0`, and other IPs remain unaffected. |
| 7 | `enforces hard $5/day spend cap with reservation and reconciliation` | Verifies atomic pre-call spend reservation, blocking past `$5.00/UTC day`, reconciling actual cost downward, and UTC midnight reset. |
| 8 | `ignores cross-midnight spend reconciliation from a previous UTC day and escapes closing delimiter tags` | Verifies late refunds from a prior UTC day do not reduce the new day's spend budget, confirms edge IP header precedence (`cf-connecting-ip`, rightmost `x-forwarded-for`), and verifies `</user_workload>` tag escaping. |

### `tests/reports.test.ts`

Unit & route-handler tests for `POST /api/reports`, `GET /api/reports/[id]`, `CreateReportRequestSchema`, `toPublicReport`, `isValidReportId`, `saveReport`/`getPublicReportById`, and `sendReportEmail` (`src/lib/reports/`).

| # | Test Case | What It Covers |
|---|-----------|----------------|
| 1 | `recomputes portfolio savings server-side and ignores spoofed client totals` | Submits spoofed `monthlySavings`/`annualSavings` to `POST /api/reports` and proves persisted savings match `calculatePortfolio(lines)` recomputed server-side. |
| 2 | `strictly strips email, companyName, role, and spend band in toPublicReport and GET /api/reports/[id]` | Verifies neither `toPublicReport()` nor `GET /api/reports/[id]` ever exposes private lead-capture fields (`email`, `companyName`, `role`, `monthlySpendBand`). |
| 3 | `rejects invalid request payloads and oversized Content-Length headers` | Confirms empty `lines`, invalid emails, hallucinated `modelId`s fail strict Zod validation and payloads exceeding 16 KB return `413`. |
| 4 | `saves, reads, and returns null/404 for missing reports` | Verifies round-trip persistence via the in-memory store fallback and clean `null`/`404` responses for unknown IDs. |
| 5 | `validates report ID format strictly and rejects traversal/short IDs with 404` | Tests `isValidReportId` against valid URL-safe IDs, short IDs, overly long IDs, spaces, and path-traversal attempts. |
| 6 | `returns email_not_configured cleanly when Resend environment variables are absent` | Verifies `sendReportEmail()` degrades cleanly with `{ sent: false, reason: 'email_not_configured' }` without throwing or leaking secrets. |

### `tests/csv-import.test.ts`

Unit tests for the zero-dependency RFC-4180 usage CSV importer `parseUsageCsv` and `SAMPLE_USAGE_CSV` (`src/lib/import/`).

| # | Test Case | What It Covers |
|---|-----------|----------------|
| 1 | `parses OpenAI-style usage CSV and aggregates multiple rows by legacy model alias` | Verifies OpenAI header mapping (`num_model_requests`, `n_context_tokens_total`, `n_generated_tokens_total`, `n_cached_context_tokens_total`), aggregation across dated rows, legacy alias mapping (`gpt-4o` → `gpt-6.3-astra`), and cached prefix share computation. |
| 2 | `parses Anthropic-style usage CSV with cached token columns` | Verifies Anthropic header mapping (`requests`, `input_tokens`, `output_tokens`, `cache_read_input_tokens`) across multiple models (`claude-sonnet-5-5`, `claude-haiku-5-5`). |
| 3 | `handles quoted commas, escaped quotes, and skips unknown or invalid rows` | Verifies RFC-4180 quoted field parsing with embedded commas/escaped quotes, skips unknown models and non-numeric rows cleanly, and reports `skippedRows` in `mappedNote`. |
| 4 | `fails gracefully on empty, header-only, or missing-column CSVs` | Confirms empty strings, header-only exports, and unrecognized schemas return `{ ok: false, error }` without throwing. |
| 5 | `rejects oversized CSV files and files exceeding the row limit` | Enforces the `512 KB` file size cap and `10,000` row limit with clear user-facing errors. |
| 6 | `parses the built-in SAMPLE_USAGE_CSV cleanly into 3 workload lines` | Confirms the sample CSV bundled for one-click demos parses with `skippedRows = 0` into 3 workload lines. |

### `tests/spot-check.test.ts`

Unit & route-handler tests for `POST /api/spot-check`, `SpotCheckRequestSchema`, and `checkSpotCheckRateLimit` (`src/lib/spot-check/`).

| # | Test Case | What It Covers |
|---|-----------|----------------|
| 1 | `validates prompt length bounds and rejects unknown model IDs` | Enforces `10–600` character prompt limits and rejects hallucinated/unknown `currentModelId` values via strict Zod enum validation. |
| 2 | `enforces tight 3-request per-IP sliding-window rate limits` | Verifies requests 1–3 succeed, request 4 returns `allowed: false` with `retryAfterSeconds > 0`, and other IPs remain unaffected. |
| 3 | `rejects oversized payloads with HTTP 413 before parsing JSON` | Confirms payloads exceeding `4 KB` (`SPOT_CHECK_MAX_BODY_BYTES`) return `413` before `JSON.parse`. |
| 4 | `returns graceful 503 ai_unavailable when API keys are absent without consuming rate limits` | Confirms 4 consecutive unconfigured requests return `503 ai_unavailable` with `fallback: true` and never charge the per-IP rate-limit bucket. |
