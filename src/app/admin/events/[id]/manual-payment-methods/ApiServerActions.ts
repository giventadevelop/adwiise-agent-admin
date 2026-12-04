'use server';

import { resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type { EventManualPaymentMethodDTO } from '@/types';

const API_BASE_URL = getApiBaseUrl();

/** Every manual payment method row saved for the event (enabled or not). */
export async function fetchEventManualPaymentMethodsServer(
  eventId: number,
  eventTenantId?: string | null,
): Promise<EventManualPaymentMethodDTO[]> {
  const tenantId = await resolveAdminMutationTenantId(eventTenantId);
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-manual-payment-methods/event/${eventId}`, {
    headers: { 'X-Tenant-ID': tenantId },
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`[ Server ] Error fetching manual payment methods for event ${eventId}: ${response.status}`, body);
    throw new Error(`Failed to load manual payment methods. Status: ${response.status}`);
  }
  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

/**
 * Replaces the event's manual payment methods. Methods left out are removed; an empty list
 * clears the event's own setting so checkout falls back to the tenant methods.
 */
export async function saveEventManualPaymentMethodsServer(
  eventId: number,
  eventTenantId: string | null | undefined,
  methods: EventManualPaymentMethodDTO[],
): Promise<EventManualPaymentMethodDTO[]> {
  const tenantId = await resolveAdminMutationTenantId(eventTenantId);
  const payload = methods.map((m, index) => ({
    paymentMethodType: m.paymentMethodType,
    isEnabled: m.isEnabled,
    displayOrder: index,
    payeeName: m.payeeName?.trim() || null,
    paymentHandle: m.paymentHandle?.trim() || null,
    instructions: m.instructions?.trim() || null,
  }));
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-manual-payment-methods/event/${eventId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': tenantId },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`[ Server ] Error saving manual payment methods for event ${eventId}: ${response.status}`, body);
    throw new Error(`Failed to save manual payment methods. Status: ${response.status}`);
  }
  const data = await response.json();
  return Array.isArray(data) ? data : [];
}
