import { NextResponse } from 'next/server';
import {
  buildIntakeUserPrompt,
  checkRateLimit,
  ESTIMATED_MAX_CALL_COST_USD,
  getClientIp,
  INTAKE_SYSTEM_PROMPT,
  INTAKE_TIMEOUT_MS,
  IntakeRequestSchema,
  parseAndValidateIntakePayload,
  reconcileDailySpend,
  reserveDailySpend,
} from '@/lib/intake';

export const runtime = 'nodejs';

interface ProviderCallResult {
  rawText: string;
  actualCostUsd: number;
  provider: 'openai' | 'anthropic' | 'google';
  model: string;
}

const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
const DEFAULT_ANTHROPIC_MODEL = 'claude-3-5-haiku-latest';
const MAX_REQUEST_BODY_BYTES = 8192;

// Conservative token rates for spend tracking on parser models (USD per 1M tokens)
const OPENAI_PARSER_INPUT_PER_1M = 0.15;
const OPENAI_PARSER_OUTPUT_PER_1M = 0.6;
const ANTHROPIC_PARSER_INPUT_PER_1M = 0.8;
const ANTHROPIC_PARSER_OUTPUT_PER_1M = 4.0;
const GEMINI_PARSER_INPUT_PER_1M = 0.3;
const GEMINI_PARSER_OUTPUT_PER_1M = 2.5;

const MODEL_RATES_PER_1M: Record<string, { input: number; output: number }> = {
  'gpt-4o-mini': { input: OPENAI_PARSER_INPUT_PER_1M, output: OPENAI_PARSER_OUTPUT_PER_1M },
  'claude-3-5-haiku-latest': {
    input: ANTHROPIC_PARSER_INPUT_PER_1M,
    output: ANTHROPIC_PARSER_OUTPUT_PER_1M,
  },
  'gemini-2.5-flash': {
    input: GEMINI_PARSER_INPUT_PER_1M,
    output: GEMINI_PARSER_OUTPUT_PER_1M,
  },
  'gemini-2.5-flash-lite': {
    input: 0.1,
    output: 0.4,
  },
};

function getParserRates(
  model: string,
  fallback: { input: number; output: number },
): { input: number; output: number } {
  return (
    MODEL_RATES_PER_1M[model] ?? {
      input: Math.max(fallback.input, 5),
      output: Math.max(fallback.output, 25),
    }
  );
}

