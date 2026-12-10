'use server';

import {
  appendAdminTenantFilter,
  headersForAdminTenantScope,
  resolveAdminMutationTenantId,
} from '@/app/admin/adminAccessServer';
import { mapFacilityBookingApiError } from '@adwiise/site-features/facility-rentals';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';
import { facilityManualPaymentApiError } from '@/lib/facilityManualPaymentApiError';
import { appendUploadFile, type UploadFileInput } from '@/lib/media/stagedUploadField';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getTenantId } from '@/lib/env';
import type {
  FacilityAmenityCatalogDTO,
  FacilityAvailabilityIntervalDTO,
  FacilityBlackoutDTO,
  FacilityBookingDTO,
  FacilityDepositIntentDTO,
  FacilityManualPaymentMethodDTO,
  FacilityManualPaymentRequestDTO,
  FacilityRatePlanDTO,
  FacilitySpaceDTO,
  ManualPaymentMethodType,
} from '@/types/facility';
import type { EventMediaDTO, GalleryAlbumDTO } from '@/types';

/** Prefer human-readable Problem Detail title/detail over raw JSON for upload failures. */
function messageFromApiErrorBody(body: string, fallback: string): string {
  const text = (body || '').trim();
  if (!text) return fallback;
  try {
    const json = JSON.parse(text) as {
      title?: string;
      detail?: string;
      message?: string;
    };
    const title = typeof json.title === 'string' ? json.title.trim() : '';
    const detail = typeof json.detail === 'string' ? json.detail.trim() : '';
    // Prefer detail when it carries the real reason; skip generic "Bad Request" titles.
    if (detail && detail !== 'null' && !detail.startsWith('400 BAD_REQUEST')) {
      return detail;
    }
    if (title && title.toLowerCase() !== 'bad request') {
      return title;
    }
    if (typeof json.message === 'string' && json.message.trim() && !json.message.startsWith('error.')) {
      return json.message.trim();
    }
  } catch {
    // not JSON — return body as-is
  }
  return text.length > 500 ? `${text.slice(0, 500)}…` : text;
}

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
  extra?: Record<string, string>,
  /** Admin bar / `?tenant=` — required so lists match the selected tenant, not only the session cookie. */
  tenantId?: string | null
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
  const scopedTenant =
    tenantId && tenantId !== '__all__' ? tenantId : undefined;
  await appendAdminTenantFilter(params, scopedTenant);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/${path}?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: await headersForAdminTenantScope(scopedTenant),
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
    tenantId?: string | null;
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
  const tenantId = options?.tenantId;

  if (!allQ || allKeys.length === 0) {
    return fetchFacilityListServer<T>(path, page, pageSize, sort, fieldFilters, tenantId);
  }

  const variants = searchQueryVariants(allQ);
  const settled = await Promise.allSettled(
    variants.flatMap((variant) =>
      allKeys.map(async (field) => {
        const { rows } = await fetchFacilityListServer<T>(
          path,
          0,
          ALL_FIELDS_FETCH_SIZE,
          sort,
          {
            ...fieldFilters,
            [field]: variant,
          },
          tenantId
        );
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

function isFacilitySpaceSlugUniqueViolation(bodyText: string): boolean {
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('ux_facility_space__tenant_slug') ||
    (lower.includes('duplicate key') && lower.includes('key (tenant_id, slug)'))
  );
}

function normalizeFacilitySpaceSlug(raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  return slug || 'space';
}

/**
 * Pick a tenant-unique slug for create. If `community-center` exists, try
 * `community-center-2`, then `-3`, … (matches ux_facility_space__tenant_slug).
 */
async function allocateUniqueFacilitySpaceSlug(
  desiredSlug: string,
  tenantId: string
): Promise<string> {
  const base = normalizeFacilitySpaceSlug(desiredSlug);
  for (let n = 0; n < 50; n++) {
    const candidate =
      n === 0
        ? base
        : `${base.slice(0, Math.max(1, 120 - String(n + 1).length - 1))}-${n + 1}`;
    const { rows } = await fetchFacilityListServer<FacilitySpaceDTO>(
      'facility-spaces',
      0,
      5,
      'id,asc',
      { 'slug.equals': candidate },
      tenantId
    );
    const taken = rows.some((r) => (r.slug || '').toLowerCase() === candidate);
    if (!taken) return candidate;
  }
  return `${base.slice(0, 100)}-${Date.now()}`;
}

async function saveFacilitySpaceServerImpl(payload: FacilitySpaceDTO): Promise<FacilitySpaceDTO> {
  const isUpdate = payload.id != null && Number(payload.id) > 0;
  const trimmedName = (payload.name || '').trim();
  if (!trimmedName) {
    throw new Error('Name is required.');
  }
  // Same rule as the admin form: renters see address, contact and capacity on the public tile.
  const missing: string[] = [];
  if (!(payload.addressText || '').trim()) missing.push('address / location');
  const email = (payload.contactEmail || '').trim();
  if (!email) missing.push('contact email');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid contact email address.');
  if (payload.capacity == null || !Number.isFinite(Number(payload.capacity)) || Number(payload.capacity) < 1) {
    missing.push('capacity');
  }
  if (missing.length) {
    throw new Error(`Please fill in: ${missing.join(', ')}.`);
  }

  const tenantId = await resolveAdminMutationTenantId(payload.tenantId);
  const { rows: nameMatches } = await fetchFacilityListServer<FacilitySpaceDTO>(
    'facility-spaces',
    0,
    50,
    'id,asc',
    { 'name.equals': trimmedName },
    tenantId
  );
  const selfId = isUpdate ? Number(payload.id) : null;
  // Only enforce unique names on create or when the name actually changes. Older tenants can
  // already have two spaces with the same name (created as slug -2 before this rule); editing one
  // of them (e.g. to attach a gallery album) must not be blocked by its twin.
  let nameChanged = true;
  if (isUpdate && selfId != null) {
    const current = await fetchFacilitySpaceByIdServer(selfId, tenantId).catch(() => null);
    nameChanged = !current || (current.name || '').trim().toLowerCase() !== trimmedName.toLowerCase();
  }
  const nameTaken = nameChanged && nameMatches.some((r) => {
    if (selfId != null && Number(r.id) === selfId) return false;
    return (r.name || '').trim().toLowerCase() === trimmedName.toLowerCase();
  });
  if (nameTaken) {
    throw new Error(
      `A space named "${trimmedName}" already exists for this tenant. Choose a unique name.`
    );
  }

  let toSave = {
    ...payload,
    name: trimmedName,
    tenantId: isUpdate ? payload.tenantId || tenantId : tenantId,
    slug: normalizeFacilitySpaceSlug(payload.slug || trimmedName || 'space'),
  };

  if (!isUpdate) {
    toSave = {
      ...toSave,
      tenantId,
      slug: await allocateUniqueFacilitySpaceSlug(toSave.slug, tenantId),
    };
  }

  return saveRecord('facility-spaces', toSave);
}

/** Active amenity catalog (global + optional tenant overrides). */
export async function fetchFacilityAmenityCatalogServer(
  tenantId?: string | null
): Promise<FacilityAmenityCatalogDTO[]> {
  const qs = new URLSearchParams();
  const tid = tenantId?.trim();
  if (tid && tid !== '__all__') qs.set('tenantId', tid);
  const url = `${getApiBaseUrl()}/api/facility-amenity-catalogs${qs.toString() ? `?${qs}` : ''}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'GET',
    headers: await headersForAdminTenantScope(),
    cache: 'no-store',
  });
  if (!res.ok) {
    console.error('[facilities] amenity catalog fetch failed', res.status);
    return [];
  }
  const data = await res.json();
  return Array.isArray(data) ? (data as FacilityAmenityCatalogDTO[]) : [];
}

/** Tenant gallery albums for space album picker. */
export async function fetchFacilityGalleryAlbumsServer(
  tenantId?: string | null
): Promise<GalleryAlbumDTO[]> {
  const params = new URLSearchParams({
    page: '0',
    size: '200',
    sort: 'title,asc',
  });
  const tid = tenantId?.trim();
  if (tid && tid !== '__all__') {
    params.set('tenantId.equals', tid);
  }
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/gallery-albums?${params.toString()}`, {
    method: 'GET',
    headers: await headersForAdminTenantScope(),
    cache: 'no-store',
  });
  if (!res.ok) {
    console.error('[facilities] gallery albums fetch failed', res.status);
    return [];
  }
  const data = await res.json();
  return Array.isArray(data) ? (data as GalleryAlbumDTO[]) : [];
}

/** Public album media for facility space gallery strip. */
export async function fetchFacilityAlbumMediaServer(
  albumId: number,
  tenantId?: string | null
): Promise<EventMediaDTO[]> {
  if (!Number.isFinite(albumId) || albumId <= 0) return [];
  const params = new URLSearchParams({
    'albumId.equals': String(albumId),
    'isPublic.equals': 'true',
    sort: 'displayOrder,asc',
    size: '50',
  });
  const tid = tenantId?.trim();
  if (tid && tid !== '__all__') {
    params.set('tenantId.equals', tid);
  }
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/event-medias?${params.toString()}`, {
    method: 'GET',
    headers: await headersForAdminTenantScope(tid && tid !== '__all__' ? tid : undefined),
    cache: 'no-store',
  });
  if (!res.ok) {
    console.error('[facilities] album media fetch failed', albumId, res.status);
    return [];
  }
  const data = await res.json();
  return Array.isArray(data) ? (data as EventMediaDTO[]) : [];
}

/**
 * Upload email/hero header image for a facility space (multipart → backend S3).
 * Accepts a File or staged S3 ref (from stageFileIfLarge) so large images skip the Next body cap.
 */
export async function uploadFacilitySpaceEmailHeaderImageServer(
  spaceId: number,
  file: UploadFileInput,
  explicitTenantId?: string | null
): Promise<FacilitySpaceDTO> {
  if (!Number.isFinite(spaceId) || spaceId <= 0) {
    throw new Error('Valid facility space id is required to upload an email header image');
  }
  const tenantId = await resolveAdminMutationTenantId(explicitTenantId);
  const scopeHeaders = await headersForAdminTenantScope(explicitTenantId);
  const headers: Record<string, string> = { ...scopeHeaders, 'X-Tenant-ID': tenantId };
  delete headers['Content-Type'];
  delete headers['content-type'];

  const formData = new FormData();
  appendUploadFile(formData, 'file', file);

  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-spaces/${spaceId}/upload/email-header-image`,
    {
      method: 'POST',
      body: formData,
      headers,
      // Match campus banner — large staged copies can exceed 60s
      timeout: 180000,
    }
  );
  if (!res.ok) {
    throw new Error(
      messageFromApiErrorBody(await res.text(), `Failed to upload email header image: ${res.status}`)
    );
  }
  return (await res.json()) as FacilitySpaceDTO;
}

/**
 * Clear space email/cover header image.
 * Backend MapStruct partialUpdate IGNORES null fields — must send empty string.
 */
export async function clearFacilitySpaceEmailHeaderImageServer(
  spaceId: number,
  tenantId?: string | null
): Promise<FacilitySpaceDTO> {
  if (!Number.isFinite(spaceId) || spaceId <= 0) {
    throw new Error('Valid facility space id is required to clear the email header image');
  }
  const resolvedTenantId = await resolveAdminMutationTenantId(tenantId);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-spaces/${spaceId}`, {
    method: 'PATCH',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/merge-patch+json',
      'X-Tenant-ID': resolvedTenantId,
    },
    body: JSON.stringify({
      id: spaceId,
      tenantId: resolvedTenantId,
      emailHeaderImageUrl: '',
      updatedAt: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to clear email header image: ${res.status}`);
  }
  return (await res.json()) as FacilitySpaceDTO;
}

