'use server';

import {
  QrCodeUsageDTO,
  EventTicketTransactionDTO,
  EventTicketTransactionItemDTO,
  EventDetailsDTO,
  EventTicketTypeDTO,
} from '@/types';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

function tenantHeaders(tenantId?: string | null): Record<string, string> {
  return tenantId ? { 'X-Tenant-ID': tenantId } : {};
}

async function loadTransaction(transactionId: string): Promise<EventTicketTransactionDTO | null> {
  const apiBase = getApiBaseUrl();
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
  return (await txnRes.json()) as EventTicketTransactionDTO;
}

/**
 * Prod API currently does not expose /api/qrcode-scan/* (missing from OpenAPI).
 * Compose the same check-in payload from the underlying CRUD endpoints.
 */
async function composeQrCodeUsageFromParts(
  eventId: string,
  transactionId: string,
  txn: EventTicketTransactionDTO
): Promise<QrCodeUsageDTO | null> {
  const apiBase = getApiBaseUrl();
  const headers = tenantHeaders(txn.tenantId);
  const opts = { cache: 'no-store' as const, headers, omitEnvTenantId: true };

  const [eventRes, itemsRes, typesRes] = await Promise.all([
    fetchWithJwtRetry(`${apiBase}/api/event-details/${eventId}`, opts, 'qrcode-scan-event'),
    fetchWithJwtRetry(
      `${apiBase}/api/event-ticket-transaction-items?transactionId.equals=${encodeURIComponent(transactionId)}&size=100`,
      opts,
      'qrcode-scan-items'
    ),
    fetchWithJwtRetry(
      `${apiBase}/api/event-ticket-types?eventId.equals=${encodeURIComponent(eventId)}&size=100`,
      opts,
      'qrcode-scan-types'
    ),
  ]);

  if (eventRes.status === 404) {
    console.warn('[qrcode-scan] Event not found while composing usage DTO', {
      eventId,
      transactionId,
      tenantId: txn.tenantId,
    });
    return null;
  }
  if (!eventRes.ok) {
    const body = await eventRes.text().catch(() => '');
    console.error('[qrcode-scan] Event fetch failed', { eventId, status: eventRes.status, body });
    throw Object.assign(new Error(`Event fetch failed (${eventRes.status})`), {
      status: eventRes.status,
    });
  }

  const eventDetails = (await eventRes.json()) as EventDetailsDTO;
  const itemsJson = itemsRes.ok ? await itemsRes.json() : [];
  const typesJson = typesRes.ok ? await typesRes.json() : [];
  const items = (Array.isArray(itemsJson) ? itemsJson : []) as EventTicketTransactionItemDTO[];
  const eventTicketTypes = (Array.isArray(typesJson) ? typesJson : []) as EventTicketTypeDTO[];

  const nowIso = new Date().toISOString();
  const composed: QrCodeUsageDTO = {
    id: txn.id ?? undefined,
    tenantId: txn.tenantId ?? undefined,
    qrCodeData: txn.qrCodeImageUrl || `txn:${transactionId}`,
    generatedAt: txn.purchaseDate || txn.createdAt || nowIso,
    usedAt: txn.checkInTime || undefined,
    usageCount: txn.numberOfGuestsCheckedIn ?? 0,
    createdAt: txn.createdAt || txn.purchaseDate || nowIso,
    transaction: txn,
    items,
    eventDetails,
    eventTicketTypes,
  };

  console.log('[qrcode-scan] Composed usage DTO from CRUD endpoints', {
    eventId,
    transactionId,
    tenantId: txn.tenantId,
    itemCount: items.length,
    ticketTypeCount: eventTicketTypes.length,
  });

  return composed;
}

/**
 * Load QR check-in details for an event + ticket transaction.
 *
 * Hub QR links often point at satellite tickets (e.g. keralacenter_org_9).
 * Resolve the transaction first, then load details with that row's tenantId.
 *
 * Prefer /api/qrcode-scan when available; otherwise compose from CRUD APIs
 * (prod currently has no qrcode-scan routes in OpenAPI).
 */
