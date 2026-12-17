'use server';
import {
  getCurrentAdminAccess,
  resolveAdminMutationTenantId,
} from '@/app/admin/adminAccessServer';
import { stripe } from '@/lib/stripe';
import { getApiBaseUrl, getAppUrlFromRequestHeaders, getPaymentMethodDomainId } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { updateManualPaymentStatusServer } from '@/app/admin/manual-payments/ApiServerActions';
import type {
  EventTicketTransactionDTO,
  EventTicketTypeDTO,
  ManualPaymentMethodType,
  ManualPaymentRequestDTO,
} from '@/types';

function requireApiBaseUrl(): string {
  return getApiBaseUrl();
}

function isIssuedTicketStatus(status?: string | null): boolean {
  const s = (status || '').toUpperCase();
  // TEST_DATA / DISPUTE are intentionally excluded from issued / QR-eligible statuses
  return s === 'COMPLETED' || s === 'CONFIRMED' || s === 'PAID';
}

function isNonIssuableAdminStatus(status?: string | null): boolean {
  const s = (status || '').toUpperCase();
  return s === 'TEST_DATA' || s === 'DISPUTE';
}

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && 'content' in data && Array.isArray((data as any).content)) {
    return (data as { content: T[] }).content;
  }
  if (data && typeof data === 'object' && (data as any).id != null) return [data as T];
  return [];
}

export async function updateTicketTransactionServer(
  ticketId: number,
  payload: Partial<EventTicketTransactionDTO>
): Promise<EventTicketTransactionDTO> {
  const tenantId = await resolveAdminMutationTenantId(payload.tenantId);
  const now = new Date().toISOString();
  const finalPayload = {
    ...payload,
    id: ticketId,
    tenantId,
    updatedAt: now,
  };
  const res = await fetchWithJwtRetry(`${requireApiBaseUrl()}/api/event-ticket-transactions/${ticketId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(finalPayload),
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Failed to update ticket transaction (${res.status})`);
  }
  return res.json();
}

/** Hard-delete a ticket transaction. Platform super admins only. */
export async function deleteEventTicketTransactionServer(ticketId: number): Promise<void> {
  const access = await getCurrentAdminAccess();
  if (!access.isPlatformSuperAdmin) {
    throw new Error('Only platform super admins can permanently delete ticket transactions');
  }
  if (!ticketId) throw new Error('Ticket transaction id is required');

  const res = await fetchWithJwtRetry(`${requireApiBaseUrl()}/api/event-ticket-transactions/${ticketId}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Failed to delete ticket transaction (${res.status})`);
  }
}

export async function markTicketPaymentReceivedServer(
  ticket: EventTicketTransactionDTO
): Promise<EventTicketTransactionDTO> {
  if (!ticket.id) throw new Error('Ticket transaction id is required');
  if (isNonIssuableAdminStatus(ticket.status)) {
    throw new Error('Cannot mark payment received for TEST_DATA or DISPUTE tickets');
  }

  const updated = await updateTicketTransactionServer(ticket.id, {
    ...ticket,
    status: 'COMPLETED',
    stripePaymentStatus: ticket.stripePaymentStatus || 'manual_received',
  });

  try {
    const mpRes = await fetchWithJwtRetry(
      `${requireApiBaseUrl()}/api/manual-payments?ticketTransactionId.equals=${ticket.id}&size=5`,
      { cache: 'no-store' }
    );
    if (mpRes.ok) {
      const payments = normalizeList<ManualPaymentRequestDTO>(await mpRes.json());
      for (const payment of payments) {
        if (payment.id != null && payment.status === 'REQUESTED') {
          await updateManualPaymentStatusServer(payment.id, 'RECEIVED', 'admin');
        }
      }
    }
  } catch (err) {
    console.warn('[markTicketPaymentReceivedServer] Linked manual payment update skipped:', err);
  }

  return updated;
}

