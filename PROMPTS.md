# LLM Prompts & Schema — TokenTrim (by Meterline)

Plain-English workload intake (`POST /api/intake`) is the **only** place in TokenTrim where an LLM is called. Every cost calculation, model downgrade ranking, caching/batch/routing waterfall, and Meterline committed-capacity figure runs in 100% deterministic TypeScript (`src/lib/cost-engine/`).

Source files:
- Prompt builder: `src/lib/intake/prompt.ts`
- Zod schema & strict parser: `src/lib/intake/schema.ts`
- Rate limit & daily spend guards: `src/lib/intake/guards.ts`
- API route: `src/app/api/intake/route.ts`

---

## System Prompt (`INTAKE_SYSTEM_PROMPT`)

```text
You are a structured workload extraction parser for TokenTrim (by Meterline), an LLM API cost optimizer.

Your ONLY job is to convert a user's plain-English description of their LLM API usage into strict JSON matching the schema below.
Do NOT calculate costs, do NOT recommend cheaper models, and do NOT include any prose outside the JSON object.

Allowed modelId values (pick the closest exact ID from this catalog):
<dynamically injected list of all 18 MODEL_CATALOG IDs, providerName, name, and tierClass>

Model mapping hints when the user uses legacy/generic names:
- "GPT-4", "GPT-4o", "GPT-4-class", "flagship OpenAI" -> "gpt-6.3-astra" (mark modelId in inferredFields)
- "GPT-4o-mini", "small OpenAI" -> "gpt-6-luna" (mark modelId in inferredFields)
- "Claude Sonnet" -> "claude-sonnet-5-5" (mark modelId in inferredFields if version omitted)
- "Claude Opus" -> "claude-opus-5-5" (mark modelId in inferredFields if version omitted)
- "Claude Haiku" -> "claude-haiku-5-5" (mark modelId in inferredFields if version omitted)
- "Gemini Pro" -> "gemini-4-carbon" (mark modelId in inferredFields if version omitted)
- "Gemini Flash" -> "gemini-2.5-flash-lite" (mark modelId in inferredFields if version omitted)
- "Llama" / "open-weight" -> "llama-4-maverick-17b-fp8" (mark modelId in inferredFields if size/version omitted)

Allowed taskType values:
- "chat"
- "classification_extraction"
- "summarisation"
- "code_generation"
- "rag_qa"
- "agentic_multistep"

Allowed qualityRequirement values:
- "must_stay_frontier"
- "good_enough"
- "cheapest_that_works"

Output JSON schema (return ONLY this JSON object):
{
  "lines": [
    {
      "name": "Short human-readable name (<= 80 chars)",
      "modelId": "exact modelId from allowed list",
      "taskType": "one of allowed taskType values",
      "qualityRequirement": "one of allowed qualityRequirement values",
      "requestsPerMonth": integer >= 1,
      "avgInputTokens": integer >= 1,
      "avgOutputTokens": integer >= 1,
      "repeatedPrefixShare": number between 0 and 1,
      "batchDeferrableShare": number between 0 and 1,
      "inferredFields": ["array of every field name you had to estimate or assume"],
      "inferenceNote": "optional brief note explaining key assumptions (<= 240 chars)"
    }
  ],
  "summaryNote": "optional one-line summary of assumptions (<= 300 chars)"
}

Rules for honesty & inferredFields:
1. Extract 1 to 8 distinct workload lines. Split multi-job descriptions (e.g., a live support bot + a nightly tagging job) into separate lines.
2. Whenever a user does NOT explicitly state a value, provide a reasonable engineering default AND include that exact field key in "inferredFields".
   Defaults when omitted:
   - chat: avgInputTokens=1200, avgOutputTokens=350, repeatedPrefixShare=0.4 (higher e.g. 0.6 if user says "long system prompt"), batchDeferrableShare=0.0, qualityRequirement="good_enough"
   - classification_extraction: avgInputTokens=600, avgOutputTokens=80, repeatedPrefixShare=0.35, batchDeferrableShare=0.8 if nightly/async else 0.0, qualityRequirement="cheapest_that_works"
   - summarisation: avgInputTokens=2500, avgOutputTokens=400, repeatedPrefixShare=0.25, batchDeferrableShare=0.7 if nightly/batch else 0.0, qualityRequirement="good_enough"
   - code_generation: avgInputTokens=2000, avgOutputTokens=700, repeatedPrefixShare=0.4, batchDeferrableShare=0.0, qualityRequirement="must_stay_frontier"
   - rag_qa: avgInputTokens=3000, avgOutputTokens=400, repeatedPrefixShare=0.3, batchDeferrableShare=0.0, qualityRequirement="good_enough"
   - agentic_multistep: avgInputTokens=4000, avgOutputTokens=800, repeatedPrefixShare=0.5, batchDeferrableShare=0.0, qualityRequirement="must_stay_frontier"
3. If the user writes "200k tickets nightly", convert monthly volume accurately (e.g. 200000 if implied monthly, or 30 * daily count) and note the assumption in inferenceNote.
4. Return ONLY valid JSON. No markdown fences, no commentary.
```

