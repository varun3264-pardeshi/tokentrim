import { LandingFaqSection } from '@/components/LandingFaqSection';
import { WorkloadCalculator } from '@/components/WorkloadCalculator';

export default function HomePage() {
  return (
    <main className="relative mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Minimal Credex Top Nav Pill */}
      <nav
        aria-label="Primary"
        className="credex-fade-up mb-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E4DC] bg-white px-5 py-3 shadow-[0_6px_24px_-12px_rgba(20,107,80,0.12)]"
      >
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="credex-orb inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
          >
            C
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-[#202522]">
              Credex <span className="font-medium text-[#8A918B]">· TokenTrim</span>
            </span>
            <span className="block text-[11px] font-medium text-[#20A477]">
              AI Cost Intelligence
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium">
          <a
            href="#intake-heading"
            className="rounded-full bg-[#146B50] px-4 py-2 text-white shadow-sm transition hover:bg-[#0F523D]"
          >
            Calculator
          </a>
          <a
            href="#faq-heading"
            className="rounded-full border border-[#E6E4DC] bg-[#F8F7F2] px-4 py-2 text-[#202522] transition hover:border-[#20A477]/40 hover:bg-[#E6F6F0]"
          >
            FAQ
          </a>
        </div>
      </nav>

      {/* Clean Minimal Hero with Floating AI Orb */}
      <header className="credex-fade-up-delay mb-10 grid items-center gap-6 rounded-3xl border border-[#E6E4DC] bg-white p-6 shadow-[0_14px_40px_-18px_rgba(20,107,80,0.16)] sm:grid-cols-[1fr_auto] sm:p-10">
        <div>
          <span className="credex-pill-shimmer inline-flex items-center gap-2 rounded-full border border-[#20A477]/30 px-3.5 py-1 text-xs font-semibold text-[#146B50]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[#20A477]"
            />
            Minimal · AI-Powered · Zero Login
          </span>

          <h1 className="mt-4 text-[clamp(2rem,4.4vw,3.15rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#202522]">
            Spend less on AI.{' '}
            <span className="text-[#146B50]">Build more with intelligence.</span>
          </h1>

          <p className="mt-3 max-w-xl text-base leading-relaxed text-[#5C655F]">
            Compare 18 models across 6 providers in seconds—no spreadsheets, no
            double-counting, no guesswork.
          </p>

          <ul className="mt-5 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <li className="rounded-full border border-[#20A477]/30 bg-[#E6F6F0] px-3 py-1 text-[#146B50]">
              18 Models · 6 Providers
            </li>
            <li className="rounded-full border border-[#F2A65A]/50 bg-[#FFF4E8] px-3 py-1 text-[#9A5718]">
              Live Spot-Check &amp; CSV Import
            </li>
          </ul>
        </div>

        {/* Floating AI Assistant Orb inspired by Fynix reference */}
        <div
          aria-hidden="true"
          className="hidden flex-col items-center justify-center rounded-2xl border border-[#E6E4DC] bg-[#F8F7F2] px-8 py-7 sm:flex"
        >
          <div className="credex-orb h-20 w-20 rounded-full" />
          <span className="mt-4 text-xs font-semibold text-[#202522]">
            Deterministic Engine
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-[#20A477]">
            5 Non-Overlapping Levers
          </span>
        </div>
      </header>

      <WorkloadCalculator />

      <LandingFaqSection />
    </main>
  );
}
