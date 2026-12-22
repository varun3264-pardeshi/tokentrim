import { LandingFaqSection } from '@/components/LandingFaqSection';
import { WorkloadCalculator } from '@/components/WorkloadCalculator';

export default function HomePage() {
  return (
    <main className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      {/* Premium multi-color top accent rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto mb-10 h-[2px] max-w-3xl rounded-full bg-gradient-to-r from-fuchsia-500/70 via-cyan-400/80 to-amber-400/70"
      />

      <header className="mb-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500/15 via-violet-500/15 to-cyan-500/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-fuchsia-100 shadow-[0_0_28px_rgba(168,85,247,0.22)]">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-gradient-to-tr from-fuchsia-400 via-cyan-300 to-amber-300 shadow-[0_0_10px_#22d3ee]"
          />
          TokenTrim by Meterline
        </div>

        <h1 className="mt-5 max-w-3xl text-[clamp(2rem,4.6vw,3.35rem)] font-bold leading-[1.08] tracking-[-0.03em] text-white">
          Cut LLM API spend with{' '}
          <span className="bg-gradient-to-r from-fuchsia-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
            verified, deterministic math.
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
          Enter your workloads manually, upload a usage CSV, or describe them in
          plain English to model downgrades, caching, batching, and routing
          across 18 verified models from 6 providers.
        </p>

        {/* Multi-color premium trust ribbon */}
        <ul className="mt-6 flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-100">
          <li className="rounded-lg border border-fuchsia-400/35 bg-fuchsia-500/10 px-3 py-1.5">
            <span className="font-mono text-fuchsia-300">18</span> models ·{' '}
            <span className="font-mono text-cyan-300">6</span> providers
          </li>
          <li className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-cyan-100">
            Zero login required
          </li>
          <li className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-emerald-100">
            Non-double-counting waterfall
          </li>
          <li className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-amber-100">
            CSV import &amp; Live Spot-Check
          </li>
        </ul>
      </header>

      <WorkloadCalculator />

      <LandingFaqSection />
    </main>
  );
}
