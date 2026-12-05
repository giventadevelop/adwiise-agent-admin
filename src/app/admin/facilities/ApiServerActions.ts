'use server';

import { appendAdminTenantFilter, resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getTenantId } from '@/lib/env';
import type {
  FacilityAvailabilityIntervalDTO,
  FacilityBlackoutDTO,
  FacilityBookingDTO,
  FacilityDepositIntentDTO,
  FacilityRatePlanDTO,
  FacilitySpaceDTO,
} from '@/types/facility';

const RESOURCES = new Set([
  'facility-spaces',
  'facility-rate-plans',
  'facility-blackouts',
  'facility-bookings',
]);

/** Max rows pulled per OR-branch when “All fields” search merges contains queries. */
const ALL_FIELDS_FETCH_SIZE = 200;

const ALL_FIELDS_BY_RESOURCE: Record<string, readonly string[]> = {
  'facility-spaces': [
    'name.contains',
    'slug.contains',
    'description.contains',
    'addressText.contains',
  ],
  'facility-rate-plans': ['label.contains', 'rateType.contains'],
  'facility-blackouts': ['reason.contains'],
  'facility-bookings': [
    'requesterName.contains',
    'requesterEmail.contains',
    'requesterPhone.contains',
    'organizationName.contains',
    'purpose.contains',
    'status.contains',
    'adminNotes.contains',
  ],
};

function assertResource(resource: string): string {
  if (!RESOURCES.has(resource)) {
    throw new Error(`Unknown facility resource: ${resource}`);
  }
  return resource;
}

function parseList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.content)) return record.content as T[];
  }
  return [];
}

export async function fetchFacilityListServer<T>(
  resource: string,
  page = 0,
  pageSize = 50,
  sort = 'id,desc',
  extra?: Record<string, string>
): Promise<{ rows: T[]; totalCount: number }> {
  const path = assertResource(resource);
  const params = new URLSearchParams({
    page: String(Math.max(0, page)),
    size: String(Math.max(1, pageSize)),
    sort,
  });
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value) params.set(key, value);
    }
  }
  await appendAdminTenantFilter(params);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/${path}?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Failed to load ${path}: ${res.status}`);
  }
  const totalHeader = res.headers.get('x-total-count') || res.headers.get('X-Total-Count');
  const rows = parseList<T>(await res.json());
  const totalCount = totalHeader ? Number(totalHeader) : rows.length;
  return { rows, totalCount: Number.isFinite(totalCount) ? totalCount : rows.length };
}

/**
 * List with optional named criteria (AND) and/or All-fields OR search across contains keys.
 * All-fields uses merge-by-id then client page slice (same pattern as event contacts).
 */
export async function fetchFacilityListWithSearchServer<T extends { id?: number | null }>(
  resource: string,
  page = 0,
  pageSize = 10,
  sort = 'id,desc',
  options?: {
    allFieldsQuery?: string;
    fieldFilters?: Record<string, string>;
  }
): Promise<{ rows: T[]; totalCount: number }> {
  const path = assertResource(resource);
  const fieldFilters: Record<string, string> = {};
  if (options?.fieldFilters) {
    for (const [key, value] of Object.entries(options.fieldFilters)) {
      const trimmed = value?.trim();
      if (trimmed) fieldFilters[key] = trimmed;
    }
  }

  const allQ = options?.allFieldsQuery?.trim() || '';
  const allKeys = ALL_FIELDS_BY_RESOURCE[path] || [];

  if (!allQ || allKeys.length === 0) {
    return fetchFacilityListServer<T>(path, page, pageSize, sort, fieldFilters);
  }

  const variants = searchQueryVariants(allQ);
  const settled = await Promise.allSettled(
    variants.flatMap((variant) =>
      allKeys.map(async (field) => {
        const { rows } = await fetchFacilityListServer<T>(path, 0, ALL_FIELDS_FETCH_SIZE, sort, {
          ...fieldFilters,
          [field]: variant,
        });
        return rows;
      })
    )
  );

  const groups = settled
    .filter((r): r is PromiseFulfilledResult<T[]> => r.status === 'fulfilled')
    .map((r) => r.value);
  const merged = mergeById(groups);
  const sliced = slicePage(merged, page, pageSize);
  return { rows: sliced.data, totalCount: sliced.totalCount };
}

export async function saveFacilitySpaceServer(payload: FacilitySpaceDTO): Promise<FacilitySpaceDTO> {
  return saveRecord('facility-spaces', payload);
}

export async function saveFacilityRatePlanServer(payload: FacilityRatePlanDTO): Promise<FacilityRatePlanDTO> {
  return saveRecord('facility-rate-plans', payload);
}

export async function saveFacilityBlackoutServer(payload: FacilityBlackoutDTO): Promise<FacilityBlackoutDTO> {
  return saveRecord('facility-blackouts', payload);
}

async function saveRecord<T extends { id?: number | null; tenantId?: string }>(
  resource: string,
  payload: T
): Promise<T> {
  const path = assertResource(resource);
  const tenantId = await resolveAdminMutationTenantId(payload.tenantId);
  const id = payload.id;
  const isUpdate = id != null && Number(id) > 0;
  const now = new Date().toISOString();
  // JHipster facility_* tables require non-null created_at / updated_at on insert
  const stamped = isUpdate
    ? { ...payload, id, tenantId, updatedAt: now }
    : stampCreateTimestamps({ ...payload, id: undefined, tenantId } as Record<string, unknown>);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/${path}${isUpdate ? `/${id}` : ''}`,
    {
      method: isUpdate ? 'PATCH' : 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': isUpdate ? 'application/merge-patch+json' : 'application/json',
        'X-Tenant-ID': tenantId,
      },
      body: JSON.stringify(stamped),
    }
  );
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `Failed to save ${path}: ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function deleteFacilityRecordServer(resource: string, id: number): Promise<void> {
  const path = assertResource(resource);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/${path}/${id}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Failed to delete ${path}/${id}: ${res.status}`);
  }
}

