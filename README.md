# TokenTrim (by Meterline)

TokenTrim is a deterministic LLM API cost optimizer built for engineering teams spending `$3k–$40k+/month` across OpenAI, Anthropic, Google Gemini, DeepSeek, Mistral, and Together AI. Users can describe their workloads in plain English (with strict Zod validation and honest inferred-field markers) or enter them manually, then receive a non-double-counting 5-lever optimization waterfall (`downgrade` → `caching` → `batch` → `routing` → `committedCapacity`) with transparent quality tiers, trade-off notes, and a PII-stripped shareable report link (`/r/[id]`).

## Live Deployed URL & Screenshots

- **Live Deployed URL:** https://tokentrim-psi-seven.vercel.app
- **Demo Video:** `[Upload the unzipped .mp4 from Recording 2026-12-23 163558.zip to YouTube Unlisted / Loom / Google Drive and paste the public link here]`

### Live Application Screenshots (`tokentrim-psi-seven.vercel.app`)

#### 1. Landing Dashboard & Deterministic Engine Hero
![TokenTrim Hero Dashboard](docs/screenshots/01-hero-dashboard.jpg)

#### 2. Live Plain-English AI Intake (`POST /api/intake` with Gemini)
![TokenTrim Live AI Intake](docs/screenshots/02-ai-intake-live.jpg)

#### 3. 12-Month Cumulative Spend Forecast & Savings Mix Donut
![TokenTrim Advanced Charts](docs/screenshots/03-advanced-charts.jpg)

#### 4. Bonus Live Spot-Check Side-by-Side Comparison (`POST /api/spot-check`)
![TokenTrim Live Spot-Check](docs/screenshots/04-live-spot-check.jpg)

## Quick Start

### 1. Install dependencies

```bash
npm install
```

*(On Windows PowerShell where script execution policy blocks `npm.ps1`, use `npm.cmd`.)*

### 2. Run locally

```bash
npm run dev
```

Open `http://localhost:3000`. The calculator works **100% deterministically with zero API keys**; AI plain-English intake, Supabase persistence, and Resend transactional emails all degrade cleanly when unconfigured.

### 3. Verify (type-check, lint, unit tests)

```bash
npm run type-check
npm run lint
npm test
```

### 4. Deploy on Vercel

1. Push the repository to GitHub and import it into Vercel (Framework Preset: **Next.js**).
2. Add the optional environment variables from the table below in **Project Settings → Environment Variables**.
3. Deploy — `next build` serves both static pages and Node.js App Router API routes (`/api/intake`, `/api/reports`, `/api/reports/[id]`, `/api/spot-check`, `/r/[id]`, and `/r/[id]/opengraph-image`).

