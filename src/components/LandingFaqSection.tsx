const FAQS: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'Is my data stored?',
    answer:
      'Workload drafts are saved only in your browser localStorage (tokentrim:workload:v1) until you choose to save or share a report. When you save a report, email, company, role, and spend band are stored privately for lead/report delivery only—public /r/[id] links and dynamic Open Graph images strip all PII and show only models, volumes, and savings.',
  },
  {
    question: 'How accurate is this?',
    answer:
      'All cost math runs in 100% deterministic TypeScript against published per-1M-token rates cited in PRICING_SOURCES.md (last checked 2026-12-18). Levers apply sequentially without double-counting: downgrade → caching → batch → routing → Meterline 20% committed capacity. Actual bills can vary by cache-hit ratio, exact prompt tokenization, and task quality thresholds.',
  },
  {
    question: 'Do I need an account or API key to use TokenTrim?',
    answer:
      'No login or API key is required. Both the manual workload form and the OpenAI/Anthropic Usage CSV importer run completely in your browser. Optional AI shortcuts (plain-English intake and Live Spot-Check) degrade gracefully when server API keys are turned off.',
  },
  {
    question: 'Why does TokenTrim show model trade-offs instead of just the cheapest model?',
    answer:
      'Across our real user conversations, engineers told us saving money is worthless if a cheaper model introduces silent regressions or broken edge cases. Every Top-3 table displays quality tiers (Frontier, Strong, Fast) and concrete trade-off notes alongside dollar savings.',
  },
  {
    question: 'What happens if my setup is already efficient?',
    answer:
      'If projected savings are under $50/month, TokenTrim says so honestly instead of inventing inflated numbers, and offers a price-drop notification signup for your stack.',
  },
];

export function LandingFaqSection() {
  return (
    <section
      aria-labelledby="faq-heading"
      className="mt-14 border-t border-slate-800 pt-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
            Privacy &amp; Methodology
          </p>
          <h2
            id="faq-heading"
            className="mt-1 text-2xl font-semibold tracking-tight text-white"
          >
            Frequently asked questions
          </h2>
        </div>
        <p className="max-w-md text-xs text-slate-400">
          Zero login required. No private prompts stored. Optional AI endpoints
          are rate-limited and capped at a hard $5/UTC day spend limit.
        </p>
      </div>

      <div className="mt-6 space-y-3">
        {FAQS.map((item) => (
          <details
            key={item.question}
            className="group rounded-xl border border-slate-800 bg-slate-900/60 px-5 py-4 transition open:border-slate-700"
          >
            <summary className="cursor-pointer list-none text-sm font-semibold text-white marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
              <div className="flex items-center justify-between gap-4">
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className="text-slate-400 transition group-open:rotate-45 group-open:text-emerald-400"
                >
                  +
                </span>
              </div>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {item.answer}
            </p>
          </details>
        ))}
      </div>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-400">
        <span>
          TokenTrim by <strong className="text-slate-200">Meterline</strong> —
          Deterministic LLM Cost Optimizer
        </span>
        <span>
          Pricing verified via official provider pages · Fictional company
          created for Round 1 product assignment
        </span>
      </footer>
    </section>
  );
}
