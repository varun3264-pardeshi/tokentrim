import type { CtaIntent } from './types';

export interface SendReportEmailInput {
  to: string;
  shareUrl: string;
  monthlySavings: number;
  annualSavings: number;
  ctaIntent: CtaIntent;
  companyName?: string | null;
}

export type SendReportEmailResult =
  | { sent: true; reason?: undefined }
  | {
      sent: false;
      reason: 'email_not_configured' | 'invalid_recipient' | 'send_failed';
    };

const EMAIL_TIMEOUT_MS = 8_000;

function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.max(0, value));
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildSubject(ctaIntent: CtaIntent, annualSavings: number): string {
  const annual = formatUsd(annualSavings);
  if (ctaIntent === 'meterline_call') {
    return `Your TokenTrim savings report (${annual}/yr potential) + Meterline follow-up`;
  }
  if (ctaIntent === 'price_drop_alert') {
    return `Price-drop alerts enabled + your TokenTrim snapshot`;
  }
  return `Your TokenTrim savings report (${annual}/yr potential)`;
}

function buildHtml(input: SendReportEmailInput): string {
  const monthly = escapeHtml(formatUsd(input.monthlySavings));
  const annual = escapeHtml(formatUsd(input.annualSavings));
  const safeUrl = /^https?:\/\//i.test(input.shareUrl) ? input.shareUrl : '#';
  const url = escapeHtml(safeUrl);
  const greeting = input.companyName
    ? `Here is the TokenTrim cost optimization report for ${escapeHtml(input.companyName)}.`
    : 'Here is your TokenTrim LLM cost optimization report.';

  return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.5; max-width: 560px;">
  <h2 style="margin: 0 0 12px;">TokenTrim by Meterline</h2>
  <p style="margin: 0 0 16px;">${greeting}</p>
  <p style="margin: 0 0 16px;">
    <strong>Estimated monthly savings:</strong> ${monthly}/mo<br/>
    <strong>Projected annual savings:</strong> ${annual}/yr
  </p>
  <p style="margin: 0 0 20px;">
    <a href="${url}" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">
      Open your shareable report
    </a>
  </p>
  <p style="font-size: 13px; color: #475569; margin: 0;">
    The shared link strips your email address, company name, and role so it is safe to share with your team.
  </p>
</div>`;
}

/**
 * Sends a transactional savings report link via the Resend REST API.
 * Returns `{ sent: false, reason: 'email_not_configured' }` cleanly when
 * `RESEND_API_KEY` or `RESEND_FROM_EMAIL` is missing. Never logs API keys.
 */
export async function sendReportEmail(
  input: SendReportEmailInput,
): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !fromEmail) {
    return { sent: false, reason: 'email_not_configured' };
  }

  const recipient = input.to.trim();
  if (!recipient || !recipient.includes('@') || /[\r\n]/.test(recipient)) {
    return { sent: false, reason: 'invalid_recipient' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), EMAIL_TIMEOUT_MS);

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [recipient],
        subject: buildSubject(input.ctaIntent, input.annualSavings),
        html: buildHtml(input),
      }),
    });

    if (!response.ok) {
      return { sent: false, reason: 'send_failed' };
    }

    return { sent: true };
  } catch {
    return { sent: false, reason: 'send_failed' };
  } finally {
    clearTimeout(timeoutId);
  }
}
