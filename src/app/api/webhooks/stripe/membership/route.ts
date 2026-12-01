import { NextRequest, NextResponse } from 'next/server';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';

export const dynamic = 'force-dynamic';

/**
 * Stripe membership webhooks, from the platform Stripe account (no tenantId) or a tenant's own account
 * (?tenantId=<tenant>). The raw body and Stripe-Signature go to the backend unchanged; the backend checks
 * the signature against the right account's signing secret and processes each event once.
 *
 * Events: checkout.session.completed, customer.subscription.created/updated/deleted,
 * invoice.payment_succeeded, invoice.payment_failed.
 */
export async function POST(req: NextRequest) {
  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe signature' }, { status: 400 });
  }
  const rawBody = Buffer.from(await req.arrayBuffer()).toString('utf8');
  const tenantId = req.nextUrl.searchParams.get('tenantId');
  const url = `${getApiBaseUrl()}/api/membership-billing/webhook${
    tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : ''
  }`;

  try {
    const res = await fetchWithJwtRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature },
      body: rawBody,
    });
    const text = await res.text();
    if (!res.ok) {
      console.error('[STRIPE-MEMBERSHIP-WEBHOOK] Backend rejected event:', res.status, text.slice(0, 300));
    }
    return new NextResponse(text, { status: res.status, headers: { 'Content-Type': 'application/json' } });
  } catch (error) {
    console.error('[STRIPE-MEMBERSHIP-WEBHOOK] Could not reach backend:', error);
    // 500 makes Stripe retry later.
    return NextResponse.json({ error: 'Backend unavailable' }, { status: 500 });
  }
}