async function callOpenAI(
  description: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<ProviderCallResult> {
  const model = process.env.INTAKE_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 1000,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: INTAKE_SYSTEM_PROMPT },
        { role: 'user', content: buildIntakeUserPrompt(description) },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API responded with status ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const rawText = data.choices?.[0]?.message?.content ?? '';
  const inputTokens = data.usage?.prompt_tokens ?? 1200;
  const outputTokens = data.usage?.completion_tokens ?? 400;
  const rates = getParserRates(model, {
    input: OPENAI_PARSER_INPUT_PER_1M,
    output: OPENAI_PARSER_OUTPUT_PER_1M,
  });
  const actualCostUsd =
    (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;

  return { rawText, actualCostUsd, provider: 'openai', model };
}

async function callAnthropic(
  description: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<ProviderCallResult> {
  const model = process.env.INTAKE_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL;
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 1000,
      system: INTAKE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildIntakeUserPrompt(description) }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic API responded with status ${response.status}`);
  }

  const data = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };

  const rawText =
    data.content?.find((block) => block.type === 'text')?.text ?? '';
  const inputTokens = data.usage?.input_tokens ?? 1200;
  const outputTokens = data.usage?.output_tokens ?? 400;
  const rates = getParserRates(model, {
    input: ANTHROPIC_PARSER_INPUT_PER_1M,
    output: ANTHROPIC_PARSER_OUTPUT_PER_1M,
  });
  const actualCostUsd =
    (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;

  return { rawText, actualCostUsd, provider: 'anthropic', model };
}

function cleanEnvKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, '').trim();
  return cleaned || undefined;
}

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
] as const;

async function discoverGeminiModels(
  apiKey: string,
  signal: AbortSignal,
): Promise<string[]> {
  try {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',
      {
        method: 'GET',
        signal,
        headers: { 'x-goog-api-key': apiKey },
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };
    const eligible = (data.models ?? [])
      .filter((m) =>
        m.supportedGenerationMethods?.includes('generateContent'),
      )
      .map((m) => (m.name ?? '').replace(/^models\//, ''))
      .filter(
        (id) =>
          id.startsWith('gemini-') &&
          !id.includes('embedding') &&
          !id.includes('tts') &&
          !id.includes('image') &&
          !id.includes('audio') &&
          !id.includes('veo') &&
          !id.includes('robotics') &&
          !id.includes('computer-use'),
      );
    // Prioritize lite/flash models first (less congested than flagship models), then others
    const flashLite = eligible.filter((id) => id.includes('flash-lite'));
    const flash = eligible.filter(
      (id) => id.includes('flash') && !id.includes('flash-lite'),
    );
    const other = eligible.filter((id) => !id.includes('flash'));
    return Array.from(new Set([...flashLite, ...flash, ...other])).slice(0, 8);
  } catch {
    return [];
  }
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function invokeGeminiModel(
  model: string,
  description: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<
  | { ok: true; result: ProviderCallResult }
  | { ok: false; status: number; errorCode: string }
> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: INTAKE_SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: buildIntakeUserPrompt(description) }],
        },
      ],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    let errorCode = '';
    try {
      const errJson = (await response.json()) as {
        error?: { status?: string };
      };
      errorCode = errJson.error?.status ?? '';
    } catch {
      errorCode = '';
    }
    return { ok: false, status: response.status, errorCode };
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const rawText =
    data.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('') ?? '';
  const inputTokens = data.usageMetadata?.promptTokenCount ?? 1200;
  const outputTokens = data.usageMetadata?.candidatesTokenCount ?? 400;
  const rates = getParserRates(model, {
    input: GEMINI_PARSER_INPUT_PER_1M,
    output: GEMINI_PARSER_OUTPUT_PER_1M,
  });
  const actualCostUsd =
    (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;

  return {
    ok: true,
    result: { rawText, actualCostUsd, provider: 'google', model },
  };
}

async function callGemini(
  description: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<ProviderCallResult> {
  const configuredModel = process.env.INTAKE_MODEL?.trim();
  // Query live models first so we try real, non-retired models on this key right away
  const discovered = await discoverGeminiModels(apiKey, signal);
  const candidates = Array.from(
    new Set([
      ...(configuredModel ? [configuredModel] : []),
      ...discovered,
      ...GEMINI_FALLBACK_MODELS,
    ]),
  ).slice(0, 6);

  let lastStatus = 500;
  let lastErrorCode = '';

  for (const model of candidates) {
    const attempt = await invokeGeminiModel(model, description, apiKey, signal);
    if (attempt.ok) return attempt.result;
    lastStatus = attempt.status;
    lastErrorCode = attempt.errorCode;

    // Stop immediately on auth/key errors (401/403)
    if (attempt.status === 401 || attempt.status === 403) {
      throw new Error(
        `Gemini API status ${attempt.status}${lastErrorCode ? ` (${lastErrorCode})` : ''}`,
      );
    }

    // Brief backoff before trying the next available model on transient 503/429
    if (attempt.status === 503 || attempt.status === 429) {
      await sleepMs(400);
    }
  }

  throw new Error(
    `Gemini API status ${lastStatus}${lastErrorCode ? ` (${lastErrorCode})` : ''}`,
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  // 1. Check whether AI intake is enabled and configured BEFORE consuming rate limits or buffering body
  const aiDisabled = process.env.DISABLE_AI_INTAKE === 'true';
  const rawOpenaiKey = cleanEnvKey(process.env.OPENAI_API_KEY);
  const anthropicKey = cleanEnvKey(process.env.ANTHROPIC_API_KEY);
  // Support GEMINI_API_KEY, GOOGLE_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, or AIza... pasted in OPENAI_API_KEY
  const geminiKey =
    cleanEnvKey(process.env.GEMINI_API_KEY) ||
    cleanEnvKey(process.env.GOOGLE_API_KEY) ||
    cleanEnvKey(process.env.GOOGLE_GENERATIVE_AI_API_KEY) ||
    (rawOpenaiKey?.startsWith('AIza') ? rawOpenaiKey : undefined);
  const openaiKey = rawOpenaiKey?.startsWith('AIza') ? undefined : rawOpenaiKey;

  if (aiDisabled || (!openaiKey && !anthropicKey && !geminiKey)) {
    return NextResponse.json(
      {
        fallback: true,
        reason: 'ai_unavailable',
        message:
          'Plain-English AI intake is currently turned off on this deployment. Fill in your workload lines manually below.',
      },
      { status: 503 },
    );
  }

  // 2. Per-IP rate limit BEFORE buffering request body
  const clientIp = getClientIp(request.headers);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        fallback: true,
        reason: 'rate_limited',
        message: `Too many AI intake requests. Please wait ${rate.retryAfterSeconds}s or enter your workload manually below.`,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      },
    );
  }

  // 3. Reject oversized payloads via Content-Length and buffered UTF-8 byte length before JSON parsing
  const contentLengthHeader = request.headers.get('content-length');
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : Number.NaN;
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
    return NextResponse.json(
      {
        fallback: false,
        reason: 'invalid_request',
        message: 'Request body is too large. Please keep your description concise.',
      },
      { status: 413 },
    );
  }

  let body: unknown;
  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_REQUEST_BODY_BYTES) {
      return NextResponse.json(
        {
          fallback: false,
          reason: 'invalid_request',
          message: 'Request body is too large. Please keep your description concise.',
        },
        { status: 413 },
      );
    }
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        fallback: true,
        reason: 'invalid_request',
        message: 'Invalid JSON request body. Please use the manual form below.',
      },
      { status: 400 },
    );
  }

  const parsedRequest = IntakeRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json(
      {
        fallback: false,
        reason: 'invalid_request',
        message:
          parsedRequest.error.issues[0]?.message ??
          'Please enter a valid workload description.',
      },
      { status: 400 },
    );
  }

  // 4. Hard daily spend cap ($5.00 / UTC day)
  const reservation = reserveDailySpend(ESTIMATED_MAX_CALL_COST_USD);
  if (!reservation.allowed) {
    return NextResponse.json(
      {
        fallback: true,
        reason: 'daily_cap_reached',
        message:
          'Our daily AI parsing budget ($5/day) has been reached. Please enter your workload manually below — the calculator still works 100% without AI.',
        resetAtIso: reservation.resetAtIso,
      },
      { status: 429 },
    );
  }

  // 5. Call provider with strict timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), INTAKE_TIMEOUT_MS);

  let providerResult: ProviderCallResult;
  try {
    providerResult = openaiKey
      ? await callOpenAI(parsedRequest.data.description, openaiKey, controller.signal)
      : geminiKey
        ? await callGemini(parsedRequest.data.description, geminiKey, controller.signal)
        : await callAnthropic(
            parsedRequest.data.description,
            anthropicKey as string,
            controller.signal,
          );
  } catch (err) {
    clearTimeout(timeoutId);
    // Refund reserved spend since the upstream call did not complete
    reconcileDailySpend(ESTIMATED_MAX_CALL_COST_USD, 0, reservation.utcDate);

    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const safeStatusMatch =
      err instanceof Error ? err.message.match(/status (\d{3}(?: \([A-Z_]+\))?)/) : null;
    const statusHint = safeStatusMatch ? ` (${safeStatusMatch[1]})` : '';
    return NextResponse.json(
      {
        fallback: true,
        reason: isTimeout ? 'ai_timeout' : 'ai_error',
        message: isTimeout
          ? 'The AI parser timed out. Please enter your workload manually below.'
          : `Could not reach the AI parser right now${statusHint}. Please enter your workload manually below.`,
      },
      { status: isTimeout ? 504 : 502 },
    );
  } finally {
    clearTimeout(timeoutId);
  }

  // 6. Reconcile actual token spend against reservation
  reconcileDailySpend(
    ESTIMATED_MAX_CALL_COST_USD,
    providerResult.actualCostUsd,
    reservation.utcDate,
  );

  // 7. Strictly validate LLM output against Zod schema
  const validation = parseAndValidateIntakePayload(providerResult.rawText);
  if (!validation.ok) {
    return NextResponse.json(
      {
        fallback: true,
        reason: 'invalid_ai_output',
        message: validation.error,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    data: validation.data,
    meta: {
      provider: providerResult.provider,
      model: providerResult.model,
    },
  });
}
