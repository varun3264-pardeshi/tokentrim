# TokenTrim Model Quality Tiers

This document defines the quality tier (`frontier`, `strong`, `fast`) of all 18 models in TokenTrim across six workload task types (`chat`, `classification_extraction`, `summarisation`, `code_generation`, `rag_qa`, `agentic_multistep`). Every placement matches `taskTiers` in `src/lib/catalog/models.ts` 1-to-1.

> **Scope & Context-Cliff Note:** Pricing paired with these tiers (`PRICING_SOURCES.md`) reflects **standard short-context API tiers** (`<100K–272K` input tokens depending on provider); long-context surcharges apply above those thresholds. DeepSeek off-peak scheduling is modeled under `batchDiscount` for async jobs. All task-level tier placements below are **explicit engineering judgment calls** grounded in the linked public benchmarks and vendor model cards—always run your own evals or Live Spot-Check before switching production traffic.

## Tier Definitions

- **`frontier`**: Top-of-leaderboard capability for high-stakes reasoning, complex code synthesis, nuanced multi-step tool use, and minimal hallucination under ambiguous instructions.
- **`strong`**: High-reliability production workhorse tier that delivers strong accuracy for well-specified prompts, structured outputs, RAG grounding, and routine coding at 2x–10x lower cost than frontier models.
- **`fast`**: Ultra-low-cost, low-latency tier optimized for high-volume classification, extraction, short summarisation, routing, and straightforward Q&A where frontier reasoning is unnecessary.

## Reference Benchmarks & Official Documentation

Placements are anchored to public leaderboards and vendor model cards checked on **2026-12-18**:

1. **LMArena (Chatbot Arena) Text & Coding Leaderboards** — https://lmarena.ai/ (Overall text Elo and Coding pairwise rankings; GPT-6.3 Astra, Gemini 4 Carbon, and Claude Opus 5.5 lead the top tier).
2. **LiveBench 2.0 (December 2026 Release)** — https://livebench.ai/ (Contamination-free evaluation across reasoning, coding, agentic browser/research workflows, and data analysis; GPT-6.3 Astra ~85.0, Claude Opus 5.5 ~82.3, Gemini 4 family ~85+, DeepSeek V4.1 Flash ~70.2).
3. **SWE-bench Verified** — https://www.swebench.com/ (Real-world GitHub issue resolution via agent harnesses; Claude Opus 5.5, GPT-6.3 Astra, Gemini 4 Carbon, and DeepSeek-V4-Pro lead resolution rates).
4. **Provider Model Cards & Positioning Docs**:
   - OpenAI Models & Pricing: https://platform.openai.com/docs/models
   - Anthropic Claude Models Overview: https://docs.anthropic.com/en/docs/about-claude/models/overview
   - Google Gemini Models Documentation: https://ai.google.dev/gemini-api/docs/models
   - Mistral AI Models Documentation: https://docs.mistral.ai/getting-started/models/models_overview/
   - DeepSeek API Models Documentation: https://api-docs.deepseek.com/quick_start/pricing
   - Together AI Serverless Models: https://docs.together.ai/docs/serverless-models

## Task-by-Task Quality Tier Matrix (All 18 Models)