export async function revertTicketPaymentReceivedServer(
  ticket: EventTicketTransactionDTO
): Promise<EventTicketTransactionDTO> {
  if (!ticket.id) throw new Error('Ticket transaction id is required');
  if (!isIssuedTicketStatus(ticket.status)) {
    throw new Error('Only COMPLETED, CONFIRMED, or PAID tickets can be reverted to pending');
  }
  if (ticket.stripePaymentIntentId) {
    throw new Error('Stripe-paid tickets cannot be reverted to pending; use Refund instead');
  }

  const nextStripeStatus =
    (ticket.stripePaymentStatus || '').toLowerCase() === 'manual_received'
      ? 'pending'
      : ticket.stripePaymentStatus;

  const updated = await updateTicketTransactionServer(ticket.id, {
    ...ticket,
    status: 'PENDING',
    stripePaymentStatus: nextStripeStatus,
  });

  try {
    const mpRes = await fetchWithJwtRetry(
      `${requireApiBaseUrl()}/api/manual-payments?ticketTransactionId.equals=${ticket.id}&size=5`,
      { cache: 'no-store' }
    );
    if (mpRes.ok) {
      const payments = normalizeList<ManualPaymentRequestDTO>(await mpRes.json());
      for (const payment of payments) {
        if (payment.id != null && payment.status === 'RECEIVED') {
          await updateManualPaymentStatusServer(payment.id, 'REQUESTED');
        }
      }
    }
  } catch (err) {
    console.warn('[revertTicketPaymentReceivedServer] Linked manual payment revert skipped:', err);
  }

  return updated;
}

export interface ManualSoldTicketInput {
  eventId: number;
  tenantId?: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  ticketTypeId: number;
  quantity: number;
  status: 'COMPLETED' | 'PENDING';
  paymentMethod?: ManualPaymentMethodType | string;
  /** Optional confirmation / handle (Zelle name, Venmo @handle, cash receipt #). Stored as paymentReference. */
  paymentReference?: string;
  /** Internal admin-only free-text notes (not shown to buyers). */
  adminComments?: string;
}

/**
 * Backend Resource layer REQUIRES paymentMethodDomainId and validates
 * (tenantId + paymentMethodDomainId) against payment_provider_config.
 * Resolve a PMD that is registered for this tenant — never send a foreign PMD.
 */
async function resolvePaymentMethodDomainIdForTenant(
  tenantId: string,
  eventId: number
): Promise<string> {
  // 1) Prefer PMD already used on this event's tickets for the same tenant
  try {
    const existingRes = await fetchWithJwtRetry(
      `${requireApiBaseUrl()}/api/event-ticket-transactions?eventId.equals=${eventId}&size=20&sort=createdAt,desc`,
      { cache: 'no-store' }
    );
    if (existingRes.ok) {
      const rows = normalizeList<EventTicketTransactionDTO>(await existingRes.json());
      const withPmd = rows.find(
        (r) => r.tenantId === tenantId && r.paymentMethodDomainId
      );
      if (withPmd?.paymentMethodDomainId) {
        return withPmd.paymentMethodDomainId;
      }
    }
  } catch (err) {
    console.warn('[resolvePaymentMethodDomainIdForTenant] Existing txn lookup failed:', err);
  }

  // 2) Tenant payment-gateway credentials (dedicated field + configurationJson)
  try {
    const credRes = await fetchWithJwtRetry(
      `${requireApiBaseUrl()}/api/payment-gateway-credentials?tenantId=${encodeURIComponent(tenantId)}`,
      {
        cache: 'no-store',
        headers: { 'X-Tenant-ID': tenantId },
      }
    );
    if (credRes.ok) {
      const rows = normalizeList<Record<string, unknown>>(await credRes.json());
      for (const row of rows) {
        if (String(row.providerName || '').toUpperCase() === 'STRIPE' && row.isActive === false) {
          continue;
        }
        if (typeof row.paymentMethodDomainId === 'string' && row.paymentMethodDomainId.trim()) {
          return row.paymentMethodDomainId.trim();
        }
        const raw = row.configurationJson;
        if (!raw) continue;
        try {
          const cfg = typeof raw === 'string' ? JSON.parse(raw) : raw;
          const pmd =
            cfg?.paymentMethodDomainId ||
            cfg?.payment_method_domain_id ||
            cfg?.stripePaymentMethodDomainId;
          if (typeof pmd === 'string' && pmd.trim()) return pmd.trim();
        } catch {
          // ignore bad JSON
        }
      }
    }
  } catch (err) {
    console.warn('[resolvePaymentMethodDomainIdForTenant] Credentials lookup failed:', err);
  }

  // 3) Env PMD — only valid if payment_provider_config has this tenant+PMD pair
  try {
    const envPmd = getPaymentMethodDomainId();
    console.warn(
      `[resolvePaymentMethodDomainIdForTenant] Using env PMD ${envPmd} for tenant ${tenantId}. ` +
        'Ensure payment_provider_config has this pair or create will fail triple validation.'
    );
    return envPmd;
  } catch {
    throw new Error(
      `Cannot create ticket: no paymentMethodDomainId for tenant ${tenantId}. ` +
        'Add a STRIPE row in payment_provider_config (with payment_method_domain_id + webhook secret), ' +
        'or set NEXT_PUBLIC_PAYMENT_METHOD_DOMAIN_ID after seeding that pair.'
    );
  }
}