export async function createFacilityBookingRequestServer(
  payload: FacilityBookingDTO
): Promise<FacilityBookingDTO> {
  let tenantId: string;
  try {
    tenantId = await resolveAdminMutationTenantId(payload.tenantId);
  } catch {
    tenantId = payload.tenantId || getTenantId();
  }
  const body = stampCreateTimestamps({
    ...payload,
    tenantId,
    id: undefined,
  } as Record<string, unknown>);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-bookings`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-Tenant-ID': tenantId,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to create booking: ${res.status}`);
  }
  return (await res.json()) as FacilityBookingDTO;
}

/** Public rental request — uses env tenant, no admin role required. */
export async function createPublicFacilityBookingServer(
  payload: Omit<FacilityBookingDTO, 'tenantId' | 'status'> & { tenantId?: string }
): Promise<FacilityBookingDTO> {
  const tenantId = payload.tenantId || getTenantId();
  return createFacilityBookingRequestServer({
    ...payload,
    tenantId,
    status: 'REQUESTED',
    quotedAmount: payload.quotedAmount ?? 0,
    depositAmount: payload.depositAmount ?? 0,
    currency: payload.currency || 'USD',
  } as FacilityBookingDTO);
}

export async function approveFacilityBookingServer(
  id: number,
  adminNotes?: string
): Promise<FacilityBookingDTO> {
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-bookings/${id}/approve`, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminNotes: adminNotes || '' }),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to approve booking: ${res.status}`);
  }
  return (await res.json()) as FacilityBookingDTO;
}

export async function denyFacilityBookingServer(
  id: number,
  adminNotes?: string
): Promise<FacilityBookingDTO> {
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-bookings/${id}/deny`, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminNotes: adminNotes || '' }),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to deny booking: ${res.status}`);
  }
  return (await res.json()) as FacilityBookingDTO;
}

export async function createFacilityDepositIntentServer(id: number): Promise<FacilityDepositIntentDTO> {
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-bookings/${id}/create-deposit-intent`,
    {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }
  );
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to create deposit intent: ${res.status}`);
  }
  return (await res.json()) as FacilityDepositIntentDTO;
}

export async function fetchFacilityAvailabilityServer(
  spaceId: number,
  from: string,
  to: string
): Promise<FacilityAvailabilityIntervalDTO[]> {
  const params = new URLSearchParams({ from, to });
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-spaces/${spaceId}/availability?${params.toString()}`,
    { method: 'GET', cache: 'no-store' }
  );
  if (!res.ok) {
    throw new Error(`Failed to load availability: ${res.status}`);
  }
  return parseList<FacilityAvailabilityIntervalDTO>(await res.json());
}

export async function confirmFacilityDepositServer(
  paymentIntentId: string,
  chargeId?: string
): Promise<FacilityBookingDTO | null> {
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-bookings/confirm-deposit`, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentIntentId, chargeId }),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to confirm deposit: ${res.status}`);
  }
  return (await res.json()) as FacilityBookingDTO;
}
