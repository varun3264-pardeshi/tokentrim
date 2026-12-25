import { describe, expect, it } from 'vitest';
import {
  CSV_MAX_BYTES,
  CSV_MAX_ROWS,
  parseUsageCsv,
  SAMPLE_USAGE_CSV,
} from '@/lib/import';

describe('parseUsageCsv', () => {
  it('parses OpenAI-style usage CSV and aggregates multiple rows by legacy model alias', () => {
    const csv = [
      'date,model,num_model_requests,n_context_tokens_total,n_generated_tokens_total,n_cached_context_tokens_total',
      '2026-12-01,gpt-4o,1000,1200000,300000,600000',
      '2026-12-02,gpt-4o-2024-08-06,3000,3600000,900000,1800000',
    ].join('\n');

    const result = parseUsageCsv(csv);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.skippedRows).toBe(0);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].modelId).toBe('gpt-6.2-sol');
    expect(result.lines[0].requestsPerMonth).toBe(4000);
    expect(result.lines[0].avgInputTokens).toBe(1200);
    expect(result.lines[0].avgOutputTokens).toBe(300);
    expect(result.lines[0].repeatedPrefixShare).toBe(0.5);
    expect(result.mappedNote).toContain('Mapped legacy names');
    expect(result.mappedNote).toContain('GPT-6.2 Sol');
  });

  it('parses Anthropic-style usage CSV with cached token columns', () => {
    const csv = [
      'model,requests,input_tokens,output_tokens,cache_read_input_tokens',
      'claude-3-5-sonnet-20241022,2000,4000000,1000000,1000000',
      'claude-3-5-haiku-20241022,10000,5000000,1000000,0',
    ].join('\n');

    const result = parseUsageCsv(csv);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.skippedRows).toBe(0);
    expect(result.lines).toHaveLength(2);

    const sonnet = result.lines.find((l) => l.modelId === 'claude-sonnet-5-5');
    const haiku = result.lines.find((l) => l.modelId === 'claude-haiku-5-5');

    expect(sonnet).toBeDefined();
    expect(sonnet?.requestsPerMonth).toBe(2000);
    expect(sonnet?.avgInputTokens).toBe(2000);
    expect(sonnet?.avgOutputTokens).toBe(500);
    expect(sonnet?.repeatedPrefixShare).toBe(0.25);

    expect(haiku).toBeDefined();
    expect(haiku?.requestsPerMonth).toBe(10000);
    expect(haiku?.avgInputTokens).toBe(500);
    expect(haiku?.avgOutputTokens).toBe(100);
    expect(haiku?.repeatedPrefixShare).toBe(0);
  });

  it('handles quoted commas, escaped quotes, and skips unknown or invalid rows', () => {
    const csv = [
      'note,model,requests,input_tokens,output_tokens',
      '"Support bot, ""VIP"" tier",gpt-4o-mini,500,250000,50000',
      '"Legacy unknown",totally-unknown-model-99,100,10000,2000',
      '"Bad numeric",gpt-4o,not-a-number,1000,200',
    ].join('\n');

    const result = parseUsageCsv(csv);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.skippedRows).toBe(2);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].modelId).toBe('gpt-6-luna');
    expect(result.lines[0].requestsPerMonth).toBe(500);
    expect(result.mappedNote).toContain('Skipped 2');
  });

  it('fails gracefully on empty, header-only, or missing-column CSVs', () => {
    expect(parseUsageCsv('')).toMatchObject({ ok: false });
    expect(parseUsageCsv('model,input_tokens,output_tokens')).toMatchObject({
      ok: false,
    });
    expect(
      parseUsageCsv('foo,bar,baz\n1,2,3'),
    ).toMatchObject({ ok: false });
  });

  it('rejects oversized CSV files and files exceeding the row limit', () => {
    const oversized =
      'model,input_tokens,output_tokens\n' + 'a'.repeat(CSV_MAX_BYTES + 10);
    const sizeResult = parseUsageCsv(oversized);
    expect(sizeResult.ok).toBe(false);
    if (!sizeResult.ok) {
      expect(sizeResult.error).toContain('512 KB');
    }

    const tooManyRows = [
      'model,input_tokens,output_tokens',
      ...Array.from({ length: CSV_MAX_ROWS + 1 }, () => 'gpt-4o,10,5'),
    ].join('\n');
    const rowResult = parseUsageCsv(tooManyRows);
    expect(rowResult.ok).toBe(false);
    if (!rowResult.ok) {
      expect(rowResult.error).toContain('10,000');
    }
  });

  it('parses the built-in SAMPLE_USAGE_CSV cleanly into 3 workload lines', () => {
    const result = parseUsageCsv(SAMPLE_USAGE_CSV);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.lines).toHaveLength(3);
    expect(result.skippedRows).toBe(0);
  });
});
