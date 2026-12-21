# TokenTrim Architecture

System architecture for **TokenTrim (by Meterline)** — a deterministic LLM API cost optimizer with optional AI-assisted plain-English intake, server-verified lead capture, and PII-stripped shareable report URLs.

---

## 1. System Diagram

```mermaid
flowchart LR
    Visitor["Visitor (Browser)"]
    UI["Next.js 15 Client UI\nWorkloadCalculator + ResultsDashboard\n(localStorage drafts)"]
    IntakeAPI["POST /api/intake\nBody <= 8192B · Rate limit · $5/day cap"]
    LLM["External LLM Parser\n(OpenAI / Anthropic)\n10s timeout"]
    Zod["Zod Schema Gate\nIntakeExtractionSchema\n(strict catalog IDs)"]
    Engine["Deterministic Cost Engine\nsrc/lib/cost-engine/\n(5-lever sequential waterfall)"]
    ReportsAPI["POST /api/reports\nBody <= 16384B · Rate limit\nRecompute portfolio server-side"]
    Store["Report Store\nSupabase REST (prod)\nor .data/reports.json fallback"]
    Email["Resend REST API\n(optional transactional email)"]
    PublicPage["GET /r/[id]\nServer Component\nPublicReport (PII stripped)"]
    OGImage["/r/[id]/opengraph-image\n1200x630 PNG via next/og"]

    Visitor --> UI
    UI -- "Plain-English text (optional)" --> IntakeAPI
    IntakeAPI -- "Escaped prompt + catalog IDs" --> LLM
    LLM -- "Raw JSON" --> Zod
    Zod -- "Lines + inferredFields" --> UI
    UI -- "Validated lines" --> Engine
    Engine -- "PortfolioResult" --> UI
    UI -- "Save / Share / Book CTA" --> ReportsAPI
    ReportsAPI -- "Authoritative recompute" --> Engine
    ReportsAPI --> Store
    ReportsAPI -- "If email provided" --> Email
    Visitor -- "Shared link" --> PublicPage
    PublicPage --> Store
    PublicPage --> OGImage
```

---

## 2. Data Flow: Plain-English Input to Shareable Report

1. **Draft & Input (`WorkloadCalculator.tsx`)**
   - Visitors either fill in workload lines manually or paste a plain-English description (`10–2,000` characters).
   - Client drafts persist only in browser `localStorage` under `tokentrim:workload:v1`. Every hydrated line is re-validated against `IntakeLineSchema.safeParse()` so stale or corrupted storage never breaks calculation.
2. **Optional Structured Extraction (`POST /api/intake`)**
   - Checks payload size (`Content-Length <= 8,192` bytes, returning `413` before `request.json()`).
   - Checks `DISABLE_AI_INTAKE` and API key availability *before* consuming the caller's rate-limit bucket, returning `{ fallback: true }` cleanly when AI intake is off.
   - Applies per-IP sliding-window rate limiting (`10` requests / `15` minutes) using edge-safe IP extraction (`cf-connecting-ip` → `x-vercel-forwarded-for` → `x-real-ip` → rightmost `x-forwarded-for`).
   - Atomically reserves budget against the `$5.00 / UTC day` cap, wraps user input in `<user_workload>` tags (escaping any closing `</user_workload>` tags), and calls the parser model with a `10s` `AbortController` timeout.
   - Strictly validates JSON output via `IntakeExtractionSchema` (exact 18 `MODEL_CATALOG` IDs, no silent coercion). Any field the model had to estimate is returned in `inferredFields` and highlighted in the UI until edited.
3. **Deterministic Calculation (`src/lib/cost-engine/`)**
   - Runs locally in the browser for instant interactive feedback — **zero LLM involvement**.
   - Evaluates 5 levers in strict non-double-counting sequence: `downgrade` → `caching` → `batch` → `routing` → `committedCapacity`. Caching and batch discounts apply to the *recommended* model, never the replaced model.
