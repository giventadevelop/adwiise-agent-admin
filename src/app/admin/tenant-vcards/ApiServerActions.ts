'use server';

import { appendAdminTenantFilter, resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';
import { getApiBaseUrl, getDefaultPageSize } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type { TenantVcardDTO } from '@/types';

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
  'firstName',
  'lastName',
  'displayName',
  'jobTitle',
  'organizationName',
  'department',
  'workPhone',
  'mobilePhone',
  'email',
  'websiteUrl',
  'addressLine1',
  'addressLine2',
  'city',
  'stateProvince',
  'zipCode',
  'country',
  'photoUrl',
  'note',
  'downloadFilename',
  'customVcfUrl',
] as const;

export interface FetchTenantVcardsResult {
  items: TenantVcardDTO[];
  totalCount: number;
}

export async function fetchTenantVcardsServer(
  page: number = 0,
  size: number = getDefaultPageSize(),
  tenantId?: string,
  sort: string = 'isPrimary,desc'
): Promise<FetchTenantVcardsResult> {
  const params = new URLSearchParams();
  await appendAdminTenantFilter(params, tenantId);
  params.append('sort', sort);
  params.append('sort', 'id,asc');
  params.append('page', page.toString());
  params.append('size', size.toString());

  const url = `${getApiBaseUrl()}/api/tenant-vcards?${params.toString()}`;
  const res = await fetchWithJwtRetry(url, { cache: 'no-store' });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to fetch vCards (${res.status})`));
  }

  const headerTotal = res.headers.get('x-total-count') ?? res.headers.get('X-Total-Count');
  const data = await res.json();

  let items: TenantVcardDTO[] = [];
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

export async function createTenantVcardServer(
  vcard: Omit<TenantVcardDTO, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>,
  tenantId?: string
): Promise<TenantVcardDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);

  const payloadBase: Record<string, unknown> = {
    tenantId: tid,
    slug: (vcard.slug || 'primary').trim().toLowerCase(),
    isPrimary: Boolean(vcard.isPrimary),
    isActive: vcard.isActive ?? true,
    enableQrCode: vcard.enableQrCode ?? true,
    includeSocialLinks: vcard.includeSocialLinks ?? true,
  };

  for (const field of OPTIONAL_TEXT_FIELDS) {
    const raw = vcard[field];
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    payloadBase[field] = trimmed ? trimmed : null;
  }

  const payload = stampCreateTimestamps(payloadBase);
  const url = `${getApiBaseUrl()}/api/tenant-vcards`;
  const res = await fetchWithJwtRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to create vCard (${res.status})`));
  }

  return await res.json();
}

export async function updateTenantVcardServer(
  id: number,
  vcard: Partial<TenantVcardDTO>,
  tenantId?: string
): Promise<TenantVcardDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);

  const payload: Record<string, unknown> = {
    id,
    updatedAt: new Date().toISOString(),
  };

  if (tid != null) payload.tenantId = tid;
  if ('slug' in vcard && vcard.slug != null) payload.slug = vcard.slug.trim().toLowerCase();
  if ('isPrimary' in vcard) payload.isPrimary = Boolean(vcard.isPrimary);
  if ('isActive' in vcard) payload.isActive = Boolean(vcard.isActive);
  if ('enableQrCode' in vcard) payload.enableQrCode = Boolean(vcard.enableQrCode);
  if ('includeSocialLinks' in vcard) payload.includeSocialLinks = Boolean(vcard.includeSocialLinks);

  for (const field of OPTIONAL_TEXT_FIELDS) {
    if (field in vcard) {
      const raw = vcard[field];
      payload[field] = typeof raw === 'string' ? raw.trim() : '';
    }
  }

  const url = `${getApiBaseUrl()}/api/tenant-vcards/${id}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to update vCard (${res.status})`));
  }

  return await res.json();
}

export async function deleteTenantVcardServer(id: number): Promise<void> {
  const url = `${getApiBaseUrl()}/api/tenant-vcards/${id}`;
  const res = await fetchWithJwtRetry(url, { method: 'DELETE' });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(extractErrorMessage(body, `Failed to delete vCard (${res.status})`));
  }
}