export async function fetchQrCodeUsageDetails(
  eventId: string,
  transactionId: string
): Promise<QrCodeUsageDTO | null> {
  const apiBase = getApiBaseUrl();

  try {
    const txn = await loadTransaction(transactionId);
    if (!txn) return null;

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

    const headers = tenantHeaders(txn.tenantId);
    const url = `${apiBase}/api/qrcode-scan/tickets/events/${eventId}/transactions/${transactionId}`;
    const res = await fetchWithJwtRetry(
      url,
      { cache: 'no-store', headers, omitEnvTenantId: true },
      'qrcode-scan-details'
    );

    if (res.ok) {
      return (await res.json()) as QrCodeUsageDTO;
    }

    if (res.status !== 404) {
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

    console.warn('[qrcode-scan] Dedicated endpoint 404 — composing from CRUD', {
      eventId,
      transactionId,
      tenantId: txn.tenantId,
    });
    return composeQrCodeUsageFromParts(eventId, transactionId, txn);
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
  const txn = await loadTransaction(transactionId);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...tenantHeaders(txn?.tenantId),
  };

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
  if (res.status === 404) {
    // Fall back to transaction PATCH (check-in form already uses this path)
    const fallback = await updateEventTicketTransactionCheckIn(transactionId, {
      checkInStatus: payload.usedAt ? 'CHECKED_IN' : undefined,
      numberOfGuestsCheckedIn: payload.usageCount,
      checkInTime: payload.usedAt,
    });
    if (!fallback.ok) {
      throw new Error(fallback.message);
    }
    return null;
  }
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export type CheckInUpdateResult =
  | { ok: true; data: EventTicketTransactionDTO | null; alreadyCheckedIn?: boolean }
  | { ok: false; message: string; status?: number };

function extractBackendMessage(status: number, body: string): string {
  const trimmed = (body || '').trim();
  let parsed: { message?: string; title?: string; detail?: string; error?: string } | null = null;
  if (trimmed.startsWith('{')) {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = null;
    }
  }
  const fromJson =
    parsed?.message || parsed?.detail || parsed?.title || parsed?.error || undefined;

  if (status === 409) {
    return fromJson || 'This ticket is already checked in.';
  }
  if (status === 422) {
    return fromJson || trimmed || 'Check-in update was rejected. Please verify guest count and try again.';
  }
  return fromJson || trimmed || `Failed to update check-in (${status}).`;
}

/**
 * PATCH check-in fields on an event ticket transaction.
 * Returns a structured result (does not throw) so Next.js server-action POSTs
 * do not surface as opaque 500s when the backend returns 409/422.
 */
export async function updateEventTicketTransactionCheckIn(
  transactionId: string,
  payload: Partial<EventTicketTransactionDTO>
): Promise<CheckInUpdateResult> {
  try {
    const apiBase = getApiBaseUrl();
    const txn = await loadTransaction(transactionId);
    if (!txn) {
      return { ok: false, message: 'Transaction not found.', status: 404 };
    }

    const alreadyCheckedIn =
      txn.checkInStatus === 'CHECKED_IN' || txn.status === 'CHECKED_IN';
    const incomingStatus = payload.checkInStatus;
    const incomingGuests = payload.numberOfGuestsCheckedIn;
    const currentGuests = txn.numberOfGuestsCheckedIn ?? 0;

    // Idempotent: already checked in, still checking in, same guest count — skip PATCH
    if (
      alreadyCheckedIn &&
      (incomingStatus === 'CHECKED_IN' || incomingStatus === undefined) &&
      (incomingGuests === undefined || incomingGuests === currentGuests)
    ) {
      return { ok: true, data: txn, alreadyCheckedIn: true };
    }

    const finalPayload: Record<string, unknown> = {
      id: Number(transactionId),
      updatedAt: new Date().toISOString(),
    };
    if (txn.tenantId) {
      finalPayload.tenantId = txn.tenantId;
    }

    if (alreadyCheckedIn && incomingStatus === 'CHECKED_IN') {
      // Guest-count correction only — do not re-send checkInStatus / checkInTime
      // (backend rejects duplicate check-in with 409)
      if (incomingGuests !== undefined) {
        finalPayload.numberOfGuestsCheckedIn = incomingGuests;
      }
    } else if (incomingStatus === 'NOT_CHECKED_IN') {
      finalPayload.checkInStatus = 'NOT_CHECKED_IN';
      finalPayload.numberOfGuestsCheckedIn = incomingGuests ?? 0;
    } else {
      // First check-in or status transitioning to CHECKED_IN
      if (incomingStatus !== undefined) {
        finalPayload.checkInStatus = incomingStatus;
      }
      if (incomingGuests !== undefined) {
        finalPayload.numberOfGuestsCheckedIn = incomingGuests;
      }
      if (incomingStatus === 'CHECKED_IN') {
        finalPayload.checkInTime = payload.checkInTime || new Date().toISOString();
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/merge-patch+json',
      ...tenantHeaders(txn.tenantId),
    };

    const url = `${apiBase}/api/event-ticket-transactions/${transactionId}`;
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
      console.error(
        `[event-ticket-transaction-checkin] PATCH failed transactionId=${transactionId} status=${res.status}`,
        errorBody
      );
      return {
        ok: false,
        message: extractBackendMessage(res.status, errorBody),
        status: res.status,
      };
    }

    const data = (await res.json()) as EventTicketTransactionDTO;
    return { ok: true, data };
  } catch (err) {
    console.error('[event-ticket-transaction-checkin] Unexpected error', err);
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to update check-in. Please try again.',
    };
  }
}
