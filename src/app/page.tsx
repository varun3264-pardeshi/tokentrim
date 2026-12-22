import { LandingFaqSection } from '@/components/LandingFaqSection';
import { WorkloadCalculator } from '@/components/WorkloadCalculator';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="mb-10">
        <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium tracking-wide text-emerald-300">
          TokenTrim by Meterline
        </span>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Cut LLM API spend with verified, deterministic math.
        </h1>
        <p className="mt-2 max-w-2xl text-base text-slate-400">
          Enter your workloads manually, upload a usage CSV, or describe them in
          plain English to model downgrades, caching, batching, and routing
          across 18 verified models from 6 providers.
        </p>
      </header>

      <WorkloadCalculator />

      <LandingFaqSection />
    </main>
  );
}
