import { z } from 'zod';
import type { PortfolioResult } from '@/lib/cost-engine';
import {
  InferredFieldKeySchema,
  INTAKE_MAX_LINES,
  QualityRequirementSchema,
  TaskTypeSchema,
  VALID_MODEL_IDS,
} from '@/lib/intake';

export const REPORT_ID_PATTERN = /^[A-Za-z0-9_-]{8,32}$/;
export const REPORT_MAX_BODY_BYTES = 16_384;

export const LeadSpendBandSchema = z.enum([
  'under_5k',
  '5k_25k',
  '25k_100k',
  'over_100k',
]);

export type LeadSpendBand = z.infer<typeof LeadSpendBandSchema>;

export const CtaIntentSchema = z.enum([
  'save_report',
  'meterline_call',
  'price_drop_alert',
]);

export type CtaIntent = z.infer<typeof CtaIntentSchema>;

export const ReportWorkloadLineSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(80),
  modelId: z.enum(VALID_MODEL_IDS),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  requestsPerMonth: z.number().finite().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().finite().int().min(1).max(200_000),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchDeferrableShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(InferredFieldKeySchema).optional(),
  inferenceNote: z.string().trim().max(240).optional(),
});

export type ReportWorkloadLine = z.infer<typeof ReportWorkloadLineSchema>;

export const CreateReportRequestSchema = z.object({
  lines: z
    .array(ReportWorkloadLineSchema)
    .min(1, 'At least one workload line is required to save a report.')
    .max(
      INTAKE_MAX_LINES,
      `A report can include at most ${INTAKE_MAX_LINES} workload lines.`,
    ),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(254)
    .optional()
    .or(z.literal('')),
  companyName: z.string().trim().max(120).optional(),
  role: z.string().trim().max(120).optional(),
  monthlySpendBand: LeadSpendBandSchema.optional(),
  ctaIntent: CtaIntentSchema.default('save_report'),
});

export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;

/**
 * Full persisted report record (including private lead-capture fields).
 * NEVER return this object directly from a public route or Server Component.
 */
export interface StoredReport {
  id: string;
  createdAt: string;
  ctaIntent: CtaIntent;
  monthlySpendBand: LeadSpendBand | null;
  portfolio: PortfolioResult;
  email: string | null;
  companyName: string | null;
  role: string | null;
}

/**
 * Publicly shareable report projection returned by `GET /api/reports/[id]`
 * and rendered at `/r/[id]`. Strictly omits `email`, `companyName`, `role`,
 * and `monthlySpendBand`.
 */
export interface PublicReport {
  id: string;
  createdAt: string;
  ctaIntent: CtaIntent;
  portfolio: PortfolioResult;
}

export function isValidReportId(id: string): boolean {
  return REPORT_ID_PATTERN.test(id);
}

/**
 * Projects a stored report onto the safe public shape by copying only
 * non-PII fields.
 */
export function toPublicReport(report: StoredReport): PublicReport {
  return {
    id: report.id,
    createdAt: report.createdAt,
    ctaIntent: report.ctaIntent,
    portfolio: report.portfolio,
  };
}
