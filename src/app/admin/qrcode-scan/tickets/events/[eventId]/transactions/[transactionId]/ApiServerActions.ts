'use server';

import { QrCodeUsageDTO, EventTicketTransactionDTO } from '@/types';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

/**
 * Load QR check-in details for an event + ticket transaction.
 * Calls the backend REST API directly (service JWT + X-Tenant-ID) — do not self-fetch
 * this Next app's /api/proxy from Amplify SSR; that often fails and shows "Check-In Not Found".
 */
export async function fetchQrCodeUsageDetails(
  eventId: string,
  transactionId: string
): Promise<QrCodeUsageDTO | null> {
  const url = `${getApiBaseUrl()}/api/qrcode-scan/tickets/events/${eventId}/transactions/${transactionId}`;
  try {
    const res = await fetchWithJwtRetry(url, { cache: 'no-store' }, 'qrcode-scan-details');
    if (res.status === 404) {
      console.warn('[qrcode-scan] Not found', { eventId, transactionId });
      return null;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('[qrcode-scan] Backend error', { eventId, transactionId, status: res.status, body });
      throw Object.assign(new Error(`QR check-in fetch failed (${res.status})`), { status: res.status });
    }
    return (await res.json()) as QrCodeUsageDTO;
  } catch (err) {
    console.error('[qrcode-scan] fetchQrCodeUsageDetails failed', { eventId, transactionId, err });
    throw err;
  }
}

export async function updateQrCodeCheckIn(
  eventId: string,
  transactionId: string,
  payload: Partial<QrCodeUsageDTO>
): Promise<QrCodeUsageDTO | null> {
  const url = `${getApiBaseUrl()}/api/qrcode-scan/tickets/events/${eventId}/transactions/${transactionId}`;
  const res = await fetchWithJwtRetry(
    url,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        id: transactionId,
      }),
    },
    'qrcode-scan-patch'
  );
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function updateEventTicketTransactionCheckIn(
  transactionId: string,
  payload: Partial<EventTicketTransactionDTO>
) {
  const url = `${getApiBaseUrl()}/api/event-ticket-transactions/${transactionId}`;
  const finalPayload = { ...payload, id: Number(transactionId) };
  const res = await fetchWithJwtRetry(
    url,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify(finalPayload),
    },
    'event-ticket-transaction-checkin'
  );
  if (!res.ok) {
    const errorBody = await res.text();
    console.error(`Failed to update event ticket transaction ${transactionId}:`, errorBody);
    throw new Error('Failed to update event ticket transaction');
  }
  return res.json();
}