/** Shared campus/facility-rentals hero on tenant_settings (public page banner). */
export async function fetchFacilityRentalsHeroServer(
  explicitTenantId?: string | null
): Promise<{
  settingsId: number | null;
  url: string | null;
}> {
  try {
    const tenantId = await resolveAdminMutationTenantId(explicitTenantId);
    const params = new URLSearchParams({ 'tenantId.equals': tenantId, size: '1' });
    const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/tenant-settings?${params.toString()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': tenantId },
    });
    if (!res.ok) {
      throw new Error((await res.text()) || `Failed to load tenant settings: ${res.status}`);
    }
    const data = (await res.json()) as unknown;
    const rows = Array.isArray(data) ? data : [];
    const row = rows.find(
      (r: { tenantId?: string }) => r?.tenantId?.trim() === tenantId
    ) as { id?: number; facilityRentalsHeroImageUrl?: string | null } | undefined;
    if (!row?.id) return { settingsId: null, url: null };
    const url = row.facilityRentalsHeroImageUrl?.trim() || null;
    return { settingsId: Number(row.id), url };
  } catch (err) {
    console.warn('[facilities] fetchFacilityRentalsHeroServer:', err);
    return { settingsId: null, url: null };
  }
}

export async function uploadFacilityRentalsHeroImageServer(
  file: UploadFileInput,
  explicitTenantId?: string | null
): Promise<{ settingsId: number | null; url: string }> {
  const tenantId = await resolveAdminMutationTenantId(explicitTenantId);
  const scopeHeaders = await headersForAdminTenantScope(explicitTenantId);
  const headers: Record<string, string> = { ...scopeHeaders, 'X-Tenant-ID': tenantId };
  delete headers['Content-Type'];
  delete headers['content-type'];

  const formData = new FormData();
  appendUploadFile(formData, 'file', file);

  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/tenant-settings/upload/facility-rentals-hero-image?tenantId=${encodeURIComponent(tenantId)}`,
    {
      method: 'POST',
      body: formData,
      headers,
      timeout: 180000,
    }
  );
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to upload facility rentals hero image: ${res.status}`);
  }
  const data = (await res.json()) as {
    id?: number;
    facilityRentalsHeroImageUrl?: string | null;
  };
  const url = data.facilityRentalsHeroImageUrl?.trim() || '';
  if (!url) throw new Error('Upload succeeded but no facility rentals hero URL was returned');
  return { settingsId: data.id != null ? Number(data.id) : null, url };
}

