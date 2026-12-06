import 'server-only';
import type {
  FacilityRentalsOptions,
  SfFacilityAvailabilityInterval,
  SfFacilityBooking,
  SfFacilityBookingCreate,
  SfFacilityRatePlan,
  SfFacilitySpace,
} from '@adwiise/site-features/facility-rentals';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';

/**
 * Backend I/O for the hub-hosted public Facility Rentals page (/t/[tenantId]/facilities).
 *
 * The hub runs as ALL_TENANTS_ADMIN, so fetchWithJwtRetry never injects the env tenant.
 * Every call here sends an explicit X-Tenant-ID and tenantId.equals for the tenant passed in,
 * which is always the server-validated tenant from the URL path (see hubFacilityRentalsTenant.ts),
 * never NEXT_PUBLIC_TENANT_ID and never a value from the browser.
 */

/** Options shared by the page and the booking action (request -> admin approve flow, no payment). */
export const hubFacilityRentalsOptions: FacilityRentalsOptions = {
  showPhoneField: true,
  requirePhoneField: true,
  showOrganizationField: true,
  requireRatePlan: false,
};

function apiBase(): string {
  const base = getApiBaseUrl();
  if (!base) throw new Error('API_BASE_URL not configured');
  return base;
}

function requireTenant(tenantId: string): string {
  const id = tenantId?.trim();
  if (!id) throw new Error('Facility rentals: tenantId is required');
  return id;
}

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { content?: unknown }).content)) {
    return (data as { content: T[] }).content;
  }
  return [];
}

async function getList<T extends { tenantId?: string }>(
  path: string,
  params: Record<string, string>,
  tenantId: string,
): Promise<T[]> {
  const id = requireTenant(tenantId);
  const qs = new URLSearchParams({ ...params, 'tenantId.equals': id });
  const res = await fetchWithJwtRetry(`${apiBase()}${path}?${qs.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': id },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  // Defence in depth: drop any row the backend returned for another tenant.
  return asList<T>(await res.json()).filter((row) => !row.tenantId || row.tenantId === id);
}

/** Same filters as the env-tenant public page: public + active spaces, active rate plans. */
export const hubFacilityRentalsBackend = {
  listPublicSpaces: (tenantId: string) =>
    getList<SfFacilitySpace>(
      '/api/facility-spaces',
      { 'isPublic.equals': 'true', 'isActive.equals': 'true', sort: 'sortOrder,asc', size: '100' },
      tenantId,
    ),

  listActiveRatePlans: (tenantId: string) =>
    getList<SfFacilityRatePlan>('/api/facility-rate-plans', { 'isActive.equals': 'true', size: '200' }, tenantId),

  /** POST facility-bookings as a REQUESTED booking owned by the path tenant. */
  async createBookingRequest(tenantId: string, payload: SfFacilityBookingCreate): Promise<SfFacilityBooking> {
    const id = requireTenant(tenantId);
    const body = stampCreateTimestamps({ ...payload, id: undefined, tenantId: id, status: 'REQUESTED' } as Record<string, unknown>);
    const res = await fetchWithJwtRetry(`${apiBase()}/api/facility-bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': id },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error((await res.text()) || `Failed to create booking: ${res.status}`);
    return (await res.json()) as SfFacilityBooking;
  },

  /** Busy windows (bookings + blackouts) for the public availability calendar. */
  async listSpaceAvailability(
    tenantId: string,
    spaceId: number,
    from: string,
    to: string,
  ): Promise<SfFacilityAvailabilityInterval[]> {
    const id = requireTenant(tenantId);
    if (!Number.isFinite(spaceId) || spaceId <= 0) return [];
    const params = new URLSearchParams({ from, to });
    const res = await fetchWithJwtRetry(
      `${apiBase()}/api/facility-spaces/${spaceId}/availability?${params.toString()}`,
      {
        method: 'GET',
        headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': id },
        cache: 'no-store',
      },
    );
    if (!res.ok) throw new Error((await res.text()) || `Failed to load availability: ${res.status}`);
    return asList<SfFacilityAvailabilityInterval>(await res.json());
  },
};
