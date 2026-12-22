# Launch Posts — TokenTrim (by Meterline)

Ready-to-publish launch drafts grounded strictly in TokenTrim's verified specs. Replace `https://tokentrim-ldp1zso3p-varun3264-pardeshis-projects.vercel.app` immediately after Vercel deployment.

---

## 1. Show HN Post

**Title:**
> Show HN: TokenTrim – Deterministic LLM API cost calculator (no login, no double-counting)

**Body:**
Hi HN,

Teams spending `$5k–$20k/mo` on OpenAI or Anthropic invoices almost always assume switching providers is their only lever. In practice, **prompt caching + async batching + targeted downgrades** often cut half the bill without touching your hardest coding or agent prompts—yet most cost calculators multiply discounts on top of each other to inflate savings or lock numbers behind a signup form.

I built **TokenTrim** (by Meterline) as a free, no-login calculator that gets the math right:

Live app: https://tokentrim-ldp1zso3p-varun3264-pardeshis-projects.vercel.app

What it does:
- **18 models across 6 providers** (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Together AI) with official public per-1M-token rates cited in `PRICING_SOURCES.md` and task-specific quality tiers (`frontier` / `strong` / `fast`) in `MODEL_TIERS.md`.
- **Strict sequential 5-lever waterfall:** `downgrade` → `caching` → `batch` → `routing` → `committedCapacity`. Caching and batch discounts are calculated on the *recommended* model, never the replaced one, so savings are never double-counted.
- **3 ways to enter workloads:** manual form, **OpenAI/Anthropic Usage CSV Import** (parsed 100% locally in TypeScript, 512 KB / 10,000-row cap), or optional **plain-English AI intake** (`POST /api/intake`) with strict Zod validation, `Inferred` field badges, per-IP rate limiting, and a hard `$5.00/UTC day` spend cap.
- **Honest thresholds & trade-offs:** Every recommendation shows a quality-tier badge and trade-off note. If a workload is marked *Must stay frontier*, it stays frontier. If spend is already under `$50/mo`, it tells you honestly instead of inventing fake savings.
- **Bonus Live Spot-Check:** Developers we talked to told us they won't switch models for a spreadsheet number—they want shadow-mode / side-by-side output verification first. So you can compare a real prompt (`<= 600` chars) side-by-side with latency (`ms`), cost per 1,000 calls, and exact `executedModel` disclosure (gracefully disabled when live keys aren't configured).
- **Shareable `/r/[id]` reports:** Server-recomputed math (clients cannot spoof savings) and strict PII stripping (`email`, `companyName`, `role`, and `monthlySpendBand` never appear on public pages or OG cards).

No login, no API key, and no credit card needed. All cost math runs deterministically in TypeScript (`vitest` verified).

Would love blunt feedback on the tier placements in `MODEL_TIERS.md`, the CSV column mapping, or any provider pricing edge cases I missed.

---

## 2. X / Twitter Launch Thread (5 Tweets)

**Tweet 1/5 (Hook):**
A `$10,000/mo` OpenAI or Anthropic bill rarely needs a risky flagship downgrade.

Most teams are leaving `30–60%` on the table from uncached system prompts and synchronous nightly jobs.

I built **TokenTrim** (free, no login) to model the real math across 18 verified models: https://tokentrim-ldp1zso3p-varun3264-pardeshis-projects.vercel.app 🧵

**Tweet 2/5 (The math):**
We model 5 levers in strict non-double-counting order:

`downgrade` → `caching` → `batch` → `routing` → `committedCapacity`

Caching and batch discounts are applied to the *recommended* model—never the replaced one. Every rate is cited in `PRICING_SOURCES.md` (checked 2026-12-18).

**Tweet 3/5 (Fast input + zero guessing):**
Three ways to load your real workload in under a minute:
• Manual multi-line form (stays in your browser)
• **Usage CSV Import** (drop in an OpenAI or Anthropic export)
• Optional plain-English intake (every assumed field is flagged for review before any math runs)

Zero invented numbers, zero forced signup.

**Tweet 4/5 (Why quality comes first):**
Every developer we talked to said the same thing:
*"Saving 5× on tokens means nothing if I spend extra hours debugging broken outputs."*

So every recommendation surfaces:
• Explicit quality tier (`Frontier` / `Strong` / `Fast`)
• Honest trade-off notes
• **Live Spot-Check** to compare one prompt side-by-side before switching

**Tweet 5/5 (Share + CTA):**
Need to show finance or your CTO?
Generate a **PII-stripped `/r/[id]` shareable report**—recomputed server-side so nobody can spoof savings, with dynamic OG preview cards.

Already under `$50/mo`? We tell you straight up.

Run your estimate (no signup): https://tokentrim-ldp1zso3p-varun3264-pardeshis-projects.vercel.app

---

## 3. Product Hunt Maker Comment

Hey Product Hunt 👋

We built **TokenTrim** (by Meterline) to give engineering leads an honest, zero-login way to answer *"where is our LLM API bill actually going?"*

When we talked to builders about switching to cheaper models, their #1 objection wasn't complexity—it was **trust**. Nobody wants to silently degrade coding accuracy or RAG quality just to chase a discount percentage.

So we made a few strict choices:
- **Zero LLM math:** All cost modeling across 18 models (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Together AI) runs in deterministic TypeScript with non-double-counting sequential levers (`downgrade` → `caching` → `batch` → `routing` → `committedCapacity`).
- **Cited pricing & trade-offs:** Every rate links to official docs (`PRICING_SOURCES.md`), and every Top-3 alternative shows a quality tier badge and trade-off warning.
- **Fast & safe intake:** Paste an OpenAI/Anthropic Usage CSV (parsed locally), enter numbers manually, or try our rate-limited plain-English intake (`$5/day` hard cap, every assumed field flagged as `Inferred`).
- **Side-by-side Live Spot-Check:** Test one real prompt across your current vs. recommended model (when live keys are enabled) with latency and `executedModel` disclosure.
- **No fake savings:** If your spend is already under `$50/mo`, we tell you honestly.

Try it free with no signup, no API key, and no credit card: https://tokentrim-ldp1zso3p-varun3264-pardeshis-projects.vercel.app

I'd love to hear which provider, pricing edge case, or shadow-mode workflow we should add next!