## Environment Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Optional | — | Enables plain-English intake (`gemini-2.5-flash`) & Live Spot-Check via Google Gemini (`GOOGLE_API_KEY` alias also supported). |
| `OPENAI_API_KEY` | Optional | — | Enables plain-English intake parsing via OpenAI (`POST /api/intake`). |
| `ANTHROPIC_API_KEY` | Optional | — | Fallback AI intake provider when `OPENAI_API_KEY` is unset. |
| `INTAKE_MODEL` | Optional | `gpt-4o-mini` / `claude-3-5-haiku-latest` | Overrides the parser model; unpriced overrides fall back to conservative `$5/$25` per 1M spend tracking. |
| `DISABLE_AI_INTAKE` | Optional | `false` | Set to `true` to force manual-only mode (`503 ai_unavailable`) without consuming rate-limit buckets. |
| `TRUST_CLOUDFLARE_HEADERS` | Optional | `false` | Set to `true` only when deployed behind Cloudflare so `cf-connecting-ip` is trusted for rate limiting. |
| `SUPABASE_URL` | Optional | — | Supabase project URL for persistent report storage (`src/lib/reports/store.ts`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | — | Server-only service role key used exclusively in Node.js API routes (never exposed to clients). |
| `SUPABASE_REPORTS_TABLE` | Optional | `tokentrim_reports` | Table name validated against `/^[A-Za-z0-9_]+$/` before interpolating into REST URLs. |
| `RESEND_API_KEY` | Optional | — | Enables transactional report emails via Resend REST API (`src/lib/reports/email.ts`). |
| `RESEND_FROM_EMAIL` | Optional | — | Verified sender address required alongside `RESEND_API_KEY`. |
| `NEXT_PUBLIC_SITE_URL` | Optional | Vercel URL / `localhost` | Trusted canonical base URL for emailed `/r/[id]` share links (prevents `Host`-header spoofing). |

### Optional Supabase Table Schema (60-second setup)

Run this SQL in the Supabase SQL Editor when enabling durable multi-instance storage for `POST /api/reports` and `/r/[id]`:

```sql
create table if not exists public.tokentrim_reports (
  id text primary key,
  created_at timestamptz not null default now(),
  cta_intent text not null,
  monthly_spend_band text,
  portfolio jsonb not null,
  email text,
  company_name text,
  role text
);

alter table public.tokentrim_reports enable row level security;
```

*(With RLS enabled and no public policies, only the server-side `SUPABASE_SERVICE_ROLE_KEY` can read or write rows — keeping `email`, `company_name`, and `role` private.)*

## Decisions (5 Key Trade-Offs)

1. **Deterministic TypeScript cost engine vs. LLM math:** LLMs are used *only* to parse plain-English descriptions into structured JSON (`POST /api/intake`). All savings math runs in pure TypeScript (`src/lib/cost-engine/calculate.ts`) with strict sequential ordering (`downgrade` → `caching` → `batch` → `routing` → `committedCapacity`) and Vitest invariants so numbers never drift, hallucinate, or double-count.
2. **Together AI over Groq for the 6th provider:** Groq moved public Llama production pricing behind Enterprise Contact Sales, making verifiable per-token math impossible for a transparent tool. Switching to Together AI gave us public, cited rates for Llama 4 Maverick, Llama 4 Scout, and Llama 3.1 8B Turbo in `PRICING_SOURCES.md`.
3. **Strict Zod rejection of unknown `modelId` values vs. silent coercion:** When an intake LLM hallucinates a model ID or returns an out-of-range share (`> 1`), TokenTrim rejects the payload with `schema_mismatch` and triggers the manual form rather than guessing a fallback model that could be 10–40× off in price.
4. **Supabase REST + `.data/reports.json` fallback vs. hard database boot crash:** Requiring Postgres credentials on startup makes local demos and reviewer testing brittle. Our repository abstraction writes to Supabase REST when configured and falls back cleanly to atomic local file writes (`.data/reports.json`, gitignored) or in-memory storage on read-only filesystems.
5. **Server-side `calculatePortfolio()` recomputation vs. trusting client totals:** On `POST /api/reports`, the server ignores any client-supplied savings figures and recomputes the entire portfolio from raw workload lines. This prevents spoofed `/r/[id]` links and forged Open Graph share cards, while `toPublicReport()` strips `email`, `companyName`, `role`, and `monthlySpendBand` at the read boundary.

## Documentation Map

- `ARCHITECTURE.md` — Mermaid system diagram, data flow, cost/latency guardrails, and 10,000-reports/day scaling plan.
- `BUILD_LOG.md` — Daily engineering log across all 5 distinct commit days.
- `PRICING_SOURCES.md` & `MODEL_TIERS.md` — Cited per-1M-token rates and task quality tier classifications.
- `PROMPTS.md` — Intake system/user prompts, schema constraints, and failure handling.
- `TESTS.md` — Automated Vitest suite index (34 tests) covering cost math, intake guards, report privacy, CSV import, and Live Spot-Check.
- `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `CUSTOMER_CONVERSATIONS.md` — Entrepreneurial strategy and real interview notes.
- `LANDING_COPY.md` — Hero copy, clearly labeled illustrative social proof, and architecture-grounded FAQs.
- `LAUNCH_POST.md` — Ready-to-publish launch drafts (Show HN, 5-tweet X thread, Product Hunt maker comment) plus notes on our **Usage CSV Import** and **Live Spot-Check** bonus features.
- `RETRO.md` — Honest engineering retrospective across bugs, reversals, prompt evolution, AI usage, and self-ratings.