4. **Lead Capture & Persistence (`POST /api/reports`)**
   - Enforces `Content-Length <= 16,384` bytes (`413`), per-IP rate limiting, and strict Zod validation (`CreateReportRequestSchema`).
   - **Never trusts client-computed savings**: the server re-runs `calculatePortfolio(lines)` directly before writing.
   - Generates a URL-safe random ID (`crypto.randomBytes(9).toString('base64url')`), persists via `Supabase REST` when `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are configured (or `.data/reports.json` / in-memory fallback locally), and triggers **Resend** email delivery when `email` and `RESEND_API_KEY` are present.
   - Returns `{ ok: true, id, shareUrl, emailSent, emailReason }`.
5. **Public Shareable Report & Social Preview (`/r/[id]`)**
   - `src/app/r/[id]/page.tsx` (Next.js 15 Server Component) validates the ID format (`^[A-Za-z0-9_-]{8,32}$`) and calls `getPublicReportById()`, returning `notFound()` when absent.
   - `toPublicReport()` **strictly strips `email`, `companyName`, and `role`** before rendering `<ResultsDashboard portfolio={report.portfolio} isPublicView />`.
   - `src/app/r/[id]/opengraph-image.tsx` generates a dynamic `1200x630` PNG via `next/og` `ImageResponse` displaying headline monthly/annual savings and workload count with zero PII.

---

## 3. Why We Chose This Stack

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| Framework | **Next.js 15.3 (App Router) + React 19** | Co-locates interactive client calculator, lightweight serverless API routes, Server Component public reports (`/r/[id]`), and native `next/og` image generation in one deployable repo. |
| Language | **TypeScript 5.8 (strict mode)** | Prevents silent numeric/enum drift between the 18-model catalog, the deterministic cost engine, API handlers, and UI components. |
| Styling | **Tailwind CSS v4** | Zero-runtime CSS utilities with fast builds and predictable dark-slate WCAG AA contrast tokens. |
| Validation | **Zod 3.25** | Single source of truth for runtime boundaries: LLM intake JSON, `localStorage` hydration, and `POST /api/reports` payloads. |
| Visualization | **Recharts 2.15** | Responsive, composable React SVG charts with custom accessible tooltips for the sequential lever-contribution breakdown. |
| Testing | **Vitest 3.1** | Fast TypeScript-native unit tests for cost-engine no-double-counting invariants, intake guards/schemas, and report PII stripping/recomputation. |
| Storage & Email | **Supabase REST + Resend REST** | Zero heavy SDK bloat, clean repository abstraction, and graceful local/demo fallbacks when secrets are absent. |

---

## 4. How We Keep LLM Cost and Latency Bounded

1. **Single Optional LLM Boundary**: Only `POST /api/intake` calls an LLM. All pricing math, rankings, charts, and report recomputations are pure deterministic TypeScript.
2. **Strict Input Caps**: Plain-English descriptions are capped at **`2,000` characters**, and request bodies are rejected with HTTP `413` above **`8,192` bytes** before `request.json()` parses the stream.
3. **Hard Timeout**: Every upstream parser call runs under a **`10`-second `AbortController` timeout**; timeouts return a graceful manual fallback instead of hanging serverless workers.
4. **Bounded Per-IP Rate Limiter**: Sliding-window limit of **`10` requests per `15` minutes** per IP. `rateBuckets` enforces `MAX_RATE_BUCKETS = 10_000` with `pruneRateBuckets()` (evicting expired entries, then oldest keys) to prevent memory DoS. Edge-safe IP selection avoids spoofed leftmost `x-forwarded-for` headers.
5. **Hard `$5.00 / UTC day` Spend Cap**: `reserveDailySpend()` atomically reserves `ESTIMATED_MAX_CALL_COST_USD` (`$0.005`) *before* calling the LLM so concurrent requests cannot overshoot the cap. `reconcileDailySpend()` tracks `reservation.utcDate` so requests crossing UTC midnight never corrupt the next day's budget.
6. **Model-Override Cost Guard (`getParserRates`)**: If `INTAKE_MODEL` is overridden via env var to an unlisted model, cost accounting conservatively assumes at least `$5 / $25` per 1M input/output tokens so the daily spend cap cannot be silently undercounted.
7. **Graceful Manual Fallback**: Missing API keys, `DISABLE_AI_INTAKE=true`, timeouts, rate limits, spend-cap exhaustion, or schema failures all return `{ fallback: true, message }` while keeping the manual calculator 100% functional.

---

## 5. What We'd Change to Handle 10,000 Reports / Day

At `10,000` reports/day (~`0.12` avg RPS, bursting to ~`10–30` RPS during launches or social spikes), the MVP's in-memory guards and file fallback would be the first bottlenecks. Production upgrades:

1. **Shared Rate Limits & Spend Ledger (Upstash Redis / Vercel KV)**: Replace process-local `rateBuckets` and `spendState` with atomic Redis Lua scripts / INCR-with-TTL keys so rate limits and the daily spend cap hold accurately across all serverless instances and regions.
2. **Managed Postgres + Connection Pooling (Supabase / Neon + PgBouncer)**: Remove the local `.data/reports.json` fallback in production, index `reports(id)` (PK) and `reports(created_at, cta_intent)` for analytics, and enforce row-level security (RLS) so only server-side service keys read PII columns (`email`, `company_name`, `role`).
3. **Async Transactional Email Queue**: Decouple Resend delivery from the `POST /api/reports` critical path using a lightweight queue (Inngest, QStash, or Trigger.dev) with retries, idempotency keys, and dead-letter alerting so email latency or outages never slow down report creation.
4. **CDN-Cached OG Images & Report Pages**: Set `Cache-Control: public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800` on `/r/[id]/opengraph-image` (reports are immutable after creation) and consider ISR/static caching for `/r/[id]` so viral links do not repeatedly invoke compute.
5. **Automated Pricing Snapshot Pipeline**: Add a scheduled CI job that diffs official provider pricing pages weekly, opens a PR updating `src/lib/catalog/models.ts` and `PRICING_SOURCES.md`, and runs `vitest` before merge — keeping estimates accurate without manual audits.
6. **Observability & Abuse Hardening**: Add structured request logs (without raw prompt PII), daily spend-cap alerts at 50%/80%/100%, and optional Turnstile/bot protection on `POST /api/intake` if automated abuse increases.