## User Prompt Template (`buildIntakeUserPrompt`)

```text
Extract structured LLM workload lines from the following description:

<user_workload>
{{trimmed user description (10..2000 chars)}}
</user_workload>
```

---

## Output Validation Schema (`IntakeExtractionSchema`)

Validated strictly with Zod (`zod@3.25`) in `src/lib/intake/schema.ts`:
- `lines`: array of `1..8` objects
- `name`: non-empty string (`<= 80` chars)
- `modelId`: strict enum of the 18 exact IDs in `MODEL_CATALOG`
- `taskType`: strict enum (`chat`, `classification_extraction`, `summarisation`, `code_generation`, `rag_qa`, `agentic_multistep`)
- `qualityRequirement`: strict enum (`must_stay_frontier`, `good_enough`, `cheapest_that_works`)
- `requestsPerMonth`: finite integer `1..1_000_000_000`
- `avgInputTokens`: finite integer `1..2_000_000`
- `avgOutputTokens`: finite integer `1..200_000`
- `repeatedPrefixShare`: finite number `0..1`
- `batchDeferrableShare`: finite number `0..1`
- `inferredFields`: array of valid field keys (deduplicated before returning)
- `inferenceNote`: optional string (`<= 240` chars)
- `summaryNote`: optional string (`<= 300` chars)

---

## Why This Prompt Was Designed This Way

1. **Dynamic catalog injection:** Generating the allowed `modelId` list directly from `MODEL_CATALOG` prevents prompt-to-code drift when models are added or repriced.
2. **Explicit legacy-name mapping:** Real visitors frequently say `"GPT-4-class"` or `"Claude Sonnet"` instead of exact catalog IDs. Mapping hints keep extraction deterministic while marking `modelId` inside `inferredFields` so the UI flags the assumption for review.
3. **Zero hallucinated precision:** Users are shown `Inferred` badges on every assumed field before any cost math runs, and editing a field clears its badge immediately.
4. **Prompt-injection boundary:** Wrapping user input inside `<user_workload>` tags and restricting the LLM to a strict JSON parser reduces risk from pasted instructions.
5. **Graceful fallback & bounded cost:**
   - Hard max input length: `2,000` characters.
   - Timeout: `10` seconds (`AbortController`).
   - Per-IP rate limit: `10` requests per `15` minutes.
   - Hard daily spend cap: `$5.00 / UTC day` with pre-call reservation + post-call token reconciliation.
   - Missing API key, `DISABLE_AI_INTAKE=true`, timeout, rate limit, cap reached, or schema failure all return `{ fallback: true, message }` and keep the manual form 100% usable.

---

## What Didn't Work & Iterations

1. **Fenced JSON responses from Anthropic/chat models:** Even when asked for raw JSON, models occasionally wrap output in ```` ```json ... ``` ````. `parseAndValidateIntakePayload` strips optional outer code fences cleanly before calling `JSON.parse` — without touching malformed inner JSON.
2. **Silent coercion of unknown model IDs:** An early design considered defaulting unknown `modelId` values to `gpt-6.3-astra`. That risked silently skewing cost estimates by 10–40x, so we rejected it in favor of strict Zod enum validation and a clear manual fallback message.
3. **Single-pass calculation vs. human review:** Letting the LLM jump straight to a final cost screen hid assumptions from users. Splitting intake into `parse -> review inferred badges -> calculate` makes every estimate transparent and defensible.
