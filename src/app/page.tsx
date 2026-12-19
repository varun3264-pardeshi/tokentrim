import { WorkloadCalculator } from '@/components/WorkloadCalculator';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="mb-10">
        <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium tracking-wide text-emerald-300">
          TokenTrim by Meterline
        </span>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Stop overpaying for your LLM API bill.
        </h1>
        <p className="mt-2 max-w-2xl text-base text-slate-400">
          Describe your workload or enter it line by line. See what cheaper
          models, prompt caching, batch pricing, routing, and Meterline committed
          capacity can save — with zero login required.
        </p>
      </header>

      <WorkloadCalculator />
    </main>
  );
}