export async function clearFacilityRentalsHeroImageServer(
  settingsId: number,
  explicitTenantId?: string | null
): Promise<void> {
  if (!Number.isFinite(settingsId) || settingsId <= 0) {
    throw new Error('Valid tenant settings id is required to clear the facility rentals hero');
  }
  const tenantId = await resolveAdminMutationTenantId(explicitTenantId);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/tenant-settings/${settingsId}`, {
    method: 'PATCH',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/merge-patch+json',
      'X-Tenant-ID': tenantId,
    },
    body: JSON.stringify({
      id: settingsId,
      tenantId,
      facilityRentalsHeroImageUrl: '',
      updatedAt: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to clear facility rentals hero: ${res.status}`);
  }
}

/**
 * Rows tied to one space must carry that space's tenant. Without this, a create with an empty
 * tenantId fell back to the admin cookie tenant (e.g. keralacenter_org_9 while the page showed
 * ?tenant=kcnj_parsippany_8), so the blackout/rate never applied to the space and was hidden
 * from the tenant's own list.
 */
async function tenantForSpaceScopedRow(
  facilitySpaceId: number | null | undefined,
  requestedTenantId?: string | null
): Promise<string | undefined> {
  const requested = requestedTenantId?.trim() || undefined;
  if (facilitySpaceId == null || !Number.isFinite(Number(facilitySpaceId))) return requested;
  const space = await fetchFacilitySpaceByIdServer(Number(facilitySpaceId), requested);
  if (!space) throw new Error('The selected space was not found. Refresh the page and try again.');
  const spaceTenant = space.tenantId?.trim();
  if (requested && spaceTenant && requested !== '__all__' && requested !== spaceTenant) {
    throw new Error('The selected space belongs to a different tenant. Pick a space for this tenant.');
  }
  return spaceTenant || requested;
}

