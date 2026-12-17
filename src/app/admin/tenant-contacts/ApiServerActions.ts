'use server';

import { appendAdminTenantFilter, resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';
import { getApiBaseUrl, getDefaultPageSize } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type { TenantContactDTO } from '@/types';

function extractErrorMessage(body: string, fallback: string): string {
  try {
    const parsed = JSON.parse(body);
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.detail === 'string' && parsed.detail.trim()) return parsed.detail.trim();
      if (typeof parsed.title === 'string' && parsed.title.trim()) return parsed.title.trim();
      if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message.trim();
    }
  } catch {
    // ignore non-JSON body
  }
  return body?.trim() || fallback;
}

const OPTIONAL_TEXT_FIELDS = [
  'contactPersonName',
  'description',
  'email',
  'phone',
  'tollFreePhone',
  'whatsappUrl',
  'chatUrl',
  'chatLabel',
  'websiteUrl',
  'address',
  'hoursText',
] as const;

export interface FetchTenantContactsResult {
  items: TenantContactDTO[];
  totalCount: number;
}

/**
 * Fetch tenant contacts for the current tenant (or explicit tenant scope) with pagination.
 */
export async function fetchTenantContactsServer(
  page: number = 0,
  size: number = getDefaultPageSize(),
  tenantId?: string,
  sort: string = 'priorityRanking,asc'
): Promise<FetchTenantContactsResult> {
  const params = new URLSearchParams();
  await appendAdminTenantFilter(params, tenantId);
  params.append('sort', sort);
  params.append('page', page.toString());
  params.append('size', size.toString());

  const url = `${getApiBaseUrl()}/api/tenant-contacts?${params.toString()}`;
  const res = await fetchWithJwtRetry(url, { cache: 'no-store' });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to fetch tenant contacts (${res.status})`));
  }

  const headerTotal = res.headers.get('x-total-count') ?? res.headers.get('X-Total-Count');
  const data = await res.json();

  let items: TenantContactDTO[] = [];
  let totalCount = 0;

  if (data && typeof data === 'object' && 'content' in data && Array.isArray(data.content)) {
    items = data.content;
    totalCount = typeof data.totalElements === 'number' ? data.totalElements : items.length;
  } else if (Array.isArray(data)) {
    items = data;
    totalCount = headerTotal != null ? Number(headerTotal) : items.length;
  }

  return { items, totalCount: Number.isFinite(totalCount) ? totalCount : items.length };
}

/**
 * Fetch count of tenant contacts for the current tenant.
 */
export async function fetchTenantContactsCountServer(tenantId?: string): Promise<number> {
  const params = new URLSearchParams();
  await appendAdminTenantFilter(params, tenantId);

  const url = `${getApiBaseUrl()}/api/tenant-contacts/count?${params.toString()}`;
  const res = await fetchWithJwtRetry(url, { cache: 'no-store' });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to fetch tenant contacts count (${res.status})`));
  }

  const count = await res.json();
  return typeof count === 'number' ? count : Number(count ?? 0);
}

/**
 * Create a new tenant contact.
 */
export async function createTenantContactServer(
  contact: Omit<TenantContactDTO, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>,
  tenantId?: string
): Promise<TenantContactDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);

  const payloadBase: Record<string, unknown> = {
    tenantId: tid,
    departmentName: contact.departmentName.trim(),
    contactType: (contact.contactType || 'DEPARTMENT').toString().trim().toUpperCase(),
    isPublic: contact.isPublic ?? true,
    isActive: contact.isActive ?? true,
    priorityRanking: Number.isFinite(Number(contact.priorityRanking)) ? Number(contact.priorityRanking) : 0,
  };

  for (const field of OPTIONAL_TEXT_FIELDS) {
    const raw = contact[field];
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    payloadBase[field] = trimmed ? trimmed : null;
  }

  const payload = stampCreateTimestamps(payloadBase);
  const url = `${getApiBaseUrl()}/api/tenant-contacts`;
  const res = await fetchWithJwtRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to create tenant contact (${res.status})`));
  }

  return await res.json();
}

/**
 * Update an existing tenant contact via PATCH (merge-patch+json).
 * Cleared optional string fields are sent as '' so MapStruct applies them and the service converts them to null.
 */
export async function updateTenantContactServer(
  id: number,
  contact: Partial<TenantContactDTO>,
  tenantId?: string
): Promise<TenantContactDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);

  const payload: Record<string, unknown> = {
    id,
    updatedAt: new Date().toISOString(),
  };

  if (tid != null) payload.tenantId = tid;
  if ('departmentName' in contact && contact.departmentName != null) {
    payload.departmentName = contact.departmentName.trim();
  }
  if ('contactType' in contact && contact.contactType != null) {
    payload.contactType = contact.contactType.toString().trim().toUpperCase();
  }
  if ('isPublic' in contact) payload.isPublic = Boolean(contact.isPublic);
  if ('isActive' in contact) payload.isActive = Boolean(contact.isActive);
  if ('priorityRanking' in contact && contact.priorityRanking != null) {
    payload.priorityRanking = Number(contact.priorityRanking);
  }

  for (const field of OPTIONAL_TEXT_FIELDS) {
    if (field in contact) {
      const raw = contact[field];
      payload[field] = typeof raw === 'string' ? raw.trim() : '';
    }
  }

  const url = `${getApiBaseUrl()}/api/tenant-contacts/${id}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to update tenant contact (${res.status})`));
  }

  return await res.json();
}

/**
 * Delete a tenant contact by ID.
 */
export async function deleteTenantContactServer(id: number): Promise<void> {
  const url = `${getApiBaseUrl()}/api/tenant-contacts/${id}`;
  const res = await fetchWithJwtRetry(url, { method: 'DELETE' });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to delete tenant contact (${res.status})`));
  }
}
