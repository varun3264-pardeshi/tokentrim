# TokenTrim Landing Page Copy

Production-ready landing copy for **TokenTrim (by Meterline)**, written to match the shipped architecture and strict honesty standards.

---

## 1. Hero Section

### Headline *(8 words — limit: 10)*
> **Cut LLM API spend with verified, deterministic math.**

### Subheadline *(22 words — limit: 25)*
> Enter your workloads manually or in plain English to model downgrades, caching, batching, and routing across 18 verified models from 6 providers.

---

## 2. Call-to-Action Copy

- **Primary CTA:** `Calculate my savings`
- **Secondary CTA:** `Try plain-English intake` *(loads the editable example description into the intake box)*
- **No-login trust note:** `No signup, no API key, and no credit card required. All cost math runs locally in your browser.`

---

## 3. Social Proof Block *(Mocked / Illustrative)*

> **Transparency note:** The quotes and figures below are **mocked / illustrative** placeholder entries created for layout review during the MVP build. They are **not** real customer testimonials or audited case studies and must be replaced with verified customer quotes before public launch.

- **Illustrative Quote 1** *(Mocked / illustrative)*
  > "We thought switching providers was our only lever. TokenTrim showed that prompt caching plus nightly batching cut our bill more than migrating away from our flagship model."
  > — *Jordan Reyes, Staff Engineer at Northstar Support (mocked persona)*

- **Illustrative Quote 2** *(Mocked / illustrative)*
  > "Seeing every inferred assumption flagged before any math ran made it easy to share the estimate with finance without hand-waving the numbers."
  > — *Priya Nair, Head of Platform at Ledgerflow (mocked persona)*

- **Illustrative Quote 3** *(Mocked / illustrative)*
  > "Our extraction pipeline was already cheap. I appreciated that the tool told us straight up instead of inventing fake savings."
  > — *Samir Patel, Founder at Fieldnote Labs (mocked persona)*

- **Illustrative Stat Strip** *(Mocked / illustrative — replace with live analytics post-launch)*
  - `18` verified models modeled across `6` providers *(real catalog count)*
  - `5` sequential, non-double-counting cost levers *(real engine count)*
  - `~$X/mo` median modeled savings *(mocked placeholder — do not publish until computed from real traffic)*

---

## 4. Frequently Asked Questions (5 Questions)

### 1. Is my data stored?
By default, **no**. Your workload drafts are saved only in your browser's `localStorage` (`tokentrim:workload:v1`) so you do not lose edits on refresh, and you can reset them anytime. All cost calculations execute locally in your browser using deterministic TypeScript. The only server call is the optional plain-English intake endpoint (`POST /api/intake`), which forwards your text (capped at 2,000 characters) solely to parse it into structured fields, applies a per-IP sliding-window rate limit (10 requests per 15 minutes) and a hard `$5.00 / UTC day` spend cap, and returns structured JSON. TokenTrim does **not** persist your raw prompt or workload lines to a server database during MVP calculation. *(When you explicitly choose to save/share a report or submit a Meterline inquiry in later releases, only the fields you opt to submit are stored.)*

### 2. How accurate is this?
TokenTrim is an engineering estimate grounded in **official public per-1M-token pricing pages** checked on **2026-12-18** and documented line by line in `PRICING_SOURCES.md` (covering OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI). Every calculation runs through a strict sequential waterfall (`downgrade` → `caching` → `batch` → `routing` → `committedCapacity`) inside a deterministic TypeScript engine (`src/lib/cost-engine/`), so savings are never double-counted — caching and batch discounts are applied to the *recommended* model, not the replaced one. Actual production bills can still vary because of long-context surcharges, tool-use retries, cache TTL expirations, or negotiated enterprise rates.

### 3. Does TokenTrim use an LLM to calculate my costs?
No. An LLM is used in **only one optional place**: converting a plain-English workload description into structured JSON fields via `POST /api/intake`, protected by strict Zod schema validation, dynamic catalog-ID injection, a 10-second timeout, per-IP rate limiting, and a hard `$5/day` spend cap. Any field the parser had to estimate is flagged with an `Inferred` badge for you to review and edit. If AI intake is disabled, unavailable, or rate-limited, TokenTrim gracefully falls back to the manual form — and every cost figure, model ranking, and chart is 100% deterministic TypeScript.

### 4. Which providers and models are included?
TokenTrim models **18 models across 6 providers** — a flagship, mid-tier, and small/cost-floor option for each: **OpenAI** (GPT-6.3 Astra, GPT-6.2 Sol, GPT-6 Luna), **Anthropic** (Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5), **Google Gemini** (Gemini 4 Carbon, Gemini 4 Hydrogen, Gemini 2.5 Flash-Lite), **Mistral** (Mistral Large 4, Mistral Small 4, Ministral 3 3B), **DeepSeek** (DeepSeek-V4-Pro, DeepSeek-V4.1-Flash, DeepSeek-V4.1-Flash Off-Peak), and **Together AI** (Llama 4 Maverick 17B-128E FP8, Llama 4 Scout 17B-16E FP8, Llama 3.1 8B Instruct Turbo). Quality tier placements (`frontier`, `strong`, `fast`) per task type are documented in `MODEL_TIERS.md`.

### 5. Why doesn't TokenTrim recommend downgrading every workload?
Because cheap mistakes cost more than tokens. When you mark a workload as **Must stay frontier**, TokenTrim keeps it in the `frontier` tier for that task type and looks for savings from prompt caching, asynchronous batching, or comparable frontier pricing instead of forcing a quality drop. Likewise, if your total estimated spend is already under `$50/mo`, TokenTrim tells you honestly that your setup is already efficient and offers a price-drop alert placeholder rather than inventing savings. The optional 20% Meterline committed-capacity discount is also surfaced transparently as a separate final lever and highlighted only when it meaningfully applies (`>= $1,000/mo` current spend).