function assertValidRange(startAt?: string | null, endAt?: string | null) {
  const start = Date.parse(String(startAt || ''));
  const end = Date.parse(String(endAt || ''));
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    throw new Error('Enter both a start and an end date/time.');
  }
  if (end <= start) {
    throw new Error('The end must be after the start.');
  }
}

async function saveFacilityRatePlanServerImpl(payload: FacilityRatePlanDTO): Promise<FacilityRatePlanDTO> {
  const tenantId = await tenantForSpaceScopedRow(payload.facilitySpaceId, payload.tenantId);
  return saveRecord('facility-rate-plans', { ...payload, tenantId: tenantId ?? '' });
}

async function saveFacilityBlackoutServerImpl(payload: FacilityBlackoutDTO): Promise<FacilityBlackoutDTO> {
  assertValidRange(payload.startAt, payload.endAt);
  const tenantId = await tenantForSpaceScopedRow(payload.facilitySpaceId, payload.tenantId);
  return saveRecord('facility-blackouts', { ...payload, tenantId: tenantId ?? '' });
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
    if (path === 'facility-spaces' && isFacilitySpaceSlugUniqueViolation(detail)) {
      throw new Error(
        'A space with this slug already exists for this tenant. Change the slug (or name) and try again.'
      );
    }
    throw new Error(
      messageFromApiErrorBody(detail, `Failed to save ${path}: ${res.status}`)
    );
  }
  return (await res.json()) as T;
}

async function deleteFacilityRecordServerImpl(resource: string, id: number): Promise<void> {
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
    throw new Error(mapFacilityBookingApiError((await res.text()) || `Failed to create booking: ${res.status}`));
  }
  return (await res.json()) as FacilityBookingDTO;
}

/** Public rental request — uses env tenant, no admin role required. */
export async function createPublicFacilityBookingServer(
  payload: Omit<FacilityBookingDTO, 'tenantId' | 'status'> & { tenantId?: string }
): Promise<FacilityBookingDTO> {
  const tenantId = payload.tenantId || getTenantId();
  try {
    return await createFacilityBookingRequestServer({
      ...payload,
      tenantId,
      status: 'REQUESTED',
      quotedAmount: payload.quotedAmount ?? 0,
      depositAmount: payload.depositAmount ?? 0,
      currency: payload.currency || 'USD',
    } as FacilityBookingDTO);
  } catch (error) {
    throw new Error(mapFacilityBookingApiError(error));
  }
}

export type AdminCreateFacilityBookingInput = {
  facilitySpaceId: number;
  ratePlanId?: number | null;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string | null;
  organizationName?: string | null;
  purpose?: string | null;
  startAt: string;
  endAt: string;
  manualPaymentMethodType?: string | null;
  tenantId?: string | null;
};

/**
 * Admin create booking on behalf of a customer. Re-reads active spaces/rates, builds quote
 * server-side (never trusts client amounts), creates REQUESTED booking, and optionally creates
 * a facility manual payment (service auto-sends confirmation email).
 */
