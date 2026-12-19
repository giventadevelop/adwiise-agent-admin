import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await context.params;
    const tenantId = req.nextUrl.searchParams.get('tenantId')?.trim() || '';
    const incoming = await req.formData();
    const file = incoming.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'A .vcf file is required' }, { status: 400 });
    }

    const forward = new FormData();
    forward.append('file', file, file.name);
    if (tenantId) {
      forward.append('tenantId', tenantId);
    }

    const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
    const url = `${getApiBaseUrl()}/api/tenant-vcards/${encodeURIComponent(id)}/upload-vcf${qs}`;
    const res = await fetchWithJwtRetry(url, {
      method: 'POST',
      headers: tenantId ? { 'X-Tenant-ID': tenantId } : undefined,
      body: forward,
    });

    const text = await res.text();
    if (!res.ok) {
      return NextResponse.json(
        { error: text || `Upload failed (${res.status})` },
        { status: res.status }
      );
    }

    return new NextResponse(text, {
      status: res.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