export async function createManualSoldTicketServer(
  input: ManualSoldTicketInput
): Promise<EventTicketTransactionDTO> {
  const tenantId = await resolveAdminMutationTenantId(input.tenantId);
  const now = new Date().toISOString();

  const typeRes = await fetchWithJwtRetry(
    `${requireApiBaseUrl()}/api/event-ticket-types/${input.ticketTypeId}`,
    { cache: 'no-store' }
  );
  if (!typeRes.ok) {
    throw new Error(`Ticket type ${input.ticketTypeId} not found`);
  }
  const ticketType: EventTicketTypeDTO = await typeRes.json();
  const qty = Math.max(1, Number(input.quantity) || 1);
  const pricePerUnit = Number(ticketType.price) || 0;
  const totalAmount = Number((pricePerUnit * qty).toFixed(2));

  let paymentMethodDomainId: string | undefined;
  try {
    paymentMethodDomainId = await resolvePaymentMethodDomainIdForTenant(tenantId, input.eventId);
  } catch (err) {
    console.warn(
      '[createManualSoldTicketServer] No paymentMethodDomainId for manual ticket; continuing without Stripe PMD:',
      err
    );
  }

  const paymentReference =
    input.paymentReference?.trim() || `ADMIN-MANUAL-${Date.now()}`;

  const txPayload: Record<string, unknown> = {
    tenantId,
    transactionReference: `MANUAL-${Date.now()}`,
    email: input.email.trim(),
    firstName: input.firstName.trim() || 'Guest',
    lastName: input.lastName.trim() || 'User',
    phone: input.phone?.trim() || '',
    quantity: qty,
    pricePerUnit,
    totalAmount,
    taxAmount: 0,
    platformFeeAmount: 0,
    discountAmount: 0,
    finalAmount: totalAmount,
    status: input.status || 'COMPLETED',
    paymentMethod: input.paymentMethod || 'CASH',
    paymentReference,
    ...(paymentMethodDomainId ? { paymentMethodDomainId } : {}),
    ...(input.adminComments?.trim()
      ? { adminComments: input.adminComments.trim().slice(0, 2000) }
      : {}),
    purchaseDate: now,
    eventId: input.eventId,
    createdAt: now,
    updatedAt: now,
    stripePaymentStatus: input.status === 'COMPLETED' ? 'manual_received' : 'pending',
  };

  const createRes = await fetchWithJwtRetry(`${requireApiBaseUrl()}/api/event-ticket-transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(txPayload),
    cache: 'no-store',
  });
  if (!createRes.ok) {
    const text = await createRes.text();
    if (text.includes('tripleValidationFailed') || text.includes('missingPaymentMethodDomainId')) {
      throw new Error(
        `Ticket create failed payment-domain validation for tenant ${tenantId}` +
          (paymentMethodDomainId ? ` with paymentMethodDomainId ${paymentMethodDomainId}` : '') +
          '. For card checkout, save Stripe (Payment Method Domain ID + webhook secret). ' +
          'Manual-only events do not need Stripe. ' +
          `Details: ${text}`
      );
    }
    throw new Error(text || `Failed to create ticket transaction (${createRes.status})`);
  }
  const created: EventTicketTransactionDTO = await createRes.json();
  if (!created?.id) {
    throw new Error('Create transaction returned no id');
  }

  const itemPayload: Record<string, unknown> = {
    tenantId,
    transactionId: created.id,
    ticketTypeId: input.ticketTypeId,
    quantity: qty,
    pricePerUnit,
    totalAmount,
    discountAmount: 0,
    serviceFee: 0,
    ...(paymentMethodDomainId ? { paymentMethodDomainId } : {}),
    createdAt: now,
    updatedAt: now,
  };

  const itemRes = await fetchWithJwtRetry(`${requireApiBaseUrl()}/api/event-ticket-transaction-items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(itemPayload),
    cache: 'no-store',
  });
  if (!itemRes.ok) {
    const text = await itemRes.text();
    throw new Error(text || `Transaction created (id=${created.id}) but line item failed`);
  }

  try {
    const getUrl = `${requireApiBaseUrl()}/api/event-ticket-types/${input.ticketTypeId}`;
    const getRes = await fetchWithJwtRetry(getUrl, { cache: 'no-store' });
    if (getRes.ok) {
      const current: EventTicketTypeDTO = await getRes.json();
      await fetchWithJwtRetry(getUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...current,
          soldQuantity: (current.soldQuantity || 0) + qty,
          // Let the backend recompute remaining as available - sold.
          remainingQuantity: undefined,
          updatedAt: now,
        }),
        cache: 'no-store',
      });
    }
  } catch (err) {
    console.warn('[createManualSoldTicketServer] Inventory update skipped:', err);
  }

  return created;
}