export async function createFacilityBookingAsAdminServer(
  input: AdminCreateFacilityBookingInput
): Promise<{ booking: FacilityBookingDTO; manualPaymentCreated: boolean }> {
  const {
    buildFacilityBooking,
    mapFacilityBookingApiError: mapPkgError,
    ratePlansForSpace,
    validateFacilityBookingRequest,
  } = await import('@adwiise/site-features/facility-rentals');

  const tenantId = await resolveAdminMutationTenantId(input.tenantId);
  const [spacesResult, ratesResult] = await Promise.all([
    fetchFacilityListServer<FacilitySpaceDTO>('facility-spaces', 0, 200, 'sortOrder,asc', undefined, tenantId),
    fetchFacilityListServer<FacilityRatePlanDTO>('facility-rate-plans', 0, 200, 'id,asc', undefined, tenantId),
  ]);
  const activeSpaces = spacesResult.rows.filter((s) => s.isActive !== false);
  const space = activeSpaces.find((s) => Number(s.id) === Number(input.facilitySpaceId));
  if (!space) {
    throw new Error('Selected space was not found or is inactive');
  }

  const activeRates = ratesResult.rows.filter((r) => r.isActive !== false);
  const spaceRates = ratePlansForSpace(activeRates, space.id);
  const bookingInput = {
    facilitySpaceId: Number(input.facilitySpaceId),
    ratePlanId: input.ratePlanId ?? null,
    requesterName: input.requesterName,
    requesterEmail: input.requesterEmail,
    requesterPhone: input.requesterPhone ?? null,
    organizationName: input.organizationName ?? null,
    purpose: input.purpose ?? null,
    startAt: input.startAt,
    endAt: input.endAt,
    manualPaymentMethodType: input.manualPaymentMethodType ?? null,
  };
  const fieldErrors = validateFacilityBookingRequest(bookingInput, {
    ratePlanCount: spaceRates.length,
    options: { requireRatePlan: spaceRates.length > 0, requirePhoneField: false },
  });
  let rate = null as (typeof spaceRates)[number] | null;
  if (input.ratePlanId != null && input.ratePlanId !== ('' as unknown)) {
    rate = spaceRates.find((r) => Number(r.id) === Number(input.ratePlanId)) ?? null;
    if (!rate) fieldErrors.ratePlanId = 'Select a valid rate plan';
  }
  if (Object.keys(fieldErrors).length) {
    throw new Error(Object.values(fieldErrors)[0] as string);
  }

  const built = buildFacilityBooking(tenantId, bookingInput, rate, {
    requireRatePlan: spaceRates.length > 0,
    requirePhoneField: false,
  });

  let booking: FacilityBookingDTO;
  try {
    booking = await createFacilityBookingRequestServer({
      ...built,
      tenantId,
      status: 'REQUESTED',
    } as FacilityBookingDTO);
  } catch (error) {
    throw new Error(mapPkgError(error));
  }

  const methodType = (input.manualPaymentMethodType || '').trim();
  if (!methodType || booking.id == null) {
    return { booking, manualPaymentCreated: false };
  }

  const mode = space.paymentFlowMode || 'OFF';
  const manualAllowed =
    mode === 'MANUAL_ONLY' || mode === 'HYBRID' || space.manualPaymentEnabled === true;
  if (!manualAllowed) {
    return { booking, manualPaymentCreated: false };
  }

  try {
    const methods = await fetchFacilityManualPaymentMethodsCheckoutServer(
      Number(space.id),
      tenantId
    );
    const selected = (methods || []).find(
      (m) => m.isEnabled !== false && m.paymentMethodType === methodType
    );
    if (!selected) {
      return { booking, manualPaymentCreated: false };
    }
    await createFacilityManualPaymentRequestServer({
      tenantId,
      facilitySpaceId: Number(space.id),
      facilityBookingId: booking.id,
      amountDue: Number(booking.depositAmount) || 0,
      manualPaymentMethodType: selected.paymentMethodType as ManualPaymentMethodType,
      paymentHandle: selected.paymentHandle || undefined,
      paymentInstructions: selected.instructions || undefined,
      requesterEmail: booking.requesterEmail || input.requesterEmail || undefined,
      requesterName: booking.requesterName || input.requesterName || undefined,
      requesterPhone: booking.requesterPhone || input.requesterPhone || undefined,
      status: 'REQUESTED',
    });
    return { booking, manualPaymentCreated: true };
  } catch (mpErr) {
    console.warn('[createFacilityBookingAsAdminServer] MP create failed', booking.id, mpErr);
    return { booking, manualPaymentCreated: false };
  }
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
  to: string,
  /** Admin bar / `?tenant=`. Omit only for non-admin callers. */
  tenantId?: string | null
): Promise<FacilityAvailabilityIntervalDTO[]> {
  if (!Number.isFinite(spaceId) || spaceId <= 0) return [];
  const params = new URLSearchParams({ from, to });
  const scopedTenant = tenantId && tenantId !== '__all__' ? tenantId : undefined;
  const headers = await headersForAdminTenantScope(scopedTenant, { 'Content-Type': 'application/json' });
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-spaces/${spaceId}/availability?${params.toString()}`,
    { method: 'GET', cache: 'no-store', headers }
  );
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to load availability: ${res.status}`);
  }
  return parseList<FacilityAvailabilityIntervalDTO>(await res.json());
}

export async function fetchFacilityBookingByIdServer(
  id: number,
  tenantId?: string | null
): Promise<FacilityBookingDTO | null> {
  if (!Number.isFinite(id) || id <= 0) return null;
  const scopedTenant = tenantId && tenantId !== '__all__' ? tenantId : undefined;
  const headers = await headersForAdminTenantScope(scopedTenant, { 'Content-Type': 'application/json' });
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-bookings/${id}`, {
    method: 'GET',
    cache: 'no-store',
    headers,
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to load booking: ${res.status}`);
  }
  return (await res.json()) as FacilityBookingDTO;
}

/** Admin status override (deposit pending → confirmed, cancel, complete, etc.). */
export async function patchFacilityBookingServer(
  id: number,
  payload: Partial<FacilityBookingDTO>,
  tenantId?: string | null
): Promise<FacilityBookingDTO> {
  if (!Number.isFinite(id) || id <= 0) {
    throw new Error('Invalid booking id');
  }
  const headers = await headersForAdminTenantScope(tenantId, {
    'Content-Type': 'application/merge-patch+json',
  });
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-bookings/${id}`, {
    method: 'PATCH',
    cache: 'no-store',
    headers,
    body: JSON.stringify({
      ...payload,
      id,
      updatedAt: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to update booking: ${res.status}`);
  }
  return (await res.json()) as FacilityBookingDTO;
}

const EXPORT_PAGE_SIZE = 200;
const EXPORT_MAX_PAGES = 25;

/** Fetch bookings whose startAt falls in [fromIso, toIso) for Excel export (max 365 days). */
export async function exportFacilityBookingsServer(options: {
  fromIso: string;
  toIso: string;
  status?: string;
  spaceId?: number | null;
  tenantId?: string | null;
}): Promise<FacilityBookingDTO[]> {
  const { assertExportRangeWithinOneYear } = await import('./exportUtils');
  assertExportRangeWithinOneYear(options.fromIso, options.toIso);

  const fieldFilters: Record<string, string> = {
    'startAt.greaterThanOrEqual': options.fromIso,
    'startAt.lessThan': options.toIso,
  };
  if (options.status?.trim()) {
    fieldFilters['status.equals'] = options.status.trim();
  }
  if (options.spaceId != null && Number.isFinite(options.spaceId) && options.spaceId > 0) {
    fieldFilters['facilitySpaceId.equals'] = String(options.spaceId);
  }

  const all: FacilityBookingDTO[] = [];
  for (let page = 0; page < EXPORT_MAX_PAGES; page++) {
    const { rows, totalCount } = await fetchFacilityListServer<FacilityBookingDTO>(
      'facility-bookings',
      page,
      EXPORT_PAGE_SIZE,
      'startAt,asc',
      fieldFilters,
      options.tenantId
    );
    all.push(...rows);
    if (rows.length < EXPORT_PAGE_SIZE || all.length >= totalCount) break;
  }
  return all;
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

/** Load facility space by id (admin). */
export async function fetchFacilitySpaceByIdServer(
  spaceId: number,
  tenantId?: string | null
): Promise<FacilitySpaceDTO | null> {
  const scopedTenant = tenantId && tenantId !== '__all__' ? tenantId : undefined;
  const headers = await headersForAdminTenantScope(scopedTenant);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-spaces/${spaceId}`, {
    cache: 'no-store',
    headers,
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to load space: ${res.status}`);
  }
  return (await res.json()) as FacilitySpaceDTO;
}

