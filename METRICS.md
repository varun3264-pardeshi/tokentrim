# Metrics & Instrumentation Plan — TokenTrim (by Meterline)

## North Star Metric

**Qualified Shareable Reports Created per Week (`QSR/week`)** — reports saved via `POST /api/reports` whose server-recomputed current spend is **`>= $1,000/month`** (i.e., `ctaTier === 'meterline_high_value'`).

**Why NOT DAU:** TokenTrim is a **low-frequency, high-intent diagnostic tool**. An engineering lead calculates their LLM bill once a month or quarter, shares `/r/[id]` with their CTO or CFO, and decides whether to book a Meterline call. Optimizing for Daily Active Users would reward superficial tinkering or low-spend curiosity rather than real pipeline value. `QSR/week` directly measures high-spend intent that passed server-side math validation.

## 3 Input Metrics That Drive the North Star

1. **Intake-to-Result Completion Rate (`%`):** Share of visitors who start either manual entry or plain-English intake and reach a valid `ResultsDashboard` calculation. Measures friction and whether inferred-field badges build confidence rather than confusion.
2. **High-Value Mix (`% >= $1,000/mo`):** Share of completed calculations crossing Meterline's `$1,000/mo` threshold. Measures whether our GTM channels attract Seed–Series A production API spenders rather than `$10–$23/mo` hobbyists.
3. **Result-to-Action Conversion (`%`):** Share of high-value results that create a saved `/r/[id]` report, click `Book Meterline call`, or copy/open the share link (including downstream `report_shared_viewed` visits). Measures trust in TokenTrim's recommendations and quality trade-off disclosures.

## What to Instrument First (Exact Event Names)

Ship these 8 privacy-safe events (no raw prompts, emails, or company names in analytics payloads):

1. `calculator_started` (`mode`: `manual` | `ai_intake` | `csv_import`)
2. `intake_parsed` (`status`: `ok` | `fallback`, `line_count`, `inferred_field_count`, `latency_ms`)
3. `inferred_field_edited` (`field_name`)
4. `csv_imported` (`line_count`, `skipped_rows`)
5. `results_viewed` (`cta_tier`, `line_count`, `savings_pct_bucket`, `current_spend_bucket`)
6. `report_saved` (`cta_intent`, `cta_tier`, `email_sent`)
7. `report_share_copied` (`report_id`)
8. `report_shared_viewed` (`report_id`, `source`: `direct` | `og_preview`)

## Explicit Failure Threshold (When to Pivot)

After **60 days** and at least **200 completed calculations**:

- If **`QSR/week < 3`** *OR* **high-value (`>= $1,000/mo`) `report_saved → call booked` conversion `< 4%`**, pause top-of-funnel distribution and pivot.
- Most likely fixes before killing the concept: (1) ship **live shadow-mode / side-by-side prompt spot-checking** (our top signal from `CUSTOMER_CONVERSATIONS.md`), and (2) tighten GTM toward Meterline's existing invoice/renewal channel rather than broad social traffic.
