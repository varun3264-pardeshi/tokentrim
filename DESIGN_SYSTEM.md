# Design System Rules — TokenTrim (by Meterline)

Repository-grounded rules for translating Figma designs and UI updates cleanly into TokenTrim's Next.js 15 + Tailwind CSS v4 codebase.

> **Important:** TokenTrim has **no** `tailwind.config.js`, **no** Style Dictionary / token build pipeline, and **no** Storybook workspace. All design tokens are authored directly via Tailwind CSS v4 utility classes and inline hex constants for Recharts and `next/og`.

---

## 1. Token Definitions

### Color Palette (Dark Slate + Semantic Accents)

Global canvas defaults live in `src/app/layout.tsx`:

```tsx
<body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
```

| Role | Token / Class | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Canvas background | `bg-slate-950` | `#020617` | Root page & OG image background |
| Elevated surface | `bg-slate-900` | `#0f172a` | Cards, panels, inputs, form containers |
| Subtle surface / hover | `bg-slate-800` | `#1e293b` | Hover states, table headers, secondary pills |
| Primary border | `border-slate-700` / `border-slate-800` | `#334155` / `#1e293b` | Card frames, dividers, interactive outlines |
| Primary text | `text-white` / `text-slate-100` | `#ffffff` / `#f1f5f9` | Headings, headline metrics, primary values |
| Secondary text | `text-slate-300` | `#cbd5e1` | Body copy, labels, table cells |
| Muted / helper text | `text-slate-400` | `#94a3b8` | Sub-captions, counters, timestamps *(~7.0:1 on `slate-900` — WCAG AA safe)* |
| Brand / primary action | `emerald-400` / `emerald-500` | `#34d399` / `#10b981` | Badges, savings accents, focus rings (`ring-emerald-400`), CTAs |

### Semantic Cost-Lever Chart Tokens (`src/components/ResultsDashboard.tsx`)

Recharts SVG fills and lever badges share the single `LEVER_META` map:

| Sequential Step | Lever Key | Hex | Badge Classes |
| :---: | :--- | :--- | :--- |
| 1 | `downgrade` | `#34d399` (`emerald-400`) | `border-emerald-400/40 bg-emerald-500/15 text-emerald-200` |
| 2 | `caching` | `#38bdf8` (`sky-400`) | `border-sky-400/40 bg-sky-500/15 text-sky-200` |
| 3 | `batch` | `#a78bfa` (`violet-400`) | `border-violet-400/40 bg-violet-500/15 text-violet-200` |
| 4 | `routing` | `#fbbf24` (`amber-400`) | `border-amber-400/40 bg-amber-500/15 text-amber-200` |
| 5 | `committedCapacity` | `#fb923c` (`orange-400`) | `border-orange-400/40 bg-orange-500/15 text-orange-200` |

### Typography, Spacing, Radius & Contrast Rules

- **Font stack:** System UI sans via Tailwind default (`font-sans`, `antialiased`) and `font-mono` for report IDs, model slugs, and numeric readouts. `src/app/r/[id]/opengraph-image.tsx` explicitly sets `fontFamily: 'system-ui, sans-serif'` to avoid external font fetch failures.
- **Heading scale:** Single `<h1>` (`text-3xl sm:text-4xl font-bold tracking-tight text-white`), section `<h2>`, card `<h3>`, compact labels `text-xs font-medium` / `text-sm`.
- **Container & spacing:** `mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8` with `space-y-*` / `gap-4` rhythm.
- **Border radius:** Cards `rounded-2xl` / `rounded-xl`, inputs & buttons `rounded-xl`, badges & status pills `rounded-full`.
- **Focus & accessibility:** Always include `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400`. Never use `text-slate-500` on `bg-slate-900` / `bg-slate-950` for small copy (only ~3.75:1); use `text-slate-400` or brighter to maintain WCAG AA `>= 4.5:1`.

---

## 2. Component Library