/**
 * Public/hub checkout: load space with explicit tenant (path tenant), not env JWT tenant alone.
 */
export async function fetchFacilitySpaceByIdForCheckoutServer(
  spaceId: number,
  tenantIdHint?: string | null
): Promise<FacilitySpaceDTO | null> {
  if (!Number.isFinite(spaceId) || spaceId <= 0) return null;
  const tenantId = (tenantIdHint || getTenantId() || '').trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (tenantId) headers['X-Tenant-ID'] = tenantId;
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-spaces/${spaceId}`, {
    cache: 'no-store',
    headers,
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to load space: ${res.status}`);
  }
  return (await res.json()) as FacilitySpaceDTO;
}

/**
 * Public/hub checkout: load booking with explicit tenant so deposit/requester fields resolve.
 */
export async function fetchFacilityBookingByIdForCheckoutServer(
  id: number,
  tenantIdHint?: string | null
): Promise<FacilityBookingDTO | null> {
  if (!Number.isFinite(id) || id <= 0) return null;
  const tenantId = (tenantIdHint || getTenantId() || '').trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (tenantId) headers['X-Tenant-ID'] = tenantId;
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-bookings/${id}`, {
    method: 'GET',
    cache: 'no-store',
    headers,
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error((await res.text()) || `Failed to load booking: ${res.status}`);
  }
  return (await res.json()) as FacilityBookingDTO;
}

/**
 * Operator-only resend of facility MP confirmation email.
 * Do not call after create — FacilityManualPaymentRequestService.save already
 * triggers the requester confirmation. Hub/admin create paths intentionally omit this.
 * Dual notify on hub submit+MP is expected: (1) staff REQUESTED booking email,
 * (2) one requester MP confirmation from the service.
 */
export async function sendFacilityManualPaymentConfirmationEmailServer(
  paymentRequestId: number,
  tenantIdHint?: string | null
): Promise<{ success: boolean; message?: string }> {
  if (!Number.isFinite(paymentRequestId) || paymentRequestId <= 0) {
    return { success: false, message: 'Invalid payment request id' };
  }
  const tenantId = (tenantIdHint || getTenantId() || '').trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (tenantId) headers['X-Tenant-ID'] = tenantId;
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-manual-payments/${paymentRequestId}/send-confirmation-email`,
    { method: 'POST', cache: 'no-store', headers, body: '{}' }
  );
  if (!res.ok) {
    const body = await res.text();
    return { success: false, message: body || `Failed: ${res.status}` };
  }
  try {
    return (await res.json()) as { success: boolean; message?: string };
  } catch {
    return { success: true };
  }
}

