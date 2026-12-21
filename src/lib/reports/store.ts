import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  isValidReportId,
  toPublicReport,
  type PublicReport,
  type StoredReport,
} from './types';

const DEFAULT_SUPABASE_TABLE = 'tokentrim_reports';
const DATA_DIR = path.join(process.cwd(), '.data');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');
const MAX_LOCAL_REPORTS = 500;

const memoryStore = new Map<string, StoredReport>();
let fileWriteQueue: Promise<void> = Promise.resolve();

interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
  table: string;
}

function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    return null;
  }
  const rawTable =
    process.env.SUPABASE_REPORTS_TABLE?.trim() || DEFAULT_SUPABASE_TABLE;
  const table = /^[A-Za-z0-9_]+$/.test(rawTable)
    ? rawTable
    : DEFAULT_SUPABASE_TABLE;
  return { url, serviceRoleKey, table };
}

function shouldUseMemoryOnly(): boolean {
  return process.env.REPORTS_STORE_MODE === 'memory';
}

function toSupabaseRow(report: StoredReport): Record<string, unknown> {
  return {
    id: report.id,
    created_at: report.createdAt,
    cta_intent: report.ctaIntent,
    monthly_spend_band: report.monthlySpendBand,
    portfolio: report.portfolio,
    email: report.email,
    company_name: report.companyName,
    role: report.role,
  };
}

function fromSupabaseRow(row: Record<string, unknown>): StoredReport | null {
  if (
    typeof row.id !== 'string' ||
    typeof row.created_at !== 'string' ||
    typeof row.cta_intent !== 'string' ||
    !row.portfolio ||
    typeof row.portfolio !== 'object'
  ) {
    return null;
  }
  return {
    id: row.id,
    createdAt: row.created_at,
    ctaIntent: row.cta_intent as StoredReport['ctaIntent'],
    monthlySpendBand:
      typeof row.monthly_spend_band === 'string'
        ? (row.monthly_spend_band as StoredReport['monthlySpendBand'])
        : null,
    portfolio: row.portfolio as StoredReport['portfolio'],
    email: typeof row.email === 'string' ? row.email : null,
    companyName: typeof row.company_name === 'string' ? row.company_name : null,
    role: typeof row.role === 'string' ? row.role : null,
  };
}

async function readLocalReportsFile(): Promise<Record<string, StoredReport>> {
  try {
    const raw = await fs.readFile(REPORTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, StoredReport>;
    }
    return {};
  } catch {
    return {};
  }
}

async function writeLocalReportsFile(
  records: Record<string, StoredReport>,
): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const entries = Object.entries(records);
    const trimmed =
      entries.length > MAX_LOCAL_REPORTS
        ? Object.fromEntries(entries.slice(entries.length - MAX_LOCAL_REPORTS))
        : records;
    const tempPath = `${REPORTS_FILE}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(trimmed, null, 2), 'utf8');
    await fs.rename(tempPath, REPORTS_FILE);
  } catch {
    // Graceful fallback: read-only filesystems keep data in memoryStore
  }
}

function setMemoryReport(report: StoredReport): void {
  if (memoryStore.size >= MAX_LOCAL_REPORTS && !memoryStore.has(report.id)) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey !== undefined) {
      memoryStore.delete(oldestKey);
    }
  }
  memoryStore.set(report.id, report);
}

/**
 * Persists a report to Supabase (when configured) or falls back to
 * `.data/reports.json` + in-memory cache for local/demo deployments.
 */
export async function saveReport(report: StoredReport): Promise<StoredReport> {
  const supabase = getSupabaseConfig();
  if (supabase) {
    const response = await fetch(`${supabase.url}/rest/v1/${supabase.table}`, {
      method: 'POST',
      signal: AbortSignal.timeout(8_000),
      headers: {
        'Content-Type': 'application/json',
        apikey: supabase.serviceRoleKey,
        Authorization: `Bearer ${supabase.serviceRoleKey}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(toSupabaseRow(report)),
    });

    if (!response.ok) {
      throw new Error(`Supabase insert failed with status ${response.status}`);
    }
    return report;
  }

  setMemoryReport(report);

  if (!shouldUseMemoryOnly()) {
    const snapshot = report;
    fileWriteQueue = fileWriteQueue
      .then(async () => {
        const existing = await readLocalReportsFile();
        existing[snapshot.id] = snapshot;
        await writeLocalReportsFile(existing);
      })
      .catch(() => {
        // Keep in-memory fallback silent
      });
    await fileWriteQueue;
  }

  return report;
}

/**
 * Loads a full stored report by ID (including private lead fields).
 * For public routes or Server Components, use `getPublicReportById`.
 */
export async function getStoredReportById(
  id: string,
): Promise<StoredReport | null> {
  if (!isValidReportId(id)) {
    return null;
  }

  const supabase = getSupabaseConfig();
  if (supabase) {
    const url = `${supabase.url}/rest/v1/${supabase.table}?id=eq.${encodeURIComponent(id)}&select=*&limit=1`;
    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(8_000),
      headers: {
        apikey: supabase.serviceRoleKey,
        Authorization: `Bearer ${supabase.serviceRoleKey}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`Supabase lookup failed with status ${response.status}`);
    }

    const rows = (await response.json()) as unknown;
    if (!Array.isArray(rows) || rows.length === 0) {
      return null;
    }
    const first = rows[0];
    if (!first || typeof first !== 'object') {
      return null;
    }
    return fromSupabaseRow(first as Record<string, unknown>);
  }

  const cached = memoryStore.get(id);
  if (cached) {
    return cached;
  }

  if (!shouldUseMemoryOnly()) {
    const existing = await readLocalReportsFile();
    const found = existing[id];
    if (found) {
      setMemoryReport(found);
      return found;
    }
  }

  return null;
}

/**
 * Loads a report by ID and strictly strips private lead fields
 * (`email`, `companyName`, `role`, `monthlySpendBand`).
 */
export async function getPublicReportById(
  id: string,
): Promise<PublicReport | null> {
  const stored = await getStoredReportById(id);
  if (!stored) {
    return null;
  }
  return toPublicReport(stored);
}

export function resetReportsStoreForTesting(): void {
  memoryStore.clear();
}
