import {
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  HelpCircle,
  Home,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { LandingFaqSection } from '@/components/LandingFaqSection';
import { WorkloadCalculator } from '@/components/WorkloadCalculator';

const NAV_ITEMS = [
  { label: 'Home', href: '#top', icon: Home, active: true },
  { label: 'AI Intake', href: '#intake-heading', icon: Sparkles, active: false },
  {
    label: 'Cost Calculator',
    href: '#workload-lines-heading',
    icon: Calculator,
    active: false,
  },
  { label: 'FAQ & Privacy', href: '#faq-heading', icon: HelpCircle, active: false },
] as const;

const KPI_CARDS = [
  {
    value: '18',
    label: 'Verified Models',
    icon: Layers,
    ring: 'border-violet-400/35 bg-violet-500/15 text-violet-300',
  },
  {
    value: '6',
    label: 'LLM Providers',
    icon: Cpu,
    ring: 'border-blue-400/35 bg-blue-500/15 text-blue-300',
  },
  {
    value: '5 Levers',
    label: 'Non-Overlapping',
    icon: Zap,
    ring: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300',
  },
  {
    value: 'Zero Login',
    label: 'Private by Default',
    icon: ShieldCheck,
    ring: 'border-indigo-400/35 bg-indigo-500/15 text-indigo-300',
  },
] as const;

export default function HomePage() {
  return (
    <div id="top" className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      {/* Premium Left SaaS Sidebar (Desktop) */}
      <aside
        aria-label="Dashboard navigation"
        className="hidden flex-col justify-between border-r border-violet-500/20 bg-[#050716]/85 px-4 py-6 backdrop-blur-xl lg:sticky lg:top-0 lg:flex lg:h-screen"
      >
        <div>
          {/* Brand Logo */}
          <div className="flex items-center gap-3 px-2">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-purple-600 to-blue-500 text-sm font-bold text-white shadow-[0_0_24px_rgba(139,92,246,0.6)]"
            >
              T
            </span>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-white">
                TokenTrim
              </span>
              <span className="block text-[11px] font-medium text-slate-400">
                AI Cost Intelligence
              </span>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="mt-7 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className={
                    item.active
                      ? 'flex items-center gap-3 rounded-xl border border-violet-400/45 bg-gradient-to-r from-violet-600/35 via-purple-600/25 to-blue-500/20 px-3.5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(139,92,246,0.6)] transition'
                      : 'flex items-center gap-3 rounded-xl border border-transparent px-3.5 py-2.5 text-sm font-medium text-slate-300 transition hover:border-violet-500/25 hover:bg-violet-500/10 hover:text-white'
                  }
                >
                  <Icon className="h-4 w-4 text-violet-300" aria-hidden="true" />
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Operational Status */}
          <div className="mt-8 border-t border-violet-500/15 pt-5 px-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Status
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs font-medium text-slate-200">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]"
              />
              All Systems Operational
            </div>
          </div>
        </div>

        {/* Bottom Provider Coverage Card */}
        <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-950/60 via-[#0d122e] to-blue-950/50 p-4 shadow-[0_0_28px_-10px_rgba(139,92,246,0.45)]">
          <div className="flex items-center justify-between text-xs font-semibold text-white">
            <span className="inline-flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              Meterline Engine
            </span>
            <span className="font-mono text-[11px] text-violet-300">6/6</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            OpenAI · Anthropic · Gemini · Mistral · DeepSeek · Together
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-violet-500 via-purple-400 to-cyan-400" />
          </div>
        </div>
      </aside>

      {/* Main Dashboard Workspace */}
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
        {/* Top Bar */}
        <div className="tt-fade-up mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-violet-500/15 pb-5">
          <div>
            <div className="flex items-center gap-2 lg:hidden">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 text-xs font-bold text-white"
              >
                T
              </span>
              <span className="text-sm font-bold text-white">TokenTrim</span>
            </div>
            <p className="mt-1 text-lg font-bold tracking-tight text-white sm:text-xl">
              TokenTrim by Meterline
            </p>
            <p className="text-xs text-slate-400 sm:text-sm">
              Optimize your LLM costs with AI, data, and deterministic confidence.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="#intake-heading"
              className="rounded-xl border border-violet-500/30 bg-[#0d122e]/90 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
            >
              AI Intake
            </a>
            <a
              href="#workload-lines-heading"
              className="tt-neon-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              Calculator
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Glowing Glassmorphic Hero Banner */}
        <header className="tt-hero-glass tt-fade-up relative mb-6 overflow-hidden rounded-3xl p-6 sm:p-9">
          {/* Top neon border light-streak */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-fuchsia-400/90 to-transparent"
          />

          {/* Sweeping luminous Royal Purple + Electric Blue silk-wave ribbons (exact mockup vibe) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 900 360"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
          >
            <defs>
              <linearGradient id="tt-wave-1" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7c3aed" stopOpacity="0" />
                <stop offset="35%" stopColor="#9333ea" stopOpacity="0.65" />
                <stop offset="70%" stopColor="#3b82f6" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="tt-wave-2" x1="15%" y1="100%" x2="95%" y2="10%">
                <stop offset="0%" stopColor="#c084fc" stopOpacity="0" />
                <stop offset="45%" stopColor="#7c3aed" stopOpacity="0.55" />
                <stop offset="85%" stopColor="#22d3ee" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
              <filter id="tt-wave-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="14" />
              </filter>
            </defs>
            <path
              d="M 240 360 C 420 310, 520 120, 900 10 L 900 120 C 640 200, 540 330, 380 360 Z"
              fill="url(#tt-wave-1)"
              filter="url(#tt-wave-glow)"
            />
            <path
              d="M 320 360 C 500 280, 620 140, 900 55"
              fill="none"
              stroke="url(#tt-wave-2)"
              strokeWidth="4"
            />
            <path
              d="M 270 360 C 460 300, 580 110, 900 18"
              fill="none"
              stroke="url(#tt-wave-1)"
              strokeWidth="2.5"
              opacity="0.9"
            />
          </svg>

          <div className="relative z-10 grid items-center gap-8 md:grid-cols-[1fr_220px]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/40 bg-violet-500/15 px-3.5 py-1 text-xs font-semibold text-violet-200">
                <Zap className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Minimal · AI-Powered · Zero Login
              </span>

              <h1 className="mt-4 text-[clamp(2.1rem,4.6vw,3.35rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-white">
                Spend less{' '}
                <span className="bg-gradient-to-r from-violet-300 via-blue-400 to-cyan-300 bg-clip-text text-transparent">
                  on AI.
                </span>
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Compare 18 models across 6 providers in seconds — no
                spreadsheets, no double-counting, no guesswork.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#workload-lines-heading"
                  className="tt-neon-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  Compare Models
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#intake-heading"
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-[#090d24]/80 px-4 py-2.5 text-sm font-medium text-slate-100 backdrop-blur-md transition hover:border-cyan-400/50 hover:bg-violet-500/15"
                >
                  <FileSpreadsheet className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                  Live Spot-Check &amp; CSV Import
                </a>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  18 Models
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  6 Providers
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  Verified Pricing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  CSV Import
                </span>
              </div>
            </div>

            {/* Floating Glowing 3D Orb Card */}
            <div
              aria-hidden="true"
              className="hidden flex-col items-center justify-center rounded-2xl border border-violet-400/40 bg-gradient-to-b from-violet-500/20 via-indigo-950/60 to-blue-950/60 p-6 text-center backdrop-blur-xl shadow-[0_0_40px_-10px_rgba(139,92,246,0.5)] md:flex"
            >
              <div className="relative flex items-center justify-center py-2">
                <div className="tt-neon-orb h-20 w-20 rounded-full" />
                <div className="tt-orb-ring absolute -bottom-1 h-4 w-24 rounded-full" />
              </div>
              <span className="mt-5 text-sm font-bold text-white">
                Deterministic Engine
              </span>
              <span className="mt-1 text-[11px] font-medium text-cyan-200">
                5 Non-Overlapping Levers
              </span>
            </div>
          </div>
        </header>

        {/* 4 Compact Glass KPI Cards */}
        <div className="tt-fade-up mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex items-center gap-3 rounded-2xl border border-violet-500/25 bg-[#0e1330]/80 p-4 backdrop-blur-xl transition hover:border-cyan-400/45"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${card.ring}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="truncate font-mono text-base font-bold text-white sm:text-lg">
                    {card.value}
                  </div>
                  <div className="truncate text-xs text-slate-400">
                    {card.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <WorkloadCalculator />

        <LandingFaqSection />
      </main>
    </div>
  );
}
