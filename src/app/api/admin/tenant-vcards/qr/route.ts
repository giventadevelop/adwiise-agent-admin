import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const targetUrl = req.nextUrl.searchParams.get('url')?.trim() || '';
    const size = req.nextUrl.searchParams.get('size')?.trim() || '320';
    if (!targetUrl || (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://'))) {
      return NextResponse.json({ error: 'Valid http(s) url is required' }, { status: 400 });
    }

    const url = `${getApiBaseUrl()}/api/tenant-vcards/qr?url=${encodeURIComponent(targetUrl)}&size=${encodeURIComponent(size)}`;
    const res = await fetchWithJwtRetry(url, { cache: 'no-store' });

    if (!res.ok) {
      return NextResponse.json({ error: 'Failed to generate QR code' }, { status: res.status });
    }

    const bytes = await res.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'QR generation failed' },
      { status: 500 }
    );
  }
}
