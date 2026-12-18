export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-6 py-16 text-center">
      <span className="mb-3 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium tracking-wide text-emerald-300">
        Meterline
      </span>
      <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
        TokenTrim
      </h1>
      <p className="mt-4 max-w-xl text-base text-slate-400">
        LLM Cost Optimizer — calculate real monthly spend and evaluate concrete
        savings across providers, caching, batching, and model cascading.
      </p>
    </main>
  );
}
