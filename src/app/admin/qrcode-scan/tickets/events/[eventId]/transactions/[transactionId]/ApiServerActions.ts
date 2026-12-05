'use server';

import { QrCodeUsageDTO, EventTicketTransactionDTO } from '@/types';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

/**
 * Load QR check-in details for an event + ticket transaction.
 *
 * Hub (adwiiseagent.ai) QR links often point at satellite tickets (e.g. keralacenter_org_9).
 * Resolve the transaction first, then call qrcode-scan with that row's tenantId so
 * Amplify all-tenants admin does not miss the record.
 *
 * Do not self-fetch this Next app's /api/proxy from Amplify SSR.
 */
export async function fetchQrCodeUsageDetails(
  eventId: string,
  transactionId: string
): Promise<QrCodeUsageDTO | null> {
  const apiBase = getApiBaseUrl();

  try {
    // 1) Load transaction by id (no env tenant — works across tenants on hub)
    const txnRes = await fetchWithJwtRetry(
      `${apiBase}/api/event-ticket-transactions/${transactionId}`,
      { cache: 'no-store', omitEnvTenantId: true },
      'qrcode-scan-txn'
    );
    if (txnRes.status === 404) {
      console.warn('[qrcode-scan] Transaction not found', { transactionId });
      return null;
    }
    if (!txnRes.ok) {
      const body = await txnRes.text().catch(() => '');
      console.error('[qrcode-scan] Transaction fetch failed', {
        transactionId,
        status: txnRes.status,
        body,
      });
      throw Object.assign(new Error(`Transaction fetch failed (${txnRes.status})`), {
        status: txnRes.status,
      });
    }

    const txn = (await txnRes.json()) as EventTicketTransactionDTO;
    const txnEventId = txn.eventId != null ? String(txn.eventId) : '';
    if (txnEventId && txnEventId !== String(eventId)) {
      console.warn('[qrcode-scan] Event id mismatch', {
        urlEventId: eventId,
        txnEventId,
        transactionId,
        tenantId: txn.tenantId,
      });
      return null;
    }

    const headers: Record<string, string> = {};
    if (txn.tenantId) {
      headers['X-Tenant-ID'] = txn.tenantId;
    }

    // 2) Full check-in DTO (event + items) scoped to the ticket's tenant
    const url = `${apiBase}/api/qrcode-scan/tickets/events/${eventId}/transactions/${transactionId}`;
    const res = await fetchWithJwtRetry(
      url,
      { cache: 'no-store', headers, omitEnvTenantId: true },
      'qrcode-scan-details'
    );
    if (res.status === 404) {
      console.warn('[qrcode-scan] Usage DTO not found', {
        eventId,
        transactionId,
        tenantId: txn.tenantId,
      });
      return null;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('[qrcode-scan] Backend error', {
        eventId,
        transactionId,
        tenantId: txn.tenantId,
        status: res.status,
        body,
      });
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
  const apiBase = getApiBaseUrl();
  const txnRes = await fetchWithJwtRetry(
    `${apiBase}/api/event-ticket-transactions/${transactionId}`,
    { cache: 'no-store', omitEnvTenantId: true },
    'qrcode-scan-txn-for-patch'
  );
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (txnRes.ok) {
    const txn = (await txnRes.json()) as EventTicketTransactionDTO;
    if (txn.tenantId) headers['X-Tenant-ID'] = txn.tenantId;
  }

  const url = `${apiBase}/api/qrcode-scan/tickets/events/${eventId}/transactions/${transactionId}`;
  const res = await fetchWithJwtRetry(
    url,
    {
      method: 'PATCH',
      headers,
      omitEnvTenantId: true,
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
  const apiBase = getApiBaseUrl();
  const txnRes = await fetchWithJwtRetry(
    `${apiBase}/api/event-ticket-transactions/${transactionId}`,
    { cache: 'no-store', omitEnvTenantId: true },
    'qrcode-checkin-resolve-tenant'
  );
  const headers: Record<string, string> = {
    'Content-Type': 'application/merge-patch+json',
  };
  if (txnRes.ok) {
    const txn = (await txnRes.json()) as EventTicketTransactionDTO;
    if (txn.tenantId) headers['X-Tenant-ID'] = txn.tenantId;
  }

  const url = `${apiBase}/api/event-ticket-transactions/${transactionId}`;
  const finalPayload = { ...payload, id: Number(transactionId) };
  const res = await fetchWithJwtRetry(
    url,
    {
      method: 'PATCH',
      headers,
      omitEnvTenantId: true,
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