All reusable UI components live under `src/components/` as **Client Components** (`'use client'`), composed inside Server Component routes (`src/app/page.tsx` and `src/app/r/[id]/page.tsx`). There is no Storybook or external UI kit (no Radix/shadcn).

| Component | Path | Key Props | Purpose |
| :--- | :--- | :--- | :--- |
| `WorkloadCalculator` | `src/components/WorkloadCalculator.tsx` | None (self-contained) | Multi-line input form (6 providers / 18 models), `localStorage` draft persistence (`tokentrim:workload:v1` validated via `IntakeLineSchema.safeParse`), plain-English AI intake trigger, **Usage CSV Import** (`parseUsageCsv` + `SAMPLE_USAGE_CSV`), and `ResultsDashboard` host. |
| `ResultsDashboard` | `src/components/ResultsDashboard.tsx` | `{ portfolio: PortfolioResult; isPublicView?: boolean }` | Headline spend/savings metrics, responsive Recharts sequential lever bar chart (`h-72 w-full`), per-line breakdown cards, accessible Top-3 options table (`overflow-x-auto`, `<caption className="sr-only">`, `<th scope="col">`), honest `ctaTier` actions, and optional `LiveSpotCheck` (private view only). |
| `SaveReportPanel` | `src/components/SaveReportPanel.tsx` | `{ lines: WorkloadLine[]; ctaIntent: CtaIntent; onClose?: () => void }` | Inline lead-capture & share form submitting to `POST /api/reports`; supports `save_report` \| `meterline_call` \| `price_drop_alert`; normalizes absolute URLs via `resolveDisplayShareUrl()` and surfaces email delivery status. |
| `LiveSpotCheck` | `src/components/LiveSpotCheck.tsx` | `{ lines: WorkloadLineResult[] }` | Side-by-side prompt comparison UI (`10–600` chars) calling `POST /api/spot-check`; displays latency (`ms`), cost per 1k calls, `executedModel` transparency badge, and graceful `503`/`429` fallback banners. Rendered only when `!isPublicView`. |

---

## 3. Frameworks & Libraries (`package.json`)

| Category | Package | Version | Role |
| :--- | :--- | :--- | :--- |
| Framework | `next` | `^15.3.0` | App Router, Server Components, API routes, `next/og` |
| UI Runtime | `react` / `react-dom` | `^19.0.0` | React 19 rendering (async `params` in Next 15) |
| Language | `typescript` | `^5.8.0` | Strict static typing (`"strict": true`, `@/*` path alias) |
| Styling | `tailwindcss` / `@tailwindcss/postcss` | `^4.1.0` | Utility-first CSS v4 engine |
| Icons | `lucide-react` | `^0.511.0` | Tree-shakable stroke icons |
| Charts | `recharts` | `^2.15.3` | Responsive SVG bar chart for 5-lever breakdown |
| Validation | `zod` | `^3.25.0` | Runtime validation for intake, CSV/storage hydration, reports, spot-check |
| Testing | `vitest` | `^3.1.0` | Fast unit & route-handler test runner (`5` suites, `34` tests) |
| Linting | `eslint` / `eslint-config-next` | `^9.0.0` / `^15.3.0` | Next.js + React Hooks + accessibility lint rules |

---

## 4. Asset Management

- **No static `public/` asset pipeline:** TokenTrim ships zero bundled PNG/JPG/SVG hero images or font files.
- **Dynamic Open Graph image:** `src/app/r/[id]/opengraph-image.tsx` renders `1200×630` PNG social cards on demand using `next/og` (`ImageResponse`) with `export const runtime = 'nodejs'` and `export const dynamic = 'force-dynamic'`.
- **Satori layout constraint:** Inside `opengraph-image.tsx`, every container with multiple children must explicitly set `display: 'flex'`, use inline styles only (no Tailwind classes), and avoid external network font/image fetches.
- **No custom CDN config:** `next.config.ts` contains only `{ reactStrictMode: true }`. `metadataBase` in `src/app/layout.tsx` resolves from `NEXT_PUBLIC_SITE_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`, or `http://localhost:3000`.

