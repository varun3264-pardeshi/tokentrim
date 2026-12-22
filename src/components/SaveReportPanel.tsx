'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  X,
} from 'lucide-react';
import type { WorkloadLine } from '@/lib/cost-engine';

export type CtaIntent = 'save_report' | 'meterline_call' | 'price_drop_alert';

interface SaveReportPanelProps {
  lines: WorkloadLine[];
  ctaIntent: CtaIntent;
  onClose?: () => void;
}

interface CreateReportResponse {
  ok?: boolean;
  id?: string;
  shareUrl?: string;
  emailSent?: boolean;
  emailReason?: string;
  message?: string;
  error?: string;
}

const SPEND_BAND_OPTIONS = [
  { value: '', label: 'Select monthly LLM spend (optional)' },
  { value: 'under_5k', label: 'Under $5,000 / mo' },
  { value: '5k_25k', label: '$5,000 – $25,000 / mo' },
  { value: '25k_100k', label: '$25,000 – $100,000 / mo' },
  { value: 'over_100k', label: 'Over $100,000 / mo' },
] as const;

const INTENT_COPY: Record<
  CtaIntent,
  {
    title: string;
    subtitle: string;
    submitLabel: string;
    emailRequired: boolean;
    accentButton: string;
  }
> = {
  save_report: {
    title: 'Save & generate a shareable report link',
    subtitle:
      'We recompute your savings server-side and generate a public URL with zero email or company info exposed.',
    submitLabel: 'Create shareable link',
    emailRequired: false,
    accentButton:
      'bg-white text-slate-950 hover:bg-slate-200 focus-visible:ring-sky-400',
  },
  meterline_call: {
    title: 'Request a Meterline committed-capacity review',
    subtitle:
      'Share your work email to save this breakdown and get a sizing follow-up for the 20% committed-capacity discount.',
    submitLabel: 'Save report & request call',
    emailRequired: true,
    accentButton:
      'bg-orange-400 text-slate-950 hover:bg-orange-300 focus-visible:ring-orange-300',
  },
  price_drop_alert: {
    title: 'Get notified when model prices drop for your stack',
    subtitle:
      'We will save your workload snapshot privately and alert you if cheaper eligible models appear.',
    submitLabel: 'Save & enable price-drop alert',
    emailRequired: true,
    accentButton:
      'bg-emerald-400 text-slate-950 hover:bg-emerald-300 focus-visible:ring-emerald-300',
  },
};

function resolveDisplayShareUrl(shareUrl: string): string {
  if (/^https?:\/\//i.test(shareUrl)) {
    return shareUrl;
  }
  return typeof window !== 'undefined'
    ? `${window.location.origin}${shareUrl}`
    : shareUrl;
}

export function SaveReportPanel({
  lines,
  ctaIntent,
  onClose,
}: SaveReportPanelProps) {
  const copy = INTENT_COPY[ctaIntent];

  const [email, setEmail] = useState('');
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    emailInputRef.current?.focus({ preventScroll: true });
  }, []);
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState('');
  const [monthlySpendBand, setMonthlySpendBand] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    id: string;
    shareUrl: string;
    emailSent: boolean;
    emailReason?: string;
    submittedEmail?: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (copy.emailRequired && !trimmedEmail) {
      setError('Please enter a valid work email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines,
          ctaIntent,
          email: trimmedEmail || undefined,
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
        }),
      });

      const payload = (await response.json()) as CreateReportResponse;

      if (!response.ok || !payload.ok || !payload.id || !payload.shareUrl) {
        setError(
          payload.message ??
            payload.error ??
            'Could not save your report right now. Please try again shortly.',
        );
        return;
      }

      setResult({
        id: payload.id,
        shareUrl: payload.shareUrl,
        emailSent: Boolean(payload.emailSent),
        emailReason: payload.emailReason,
        submittedEmail: trimmedEmail || undefined,
      });
    } catch {
      setError('Network error while saving your report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    const fullUrl = resolveDisplayShareUrl(result.shareUrl);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (result) {
    const fullUrl = resolveDisplayShareUrl(result.shareUrl);

    return (
      <div
        role="status"
        className="mt-5 rounded-2xl border border-emerald-400/40 bg-slate-950/90 p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
            <div>
              <h4 className="text-base font-semibold text-white">
                Report saved and ready to share
              </h4>
              <p className="mt-1 text-xs text-slate-300">
                Your email, company, and role are stripped from the public link.
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close save report panel"
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor={`share-url-${result.id}`} className="sr-only">
            Shareable public report URL
          </label>
          <input
            id={`share-url-${result.id}`}
            type="text"
            readOnly
            value={fullUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-slate-100 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy link
              </>
            )}
          </button>
          <Link
            href={result.shareUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Open public report
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
          <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          {result.emailSent && result.submittedEmail ? (
            <span>
              Confirmation email sent to{' '}
              <strong className="font-medium text-white">
                {result.submittedEmail}
              </strong>
              .
            </span>
          ) : result.submittedEmail ? (
            <span>
              Report saved. Email delivery is not enabled in this environment (
              {result.emailReason ?? 'email_not_configured'}), so bookmark or
              copy the link above.
            </span>
          ) : (
            <span>No email provided — copy the link above to share or revisit.</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 rounded-2xl border border-slate-700 bg-slate-950/90 p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-base font-semibold text-white">{copy.title}</h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {copy.subtitle}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save report panel"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="report-email"
            className="block text-xs font-medium text-slate-200"
          >
            Work email{' '}
            {copy.emailRequired ? (
              <span className="text-orange-300">*</span>
            ) : (
              <span className="text-slate-400">(optional)</span>
            )}
          </label>
          <input
            ref={emailInputRef}
            id="report-email"
            type="email"
            required={copy.emailRequired}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-base text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="report-company"
            className="block text-xs font-medium text-slate-200"
          >
            Company <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="report-company"
            type="text"
            autoComplete="organization"
            maxLength={100}
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Your company or project"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-base text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="report-role"
            className="block text-xs font-medium text-slate-200"
          >
            Role <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="report-role"
            type="text"
            autoComplete="organization-title"
            maxLength={80}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Founder, Engineer, PM..."
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-base text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="report-spend-band"
            className="block text-xs font-medium text-slate-200"
          >
            Current monthly LLM spend{' '}
            <span className="text-slate-400">(optional)</span>
          </label>
          <select
            id="report-spend-band"
            value={monthlySpendBand}
            onChange={(e) => setMonthlySpendBand(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
          >
            {SPEND_BAND_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-200"
        >
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-300"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-xl space-y-1 text-xs text-slate-400">
          <p className="inline-flex items-start gap-1.5">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Public <code className="text-slate-200">/r/[id]</code> links show
              workload line names, models, volumes &amp; savings — avoid
              confidential client names. Email &amp; company stay private.
            </span>
          </p>
          <p className="pl-5 text-slate-400">
            No sales call unless you request one.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${copy.accentButton}`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Saving report…
            </>
          ) : (
            copy.submitLabel
          )}
        </button>
      </div>
    </form>
  );
}