export async function sendAdminTicketEmailServer(
  ticket: EventTicketTransactionDTO
): Promise<{ success: boolean; error?: string }> {
  if (!ticket.id || !ticket.eventId) {
    return { success: false, error: 'Ticket is missing id or event id.' };
  }
  const tenantId =
    (ticket.tenantId && String(ticket.tenantId).trim()) || (await resolveAdminMutationTenantId());
  const tenantHeaders = { 'X-Tenant-ID': tenantId, 'Content-Type': 'application/json' };
  const hostPrefix = await getAppUrlFromRequestHeaders();

  try {
    const mpRes = await fetchWithJwtRetry(
      `${requireApiBaseUrl()}/api/manual-payments?ticketTransactionId.equals=${ticket.id}&size=5`,
      { cache: 'no-store', headers: { 'X-Tenant-ID': tenantId } }
    );
    if (mpRes.ok) {
      const payments = normalizeList<ManualPaymentRequestDTO>(await mpRes.json());
      const payment = payments.find((row) => row.id != null);
      if (payment?.id != null) {
        const paymentReceived = (payment.status || '').toUpperCase() === 'RECEIVED';
        const sendTicket = isIssuedTicketStatus(ticket.status) || paymentReceived;
        const sendUrl = sendTicket
          ? `${requireApiBaseUrl()}/api/manual-payments/${payment.id}/send-ticket-email?emailHostUrlPrefix=${encodeURIComponent(hostPrefix)}`
          : `${requireApiBaseUrl()}/api/manual-payments/${payment.id}/send-confirmation-email`;
        const sendRes = await fetchWithJwtRetry(sendUrl, {
          method: 'POST',
          headers: tenantHeaders,
          cache: 'no-store',
        });
        if (sendRes.ok) return { success: true };
        const text = await sendRes.text();
        return {
          success: false,
          error: text || `${sendTicket ? 'Ticket' : 'Manual confirmation'} email failed (${sendRes.status}).`,
        };
      }
    }

    const encodedHost = Buffer.from(hostPrefix).toString('base64');
    const to = encodeURIComponent(ticket.email || '');
    const sendRes = await fetchWithJwtRetry(
      `${requireApiBaseUrl()}/api/events/${ticket.eventId}/transactions/${ticket.id}/emailHostUrlPrefix/${encodedHost}/send-ticket-email?to=${to}`,
      { method: 'POST', headers: tenantHeaders, cache: 'no-store' }
    );
    if (sendRes.ok) return { success: true };
    const text = await sendRes.text();
    return {
      success: false,
      error:
        sendRes.status === 404
          ? 'Ticket email endpoint is not available on this backend. For manual payments, a linked payment request is required.'
          : text || `Ticket email failed (${sendRes.status}).`,
    };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export interface TicketExportFilters {
  eventId: string;
  email?: string;
  transactionId?: string;
  name?: string;
  status?: string;
  q?: string;
}

export async function exportTicketsForEventServer(
  filters: TicketExportFilters
): Promise<EventTicketTransactionDTO[]> {
  const pageSize = 500;
  const maxRows = 5000;
  const collected: EventTicketTransactionDTO[] = [];

  const fetchPage = async (page: number, extra: Record<string, string>) => {
    const params = new URLSearchParams({
      'eventId.equals': filters.eventId,
      sort: 'createdAt,desc',
      page: String(page),
      size: String(pageSize),
      ...extra,
    });
    const res = await fetchWithJwtRetry(
      `${requireApiBaseUrl()}/api/event-ticket-transactions?${params.toString()}`,
      { cache: 'no-store' }
    );
    if (!res.ok) {
      throw new Error(`Export fetch failed (${res.status})`);
    }
    return normalizeList<EventTicketTransactionDTO>(await res.json());
  };

  if (filters.name?.trim() && !filters.q?.trim()) {
    const name = filters.name.trim();
    const byId = new Map<number, EventTicketTransactionDTO>();
    for (const field of ['firstName.contains', 'lastName.contains'] as const) {
      let page = 0;
      while (collected.length + byId.size < maxRows) {
        const extra: Record<string, string> = { [field]: name };
        if (filters.email) extra['email.contains'] = filters.email;
        if (filters.transactionId) extra['id.equals'] = filters.transactionId;
        if (filters.status) extra['status.equals'] = filters.status;
        const rows = await fetchPage(page, extra);
        if (rows.length === 0) break;
        for (const row of rows) {
          if (row.id != null) byId.set(row.id, row);
        }
        if (rows.length < pageSize) break;
        page += 1;
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  }

  let page = 0;
  while (collected.length < maxRows) {
    const extra: Record<string, string> = {};
    if (filters.email) extra['email.contains'] = filters.email;
    if (filters.transactionId) extra['id.equals'] = filters.transactionId;
    if (filters.status) extra['status.equals'] = filters.status;
    if (filters.q?.trim()) extra['search.contains'] = filters.q.trim();
    const rows = await fetchPage(page, extra);
    if (rows.length === 0) break;
    collected.push(...rows);
    if (rows.length < pageSize) break;
    page += 1;
  }
  return collected.slice(0, maxRows);
}

export async function refundTicketTransactionServer(ticket: EventTicketTransactionDTO, reason: string) {
  if (!ticket.stripePaymentIntentId) {
    throw new Error('No Stripe payment intent ID found for this ticket.');
  }
  const stripeClient = stripe();
  let refund;
  try {
    refund = await stripeClient.refunds.create({
      payment_intent: ticket.stripePaymentIntentId,
      reason: reason ? 'requested_by_customer' : undefined,
      metadata: {
        ticketTransactionId: ticket.id?.toString() || '',
        adminReason: reason,
      },
    });
  } catch (err: any) {
    throw new Error('Stripe refund failed: ' + (err.message || err.type || 'Unknown error'));
  }
  const now = new Date().toISOString();
  const patchPayload: Partial<EventTicketTransactionDTO> = {
    id: ticket.id,
    tenantId: ticket.tenantId || (await resolveAdminMutationTenantId()),
    transactionReference: ticket.transactionReference,
    email: ticket.email,
    firstName: ticket.firstName,
    lastName: ticket.lastName,
    phone: ticket.phone,
    quantity: ticket.quantity,
    pricePerUnit: ticket.pricePerUnit,
    totalAmount: ticket.totalAmount,
    taxAmount: ticket.taxAmount,
    platformFeeAmount: ticket.platformFeeAmount,
    discountCodeId: ticket.discountCodeId,
    discountAmount: ticket.discountAmount,
    finalAmount: ticket.finalAmount,
    status: 'REFUNDED',
    paymentMethod: ticket.paymentMethod,
    paymentReference: ticket.paymentReference,
    purchaseDate: ticket.purchaseDate,
    confirmationSentAt: ticket.confirmationSentAt,
    refundAmount: refund.amount ? refund.amount / 100 : ticket.finalAmount,
    refundDate: now,
    refundReason: reason,
    stripeCheckoutSessionId: ticket.stripeCheckoutSessionId,
    stripePaymentIntentId: ticket.stripePaymentIntentId,
    stripeCustomerId: ticket.stripeCustomerId,
    stripePaymentStatus: 'refunded',
    stripeCustomerEmail: ticket.stripeCustomerEmail,
    stripePaymentCurrency: ticket.stripePaymentCurrency,
    stripeAmountDiscount: ticket.stripeAmountDiscount,
    stripeAmountTax: ticket.stripeAmountTax,
    stripeFeeAmount: ticket.stripeFeeAmount,
    eventId: ticket.eventId,
    userId: ticket.userId,
    createdAt: ticket.createdAt,
    updatedAt: now,
    checkInStatus: ticket.checkInStatus,
    numberOfGuestsCheckedIn: ticket.numberOfGuestsCheckedIn,
    checkInTime: ticket.checkInTime,
    checkOutTime: ticket.checkOutTime,
  };
  const res = await fetchWithJwtRetry(
    `${requireApiBaseUrl()}/api/event-ticket-transactions/${ticket.id}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify(patchPayload),
      cache: 'no-store',
    }
  );
  if (!res.ok) {
    throw new Error('Failed to update ticket transaction status after refund');
  }
  return true;
}

/**
 * Batch Job Request/Response Interfaces for Stripe Ticket Batch Refund
 */
export interface StripeTicketBatchRefundRequest {
  eventId: number;
  tenantId?: string;
  startDate?: string;
  endDate?: string;
}

export interface StripeTicketBatchRefundResponse {
  jobId: string;
  status: 'STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  tenantId: string | null;
  eventId: number | null;
  estimatedRecords: number | null;
  estimatedCompletionTime: string | null;
  message: string;
}

export async function triggerStripeTicketBatchRefundServer(
  request: StripeTicketBatchRefundRequest
): Promise<StripeTicketBatchRefundResponse> {
  try {
    if (!request.eventId) {
      throw new Error('Event ID is required');
    }

    if (request.startDate && request.endDate) {
      const start = new Date(request.startDate);
      const end = new Date(request.endDate);
      if (start > end) {
        throw new Error('Start date must be before or equal to end date');
      }
    }

    const payload: StripeTicketBatchRefundRequest = {
      eventId: request.eventId,
    };

    if (request.tenantId) {
      payload.tenantId = request.tenantId;
    } else {
      payload.tenantId = await resolveAdminMutationTenantId();
    }

    if (request.startDate) {
      payload.startDate = request.startDate;
    }

    if (request.endDate) {
      payload.endDate = request.endDate;
    }

    const url = `${requireApiBaseUrl()}/api/cron/stripe-ticket-batch-refund`;
    const response = await fetchWithJwtRetry(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    if (!response.ok) {
      let errorMessage = 'Failed to trigger batch refund job. Please try again.';

      try {
        const errorData = await response.json();

        if (errorData.message && typeof errorData.message === 'string') {
          if (
            errorData.message.includes('error.') ||
            errorData.message.includes('Error:') ||
            errorData.message.toLowerCase().includes('batchjob') ||
            errorData.message.toLowerCase().includes('batch')
          ) {
            const messageLower = errorData.message.toLowerCase();
            if (messageLower.includes('batchjobhttperror') || messageLower.includes('batchjobunavailable')) {
              errorMessage =
                'Unable to start the batch refund job. The batch job service may be unavailable. Please try again later or contact support.';
            } else if (messageLower.includes('batchjobsubmissionfailed')) {
              errorMessage =
                'Failed to submit the batch refund job. The batch job service may be experiencing issues. Please try again in a few moments or contact support if the problem persists.';
            } else if (messageLower.includes('batchjob')) {
              errorMessage =
                'An error occurred while starting the batch refund job. Please try again later or contact support.';
            } else if (errorData.message.includes('Invalid request')) {
              errorMessage = 'Invalid request parameters. Please check your input and try again.';
            } else if (errorData.message.includes('eventId') || errorData.message.includes('event')) {
              errorMessage = 'Invalid event ID. Please ensure the event exists and try again.';
            } else {
              errorMessage = errorData.message.replace(/error\./g, '').replace(/Error:/g, '').trim();
              if (!errorMessage || errorMessage.length < 10) {
                errorMessage = 'An error occurred while starting the batch refund job. Please try again.';
              }
            }
          } else {
            errorMessage = errorData.message;
          }
        } else if (errorData.error && typeof errorData.error === 'string') {
          const errorLower = errorData.error.toLowerCase();
          if (
            errorData.error.includes('error.') ||
            errorData.error.includes('Error:') ||
            errorLower.includes('batchjob') ||
            errorLower.includes('batch')
          ) {
            if (errorLower.includes('batchjobhttperror') || errorLower.includes('batchjobunavailable')) {
              errorMessage =
                'Unable to start the batch refund job. The batch job service may be unavailable. Please try again later or contact support.';
            } else if (errorLower.includes('batchjobsubmissionfailed')) {
              errorMessage =
                'Failed to submit the batch refund job. The batch job service may be experiencing issues. Please try again in a few moments or contact support if the problem persists.';
            } else if (errorLower.includes('batchjob')) {
              errorMessage =
                'An error occurred while starting the batch refund job. Please try again later or contact support.';
            } else {
              errorMessage = errorData.error.replace(/error\./g, '').replace(/Error:/g, '').trim();
              if (!errorMessage || errorMessage.length < 10) {
                errorMessage = 'An error occurred while starting the batch refund job. Please try again.';
              }
            }
          } else {
            errorMessage = errorData.error;
          }
        } else if (response.status === 400) {
          errorMessage = 'Invalid request. Please check your parameters and try again.';
        } else if (response.status === 401) {
          errorMessage = 'Authentication failed. Please refresh the page and try again.';
        } else if (response.status === 403) {
          errorMessage = 'You do not have permission to trigger this batch refund job.';
        } else if (response.status === 404) {
          errorMessage = 'Batch refund job service not found. Please contact support.';
        } else if (response.status >= 500) {
          errorMessage = 'Server error occurred. Please try again later or contact support.';
        }
      } catch {
        if (response.status === 400) {
          errorMessage = 'Invalid request. Please check your parameters and try again.';
        } else if (response.status === 401) {
          errorMessage = 'Authentication failed. Please refresh the page and try again.';
        } else if (response.status === 403) {
          errorMessage = 'You do not have permission to trigger this batch refund job.';
        } else if (response.status === 404) {
          errorMessage = 'Batch refund job service not found. Please contact support.';
        } else if (response.status >= 500) {
          errorMessage = 'Server error occurred. Please try again later or contact support.';
        } else {
          errorMessage = `Failed to trigger batch refund job (${response.status}). Please try again.`;
        }
      }

      throw new Error(errorMessage);
    }

    const data: StripeTicketBatchRefundResponse = await response.json();
    return data;
  } catch (error: any) {
    console.error('[triggerStripeTicketBatchRefundServer] Error:', error);
    throw error;
  }
}

/**
 * Bulk QR ticket email — emails COMPLETED/CONFIRMED/PAID ticket holders for an event.
 */
export interface EventTicketQrBulkEmailRequest {
  eventId: number;
  tenantId?: string;
  emailHostUrlPrefix?: string;
  /** Optional EVENT_PROMOTION template for header/footer/subject/from branding wrap. */
  templateId?: number;
}

export interface EventTicketQrBulkEmailResponse {
  jobId: string;
  status: 'STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  tenantId: string | null;
  eventId: number | null;
  estimatedRecords: number | null;
  message: string;
  success?: boolean;
  jobExecutionId?: number | null;
}

export async function triggerEventTicketQrBulkEmailServer(
  request: EventTicketQrBulkEmailRequest
): Promise<EventTicketQrBulkEmailResponse> {
  try {
    if (!request.eventId) {
      throw new Error('Event ID is required');
    }

    const payload: Record<string, unknown> = {
      eventId: request.eventId,
      tenantId: request.tenantId || (await resolveAdminMutationTenantId()),
      emailHostUrlPrefix: request.emailHostUrlPrefix || (await getAppUrlFromRequestHeaders()),
    };
    if (request.templateId != null && Number.isFinite(Number(request.templateId))) {
      payload.templateId = Number(request.templateId);
    }

    const url = `${requireApiBaseUrl()}/api/cron/event-ticket-qr-bulk-email`;
    const response = await fetchWithJwtRetry(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    if (!response.ok) {
      let errorMessage = 'Failed to trigger bulk QR email job. Please try again.';
      try {
        const errorData = await response.json();
        const raw =
          (typeof errorData.error === 'string' && errorData.error) ||
          (typeof errorData.message === 'string' && errorData.message) ||
          (typeof errorData.title === 'string' && errorData.title) ||
          '';
        const messageLower = raw.toLowerCase();
        if (messageLower.includes('batchjobunavailable') || messageLower.includes('batchjobhttperror')) {
          errorMessage =
            'Unable to start the bulk QR email job. The batch job service may be unavailable. Please try again later.';
        } else if (messageLower.includes('emailhosturlprefix')) {
          errorMessage = 'App URL (email host) is required for QR email links. Refresh and try again.';
        } else if (messageLower.includes('payment batch cron') || messageLower.includes('are disabled')) {
          errorMessage =
            'Payment batch cron is disabled on the API. Restart adwiise-agent-service with the latest build (bulk QR email no longer requires that flag).';
        } else if (raw) {
          errorMessage = raw.replace(/error\./g, '').replace(/Error:/g, '').trim() || errorMessage;
        } else if (response.status === 503) {
          errorMessage =
            'Bulk QR email service unavailable (503). Ensure adwiise-agent-service and batch-jobs are running with the latest build.';
        } else if (response.status === 404) {
          errorMessage = 'Bulk QR email endpoint not found. Deploy the latest API and batch-jobs services.';
        }
      } catch {
        if (response.status === 503) {
          errorMessage =
            'Bulk QR email service unavailable (503). Ensure adwiise-agent-service and batch-jobs are running with the latest build.';
        } else if (response.status >= 500) {
          errorMessage = 'Server error occurred. Please try again later or contact support.';
        } else if (response.status === 404) {
          errorMessage = 'Bulk QR email endpoint not found. Deploy the latest API and batch-jobs services.';
        }
      }
      throw new Error(errorMessage);
    }

    return (await response.json()) as EventTicketQrBulkEmailResponse;
  } catch (error: any) {
    console.error('[triggerEventTicketQrBulkEmailServer] Error:', error);
    throw error;
  }
}