| Model | Provider | Tier Class | `chat` | `classification_extraction` | `summarisation` | `code_generation` | `rag_qa` | `agentic_multistep` |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **GPT-6.3 Astra** | OpenAI | `flagship` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| **GPT-6.2 Sol** | OpenAI | `mid` | `strong` | `frontier` | `frontier` | `strong` | `frontier` | `strong` |
| **GPT-6 Luna** | OpenAI | `small` | `fast` | `strong` | `fast` | `fast` | `fast` | `fast` |
| **Claude Opus 5.5** | Anthropic | `flagship` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| **Claude Sonnet 5.5** | Anthropic | `mid` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `strong` |
| **Claude Haiku 5.5** | Anthropic | `small` | `fast` | `strong` | `strong` | `fast` | `fast` | `fast` |
| **Gemini 4 Carbon** | Google Gemini | `flagship` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| **Gemini 4 Hydrogen** | Google Gemini | `mid` | `strong` | `frontier` | `frontier` | `strong` | `frontier` | `strong` |
| **Gemini 2.5 Flash-Lite** | Google Gemini | `small` | `fast` | `strong` | `fast` | `fast` | `fast` | `fast` |
| **Mistral Large 4** | Mistral | `flagship` | `strong` | `frontier` | `frontier` | `strong` | `frontier` | `strong` |
| **Mistral Small 4** | Mistral | `mid` | `fast` | `strong` | `strong` | `fast` | `strong` | `fast` |
| **Ministral 3 3B** | Mistral | `small` | `fast` | `fast` | `fast` | `fast` | `fast` | `fast` |
| **DeepSeek-V4-Pro** | DeepSeek | `flagship` | `strong` | `frontier` | `frontier` | `frontier` | `strong` | `frontier` |
| **DeepSeek-V4.1-Flash** | DeepSeek | `mid` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| **DeepSeek-V4.1-Flash (Off-Peak)** | DeepSeek | `small` | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` |
| **Llama 4 Maverick (17B-128E FP8)** | Together AI | `flagship` | `strong` | `frontier` | `strong` | `strong` | `strong` | `strong` |
| **Llama 4 Scout (17B-16E FP8)** | Together AI | `mid` | `fast` | `strong` | `strong` | `fast` | `strong` | `fast` |
| **Llama 3.1 8B Instruct Turbo** | Together AI | `small` | `fast` | `fast` | `fast` | `fast` | `fast` | `fast` |

## Evidence & Explicit Judgment Notes

1. **Frontier Flagships (`gpt-6.3-astra`, `claude-opus-5-5`, `gemini-4-carbon`)**: Placed in `frontier` across all six task types based on top-3 standing on LMArena Overall/Coding, LiveBench 2.0 (82–85+ overall), and SWE-bench Verified.
2. **High-Value Frontier Crossovers (`claude-sonnet-5-5`, `deepseek-v4-pro`)**:
   - **Claude Sonnet 5.5** is placed at `frontier` for `chat`, `code_generation`, `summarisation`, `classification_extraction`, and `rag_qa`, and `strong` for `agentic_multistep` (where Opus 5.5 retains a measurable edge on long-horizon planning per Anthropic's model card and LiveBench 2.0).
   - **DeepSeek-V4-Pro** is placed at `frontier` for `code_generation`, `agentic_multistep`, `classification_extraction`, and `summarisation` based on its SWE-bench Verified and reasoning-tier standing, and `strong` for open-ended `chat` and `rag_qa` where proprietary flagships maintain higher LMArena preference scores.
3. **Task Saturation Judgment (`classification_extraction`, `summarisation`, `rag_qa`)**:
   - Structured classification/extraction and grounded summarisation/RAG saturate earlier than open-ended coding or multi-step agent loops. Accordingly, mid-tier models (`gpt-6.2-sol`, `gemini-4-hydrogen`, `mistral-large-4`, `llama-4-maverick-17b-fp8`) are promoted to `frontier` on `classification_extraction` (and most on `summarisation` / `rag_qa`), while small models like `gpt-6-luna`, `claude-haiku-5-5`, and `gemini-2.5-flash-lite` are placed at `strong` on `classification_extraction` (and `claude-haiku-5-5` on `summarisation`).
   - This is an explicit engineering judgment: for schema-constrained extraction, paying $4–$8/1M input tokens rarely improves F1 over a $0.10–$2.00/1M model.
4. **DeepSeek Off-Peak Tier (`deepseek-flash-offpeak`)**:
   - Identical model weights (`DeepSeek-V4.1-Flash-1214`) to `deepseek-flash`, therefore identical quality tiers (`strong` across all tasks). The trade-off is strictly operational (scheduling outside peak UTC hours) rather than model quality.
5. **Open-Weight Small Models (`ministral-3-3b`, `llama-3.1-8b-instruct-turbo`)**:
   - Placed at `fast` across all six tasks. They are ideal for high-throughput routing, simple tagging, and cost-floor baselines, but show noticeably higher error rates on complex schemas, nuanced RAG citations, and multi-file code generation compared to larger MoE or proprietary small models.
