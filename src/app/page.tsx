import { LandingFaqSection } from '@/components/LandingFaqSection';
import { WorkloadCalculator } from '@/components/WorkloadCalculator';

export default function HomePage() {
  return (
    <main className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      {/* Subtle decorative ambient top rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto mb-10 h-px max-w-3xl bg-gradient-to-r from-transparent via-emerald-400/40 to-transparent"
      />

      <header className="mb-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium tracking-wide text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.12)]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]"
          />
          TokenTrim by Meterline
        </div>

        <h1 className="mt-5 max-w-3xl text-[clamp(2rem,4.6vw,3.35rem)] font-bold leading-[1.08] tracking-[-0.03em] text-white">
          Cut LLM API spend with{' '}
          <span className="bg-gradient-to-r from-emerald-300 via-emerald-400 to-sky-300 bg-clip-text text-transparent">
            verified, deterministic math.
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
          Enter your workloads manually, upload a usage CSV, or describe them in
          plain English to model downgrades, caching, batching, and routing
          across 18 verified models from 6 providers.
        </p>

        {/* Compact premium trust ribbon */}
        <ul className="mt-6 flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-300">
          <li className="rounded-lg border border-slate-700/70 bg-slate-900/75 px-3 py-1.5">
            <span className="font-mono text-emerald-300">18</span> models ·{' '}
            <span className="font-mono text-emerald-300">6</span> providers
          </li>
          <li className="rounded-lg border border-slate-700/70 bg-slate-900/75 px-3 py-1.5">
            Zero login required
          </li>
          <li className="rounded-lg border border-slate-700/70 bg-slate-900/75 px-3 py-1.5">
            Non-double-counting waterfall
          </li>
          <li className="rounded-lg border border-slate-700/70 bg-slate-900/75 px-3 py-1.5">
            CSV import &amp; Live Spot-Check
          </li>
        </ul>
      </header>

      <WorkloadCalculator />

      <LandingFaqSection />
    </main>
  );
}