/** Every manual payment method row for a space (enabled or not). */
export async function fetchFacilityManualPaymentMethodsServer(
  spaceId: number,
  spaceTenantId?: string | null
): Promise<FacilityManualPaymentMethodDTO[]> {
  const tenantId = await resolveAdminMutationTenantId(spaceTenantId);
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-manual-payment-methods/space/${spaceId}`,
    {
      headers: { 'X-Tenant-ID': tenantId },
      cache: 'no-store',
    }
  );
  if (!response.ok) {
    const body = await response.text();
    throw new Error(facilityManualPaymentApiError(response.status, body));
  }
  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

/**
 * Buyer/checkout methods for a space (enabled only). Falls back to tenant methods when empty
 * if the backend supports it; otherwise returns [].
 */
export async function fetchFacilityManualPaymentMethodsCheckoutServer(
  spaceId: number,
  tenantIdHint?: string | null
): Promise<FacilityManualPaymentMethodDTO[]> {
  const tenantId = (tenantIdHint || getTenantId() || '').trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (tenantId) headers['X-Tenant-ID'] = tenantId;
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-manual-payment-methods/space/${spaceId}/checkout`,
    { headers, cache: 'no-store' }
  );
  if (response.status === 404) {
    // Fallback: tenant-level manual methods when space-specific checkout is missing
    const tenantRes = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/manual-payment-methods`, {
      headers,
      cache: 'no-store',
    });
    if (!tenantRes.ok) return [];
    const data = await tenantRes.json();
    const rows = Array.isArray(data) ? data : [];
    return rows.map((m: FacilityManualPaymentMethodDTO) => ({
      ...m,
      facilitySpaceId: spaceId,
      source: 'TENANT' as const,
    }));
  }
  if (!response.ok) {
    const body = await response.text();
    throw new Error(facilityManualPaymentApiError(response.status, body));
  }
  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

/** Replace the space's manual payment methods. */
export async function saveFacilityManualPaymentMethodsServer(
  spaceId: number,
  spaceTenantId: string | null | undefined,
  methods: FacilityManualPaymentMethodDTO[]
): Promise<FacilityManualPaymentMethodDTO[]> {
  const tenantId = await resolveAdminMutationTenantId(spaceTenantId);
  const payload = methods.map((m, index) => ({
    paymentMethodType: m.paymentMethodType,
    isEnabled: m.isEnabled,
    displayOrder: index,
    payeeName: m.payeeName?.trim() || null,
    paymentHandle: m.paymentHandle?.trim() || null,
    instructions: m.instructions?.trim() || null,
  }));
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/facility-manual-payment-methods/space/${spaceId}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': tenantId },
      body: JSON.stringify(payload),
      cache: 'no-store',
    }
  );
  if (!response.ok) {
    const body = await response.text();
    throw new Error(facilityManualPaymentApiError(response.status, body));
  }
  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

export interface FacilityManualPaymentListOptions {
  spaceId?: string;
  status?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: string;
  tenantId?: string;
}

export async function fetchFacilityManualPaymentsServer(
  options: FacilityManualPaymentListOptions = {}
): Promise<{ payments: FacilityManualPaymentRequestDTO[]; totalCount: number }> {
  const params = new URLSearchParams();
  if (options.spaceId) params.append('facilitySpaceId.equals', options.spaceId);
  if (options.status) params.append('status.equals', options.status);
  if (options.q?.trim()) params.append('search.contains', options.q.trim());
  params.append('page', String(options.page ?? 0));
  params.append('size', String(options.pageSize ?? 20));
  params.append('sort', options.sort || 'createdAt,desc');
  await appendAdminTenantFilter(params, options.tenantId);

  const url = `${getApiBaseUrl()}/api/facility-manual-payments?${params.toString()}`;
  const response = await fetchWithJwtRetry(url, { cache: 'no-store' });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(facilityManualPaymentApiError(response.status, body));
  }
  const data = await response.json();
  const totalCount = parseInt(response.headers.get('x-total-count') || '0', 10);
  const payments = (Array.isArray(data) ? data : []).map(normalizeFacilityManualPaymentDto);
  return { payments, totalCount };
}

function normalizeFacilityManualPaymentDto(raw: Record<string, unknown>): FacilityManualPaymentRequestDTO {
  const dto = { ...raw } as FacilityManualPaymentRequestDTO & {
    paymentMethodType?: string;
    requesterFirstName?: string;
    requesterLastName?: string;
  };
  if (dto.paymentMethodType && !dto.manualPaymentMethodType) {
    dto.manualPaymentMethodType =
      dto.paymentMethodType as FacilityManualPaymentRequestDTO['manualPaymentMethodType'];
  }
  if (!dto.requesterName) {
    const first = (dto.requesterFirstName || '').trim();
    const last = (dto.requesterLastName || '').trim();
    const combined = `${first} ${last}`.trim();
    if (combined) dto.requesterName = combined;
  }
  return dto;
}

export async function fetchFacilityManualPaymentByIdServer(
  id: number,
  tenantId?: string | null
): Promise<FacilityManualPaymentRequestDTO | null> {
  const headers = await headersForAdminTenantScope(tenantId);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-manual-payments/${id}`, {
    cache: 'no-store',
    headers,
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    throw new Error(facilityManualPaymentApiError(res.status, body));
  }
  return normalizeFacilityManualPaymentDto((await res.json()) as Record<string, unknown>);
}

/**
 * Patch facility manual payment status. On RECEIVED, backend should transition linked booking
 * (typically DEPOSIT_PENDING → CONFIRMED); frontend also best-effort patches the booking.
 */
export async function updateFacilityManualPaymentStatusServer(
  id: number,
  status: 'REQUESTED' | 'RECEIVED' | 'VOIDED' | 'CANCELLED',
  extra?: { voidReason?: string; bookingId?: number | null; tenantId?: string | null }
): Promise<FacilityManualPaymentRequestDTO> {
  const headers = await headersForAdminTenantScope(extra?.tenantId, {
    'Content-Type': 'application/merge-patch+json',
  });
  const payload: Record<string, unknown> = {
    id,
    status,
    updatedAt: new Date().toISOString(),
  };
  if (status === 'RECEIVED') {
    payload.receivedAt = new Date().toISOString();
  }
  if (status === 'VOIDED' && extra?.voidReason) {
    payload.voidReason = extra.voidReason;
  }
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-manual-payments/${id}`, {
    method: 'PATCH',
    cache: 'no-store',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(facilityManualPaymentApiError(res.status, body));
  }
  const updated = (await res.json()) as FacilityManualPaymentRequestDTO;
  if (status === 'RECEIVED' && (extra?.bookingId || updated.facilityBookingId)) {
    const bookingId = Number(extra?.bookingId || updated.facilityBookingId);
    if (Number.isFinite(bookingId) && bookingId > 0) {
      try {
        await patchFacilityBookingServer(bookingId, { status: 'CONFIRMED' }, extra?.tenantId);
      } catch (err) {
        console.warn('[facility-mp] Could not confirm linked booking after RECEIVED:', err);
      }
    }
  }
  return updated;
}

/** Create a facility manual payment request (public/admin). */
export async function createFacilityManualPaymentRequestServer(
  payload: Omit<FacilityManualPaymentRequestDTO, 'id' | 'createdAt' | 'updatedAt'> & {
    tenantId: string;
  }
): Promise<FacilityManualPaymentRequestDTO> {
  const { manualPaymentMethodType, requesterName, ...rest } = payload as FacilityManualPaymentRequestDTO & {
    tenantId: string;
  };
  const body = stampCreateTimestamps({
    ...rest,
    id: undefined,
    status: payload.status || 'REQUESTED',
    // Backend field is paymentMethodType; Jackson also accepts manualPaymentMethodType
    paymentMethodType: manualPaymentMethodType,
    manualPaymentMethodType,
    requesterName,
  } as Record<string, unknown>);
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/facility-manual-payments`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-Tenant-ID': payload.tenantId,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(facilityManualPaymentApiError(res.status, errBody));
  }
  const data = (await res.json()) as FacilityManualPaymentRequestDTO & {
    paymentMethodType?: string;
  };
  if (data.paymentMethodType && !data.manualPaymentMethodType) {
    data.manualPaymentMethodType = data.paymentMethodType as FacilityManualPaymentRequestDTO['manualPaymentMethodType'];
  }
  return data;
}