---

## 5. Icon System

- **Library:** `lucide-react` (`^0.511.0`) — import named icons individually for tree-shaking (e.g., `ArrowRight`, `BarChart3`, `FlaskConical`, `Lock`, `ShieldCheck`, `Sparkles`, `TrendingDown`, `Upload`).
- **Standard sizes:**
  - Inline badge / metadata icons: `h-3.5 w-3.5`
  - Buttons / inline actions: `h-4 w-4`
  - Section headers / feature icons: `h-5 w-5`
- **Accessibility rule:** Always mark decorative icons adjacent to visible text with `aria-hidden="true"`. Icon-only buttons (such as close or delete row) must provide a descriptive `aria-label`.

---

## 6. Styling Approach

- **CSS entry point:** `src/app/globals.css` contains a single line:
  ```css
  @import "tailwindcss";
  ```
- **Component-colocated utilities:** All visual states live inline in JSX `className` strings. No CSS Modules, Styled Components, or runtime CSS-in-JS.
- **Mobile-first responsive layout:** Target `390px` viewports cleanly without horizontal overflow. Use `flex-wrap`, responsive grids (`sm:grid-cols-2`, `lg:grid-cols-4`), and wrap wide comparison tables in `overflow-x-auto`.
- **Live feedback semantics:** Use `role="status"` for non-blocking success/fallback notices and `role="alert"` for validation or API errors.

---

## 7. Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── intake/route.ts          # POST /api/intake (plain-English LLM parser, runtime='nodejs')
│   │   ├── reports/
│   │   │   ├── route.ts             # POST /api/reports (recompute + persist + Resend email)
│   │   │   └── [id]/route.ts        # GET /api/reports/[id] (PII-stripped PublicReport)
│   │   └── spot-check/route.ts      # POST /api/spot-check (bonus side-by-side prompt runner)
│   ├── r/[id]/
│   │   ├── page.tsx                 # Public Server Component report (dynamic='force-dynamic')
│   │   └── opengraph-image.tsx      # Dynamic 1200x630 PNG OG image via next/og
│   ├── globals.css                  # Tailwind v4 entry (@import "tailwindcss")
│   ├── layout.tsx                   # RootLayout, metadataBase, dark-slate body defaults
│   └── page.tsx                     # Main calculator landing route
├── components/
│   ├── LiveSpotCheck.tsx            # Side-by-side prompt testing card (private view only)
│   ├── ResultsDashboard.tsx         # Metrics, Recharts chart, breakdown, Top-3 table, CTAs
│   ├── SaveReportPanel.tsx          # Lead capture & shareable /r/[id] panel
│   └── WorkloadCalculator.tsx       # Input form, AI intake, CSV import, localStorage drafts
└── lib/
    ├── catalog/                     # 6 providers / 18 verified models (types, models, index)
    ├── cost-engine/                 # Pure TS 5-lever deterministic waterfall
    ├── import/                      # Zero-dependency RFC-4180 OpenAI/Anthropic CSV parser
    ├── intake/                      # Zod schema, catalog-injected prompt, rate/spend guards
    ├── reports/                     # Report schemas, PII allowlist, Supabase/file store, Resend
    └── spot-check/                  # Spot-check schemas and separate bounded rate limiter
```

**Conventions for adding new UI:**
1. Keep business logic, pricing math, and validation strictly inside `src/lib/*` (never inside React components).
2. Add `'use client'` only on interactive leaf components; keep route pages Server Components whenever possible.
3. Reuse `formatUsd`, `LEVER_META` colors, `text-slate-400` contrast, and `focus-visible:ring-emerald-400` when extending views.
4. Keep every public route (`/r/[id]` and `opengraph-image.tsx`) free of PII by consuming only `getPublicReportById()`.
