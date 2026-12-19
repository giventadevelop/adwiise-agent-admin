import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await context.params;
    const url = `${getApiBaseUrl()}/api/tenant-vcards/${encodeURIComponent(id)}/download`;
    const res = await fetchWithJwtRetry(url, { cache: 'no-store' });

    if (!res.ok) {
      return NextResponse.json({ error: 'vCard not found' }, { status: res.status });
    }

    const bytes = await res.arrayBuffer();
    const disposition = res.headers.get('content-disposition') || 'attachment; filename="contact.vcf"';
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'text/vcard; charset=utf-8',
        'Content-Disposition': disposition,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Download failed' },
      { status: 500 }
    );
  }
}
