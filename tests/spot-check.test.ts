import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as spotCheckPost } from '@/app/api/spot-check/route';
import { resetIntakeGuardsForTesting } from '@/lib/intake';
import {
  checkSpotCheckRateLimit,
  resetSpotCheckGuardsForTesting,
  SPOT_CHECK_MAX_PROMPT_LENGTH,
  SPOT_CHECK_RATE_LIMIT_MAX,
  SpotCheckRequestSchema,
} from '@/lib/spot-check';

describe('live spot-check schema, rate limiter & API guards', () => {
  const originalDisable = process.env.DISABLE_AI_INTAKE;
  const originalOpenAi = process.env.OPENAI_API_KEY;
  const originalAnthropic = process.env.ANTHROPIC_API_KEY;

  beforeEach(() => {
    resetSpotCheckGuardsForTesting();
    resetIntakeGuardsForTesting();
    delete process.env.DISABLE_AI_INTAKE;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
  });

  afterEach(() => {
    if (originalDisable === undefined) {
      delete process.env.DISABLE_AI_INTAKE;
    } else {
      process.env.DISABLE_AI_INTAKE = originalDisable;
    }
    if (originalOpenAi === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = originalOpenAi;
    }
    if (originalAnthropic === undefined) {
      delete process.env.ANTHROPIC_API_KEY;
    } else {
      process.env.ANTHROPIC_API_KEY = originalAnthropic;
    }
  });

  it('validates prompt length bounds and rejects unknown model IDs', () => {
    expect(
      SpotCheckRequestSchema.safeParse({
        prompt: 'short',
        currentModelId: 'gpt-6.3-astra',
        recommendedModelId: 'gpt-6-luna',
      }).success,
    ).toBe(false);

    expect(
      SpotCheckRequestSchema.safeParse({
        prompt: 'a'.repeat(SPOT_CHECK_MAX_PROMPT_LENGTH + 1),
        currentModelId: 'gpt-6.3-astra',
        recommendedModelId: 'gpt-6-luna',
      }).success,
    ).toBe(false);

    expect(
      SpotCheckRequestSchema.safeParse({
        prompt: 'Summarize this customer support ticket in 2 bullets.',
        currentModelId: 'fake-model-999',
        recommendedModelId: 'gpt-6-luna',
      }).success,
    ).toBe(false);

    expect(
      SpotCheckRequestSchema.safeParse({
        prompt: 'Summarize this customer support ticket in 2 bullets.',
        currentModelId: 'gpt-6.3-astra',
        recommendedModelId: 'gpt-6-luna',
      }).success,
    ).toBe(true);
  });

  it('enforces tight 3-request per-IP sliding-window rate limits', () => {
    const start = Date.now();
    const ip = '198.51.100.25';

    for (let i = 0; i < SPOT_CHECK_RATE_LIMIT_MAX; i++) {
      expect(checkSpotCheckRateLimit(ip, start + i * 100).allowed).toBe(true);
    }

    const blocked = checkSpotCheckRateLimit(ip, start + 500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Separate IP is unaffected
    expect(checkSpotCheckRateLimit('203.0.113.88', start + 500).allowed).toBe(
      true,
    );
  });

  it('rejects oversized payloads with HTTP 413 before parsing JSON', async () => {
    process.env.OPENAI_API_KEY = 'dummy-key-never-called';
    const oversized = new Request('http://localhost:3000/api/spot-check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'content-length': '5000',
      },
      body: JSON.stringify({
        prompt: 'a'.repeat(5000),
        currentModelId: 'gpt-6.3-astra',
        recommendedModelId: 'gpt-6-luna',
      }),
    });

    const response = await spotCheckPost(oversized);
    expect(response.status).toBe(413);
  });

  it('returns graceful 503 ai_unavailable when API keys are absent without consuming rate limits', async () => {
    for (let i = 0; i < 4; i++) {
      const req = new Request('http://localhost:3000/api/spot-check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-real-ip': '203.0.113.77',
        },
        body: JSON.stringify({
          prompt: 'Draft a concise polite reply to a billing question.',
          currentModelId: 'gpt-6.3-astra',
          recommendedModelId: 'gpt-6-luna',
        }),
      });
      const response = await spotCheckPost(req);
      expect(response.status).toBe(503);
      const body = (await response.json()) as {
        ok: boolean;
        fallback: boolean;
        reason: string;
      };
      expect(body.ok).toBe(false);
      expect(body.fallback).toBe(true);
      expect(body.reason).toBe('ai_unavailable');
    }
  });
});
