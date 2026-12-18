# Build Log — TokenTrim (by Meterline)

## Day 1 — 2026-12-18
**Hours worked:** 3.5
**Shipped today:** Initialized the TokenTrim Next.js 15 + strict TypeScript + Tailwind + Vitest repo with GitHub Actions CI, researched and verified live per-1M-token pricing across 6 providers (18 models: flagship, mid-tier, smallest) in `PRICING_SOURCES.md` and `MODEL_TIERS.md`, and implemented the pure-TypeScript deterministic 5-lever cost engine (`downgrade` → `caching` → `batch` → `routing` → `committedCapacity`) with 10 passing Vitest unit tests including explicit no-double-counting invariants.
**Learned:** Groq transitioned public Llama 3.1/3.3 production pricing to Enterprise Contact Sales, so switching our 6th hosted open-weight provider to Together AI gave us transparent, verifiable public per-token rates for Llama 4 Maverick, Llama 4 Scout, and Llama 3.1 8B Turbo. Also confirmed that enforcing a strict sequential waterfall (computing caching and batch strictly on the recommended model rather than the replaced model) prevents inflated savings claims.
**Stuck on:** Windows PowerShell execution policy blocked `npm.ps1`; resolved cleanly by invoking `npm.cmd` directly while keeping CI Linux-compatible.
**Tomorrow:** Build the multi-line workload input form with `localStorage` persistence, add the plain-English LLM intake endpoint (`POST /api/intake`) with Zod schema validation, inferred-field markers, per-IP rate limiting, hard $5/day spend cap, and graceful manual fallback, plus document prompts in `PROMPTS.md`.