/**
 * Mark deposit received for a facility booking: find linked facility MP REQUESTED rows and
 * set RECEIVED (backend confirms booking). Falls back to patching booking CONFIRMED.
 */
export async function markFacilityDepositReceivedServer(
  bookingId: number,
  tenantId?: string | null
): Promise<{ bookingConfirmed: boolean; paymentsUpdated: number }> {
  const params = new URLSearchParams();
  params.append('facilityBookingId.equals', String(bookingId));
  params.append('status.equals', 'REQUESTED');
  params.append('size', '20');
  await appendAdminTenantFilter(params, tenantId);
  const listHeaders = await headersForAdminTenantScope(tenantId);
  const listUrl = `${getApiBaseUrl()}/api/facility-manual-payments?${params.toString()}`;
  const listRes = await fetchWithJwtRetry(listUrl, { cache: 'no-store', headers: listHeaders });
  let paymentsUpdated = 0;
  if (listRes.ok) {
    const data = await listRes.json();
    const payments = Array.isArray(data) ? data : [];
    for (const payment of payments) {
      if (payment?.id != null) {
        await updateFacilityManualPaymentStatusServer(Number(payment.id), 'RECEIVED', {
          bookingId,
          tenantId,
        });
        paymentsUpdated += 1;
      }
    }
  }
  if (paymentsUpdated === 0) {
    await patchFacilityBookingServer(bookingId, { status: 'CONFIRMED' }, tenantId);
  }
  return { bookingConfirmed: true, paymentsUpdated };
}

/**
 * Result wrappers for client-called mutations. In production Next.js replaces the message of any
 * error thrown from a server action with "An error occurred in the Server Components render"
 * (React #441) and the action POST returns 500 — so the admin never saw the real reason
 * (duplicate name, backend validation, FK on delete…). Return the message instead of throwing.
 */
export type FacilityActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function asResult<T>(label: string, run: () => Promise<T>): Promise<FacilityActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[facilities] ${label} failed`, message);
    return { ok: false, error: friendlyFacilityError(message) };
  }
}

/** Never show raw JHipster Problem JSON to admins. */
const DB_LEAK_RE = /could not execute|duplicate key|violates|constraint|getNextException|insert into|SQL|Hibernate|Batch entry/i;

function friendlyFacilityError(message: string): string {
  const text = (message || '').trim();
  if (DB_LEAK_RE.test(text) && !/^\{/.test(text)) {
    return 'The server could not save this change. Please try again; if it keeps failing, contact support.';
  }
  if (!text.startsWith('{')) return text || 'Something went wrong. Please try again.';
  try {
    const p = JSON.parse(text) as { detail?: string; title?: string; message?: string };
    const detail = p.detail || p.title || '';
    if (/foreign key|violates|still referenced/i.test(detail)) {
      return 'This record is still used by bookings, rate plans or blackouts. Remove those first.';
    }
    if (DB_LEAK_RE.test(detail)) {
      return 'The server could not save this change. Please try again; if it keeps failing, contact support.';
    }
    return detail && !/^error\./.test(detail) ? detail : 'The server rejected the change. Check the fields and try again.';
  } catch {
    return 'The server rejected the change. Check the fields and try again.';
  }
}

export async function saveFacilitySpaceServer(
  payload: FacilitySpaceDTO
): Promise<FacilityActionResult<FacilitySpaceDTO>> {
  return asResult('save space', () => saveFacilitySpaceServerImpl(payload));
}

export async function saveFacilityRatePlanServer(
  payload: FacilityRatePlanDTO
): Promise<FacilityActionResult<FacilityRatePlanDTO>> {
  return asResult('save rate plan', () => saveFacilityRatePlanServerImpl(payload));
}

export async function saveFacilityBlackoutServer(
  payload: FacilityBlackoutDTO
): Promise<FacilityActionResult<FacilityBlackoutDTO>> {
  return asResult('save blackout', () => saveFacilityBlackoutServerImpl(payload));
}

export async function deleteFacilityRecordServer(
  resource: string,
  id: number
): Promise<FacilityActionResult<null>> {
  return asResult(`delete ${resource}/${id}`, async () => {
    await deleteFacilityRecordServerImpl(resource, id);
    return null;
  });
}
