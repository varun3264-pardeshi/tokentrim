import { NextResponse } from 'next/server';
import { getPublicReportById, isValidReportId } from '@/lib/reports';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;

  if (!isValidReportId(id)) {
    return NextResponse.json(
      { ok: false, error: 'Report not found.' },
      { status: 404 },
    );
  }

  try {
    const report = await getPublicReportById(id);
    if (!report) {
      return NextResponse.json(
        { ok: false, error: 'Report not found.' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      report,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unable to load report right now.' },
      { status: 500 },
    );
  }
}
