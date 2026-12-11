'use server';
import {
  assertPlatformSuperAdmin,
  getCurrentAdminAccess,
} from '@/app/admin/adminAccessServer';
import { isTenantIdAllowed } from '@/lib/adminTenantAccess';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { withTenantId } from '@/lib/withTenantId';
import { attachWebsiteTenantIds } from '@/app/admin/tenant-management/organizations/websiteTenantIdsServer';
import { normalizeTenantDomain } from '@/lib/tenantDomainValidation';
import { normalizeWebsiteUrl } from '@/lib/websiteUrlValidation';
import { keepStoredSuspensionFields, stripSuspensionFields } from '@/lib/tenantSuspension/types';
import type {
  TenantOrganizationDTO,
  TenantOrganizationFormDTO,
  TenantOrganizationFilters,
  PaginationParams,
  PaginatedResponse
} from '@/app/admin/tenant-management/types';

const API_BASE_URL = getApiBaseUrl();

const OPTIONAL_STRING_FIELDS = [
  'logoUrl',
  'contactPhone',
  'stripeCustomerId',
  'subscriptionPlan',
  'subscriptionStatus',
  'subscriptionStartDate',
  'subscriptionEndDate',
  'description',
  'addressLine1',
  'addressLine2',
  'city',
  'stateProvince',
  'zipCode',
  'country',
  'websiteUrl',
] as const;

/** Empty optional strings, including a blank domain, are stored as null. */
function normalizeTenantOrganizationPayload<T extends Partial<TenantOrganizationFormDTO>>(data: T): T {
  const normalized = { ...data };
  for (const field of OPTIONAL_STRING_FIELDS) {
    const value = normalized[field];
    if (typeof value === 'string') {
      const trimmed = value.trim();
      (normalized as Record<string, unknown>)[field] = trimmed === '' ? null : trimmed;
    }
  }
  if (typeof normalized.domain === 'string') {
    const domain = normalizeTenantDomain(normalized.domain);
    (normalized as { domain?: string | null }).domain = domain === '' ? null : domain;
  }
  if (typeof normalized.websiteUrl === 'string') {
    const trimmed = normalized.websiteUrl.trim();
    normalized.websiteUrl = trimmed === '' ? null : normalizeWebsiteUrl(trimmed);
  }
  if (typeof normalized.contactPersonName === 'string') {
    normalized.contactPersonName = normalized.contactPersonName.trim();
  }
  delete (normalized as { tenantId?: string }).tenantId;
  return normalized;
}

type OrganizationBillingScope = 'ORGANIZATION' | 'PER_TENANT';

/** Form PUTs omit billing fields. A missing scope must still be a non-null enum the backend accepts. */
function resolveBillingScope(
  incoming: TenantOrganizationFormDTO['billingScope'] | undefined,
  existing?: TenantOrganizationDTO['billingScope'],
): OrganizationBillingScope {
  if (incoming === 'ORGANIZATION' || incoming === 'PER_TENANT') return incoming;
  if (existing === 'ORGANIZATION' || existing === 'PER_TENANT') return existing;
  return 'PER_TENANT';
}

function organizationIsVisible(
  organization: TenantOrganizationDTO,
  access: Awaited<ReturnType<typeof getCurrentAdminAccess>>,
): boolean {
  if (access.isPlatformSuperAdmin || access.canQueryAllTenants) return true;
  const ids = organization.websiteTenantIds?.length
    ? organization.websiteTenantIds
    : organization.tenantId
      ? [organization.tenantId]
      : [];
  return ids.some((tenantId) => isTenantIdAllowed(access, tenantId));
}

function parseTenantOrganizationApiError(errorText: string, action: 'create' | 'update'): string {
  const lower = errorText.toLowerCase();
  if (lower.includes('tenant_organization_domain_key') || (lower.includes('duplicate key') && lower.includes('domain'))) {
    return 'An organization with this domain already exists. Use a different domain or leave Domain empty.';
  }
  if (lower.includes('duplicate key')) {
    return 'A record with these values already exists. Check tenant ID and domain for duplicates.';
  }
  try {
    const parsed = JSON.parse(errorText) as { detail?: string; title?: string };
    if (parsed.detail) return parsed.detail;
    if (parsed.title) return parsed.title;
  } catch {
    // not JSON
  }
  return action === 'create' ? 'Failed to create tenant organization' : 'Failed to update tenant organization';
}

/**
 * Fetch paginated list of tenant organizations
 */
export async function fetchTenantOrganizations(
  pagination: PaginationParams,
  filters: TenantOrganizationFilters = {}
): Promise<PaginatedResponse<TenantOrganizationDTO>> {
  try {
    const tenantQuery = (filters.tenantId || filters.tenantIdContains || '').trim();
    if (tenantQuery) {
      const settingsParams = new URLSearchParams();
      settingsParams.set('tenantId.contains', tenantQuery);
      settingsParams.set('size', String(Math.max(pagination.pageSize, 20)));
      const settingsResponse = await fetchWithJwtRetry(
        `${API_BASE_URL}/api/tenant-settings?${settingsParams.toString()}`,
        { cache: 'no-store' }
      );
      if (!settingsResponse.ok) {
        throw new Error(`Failed to fetch tenant organizations: ${settingsResponse.statusText}`);
      }
      const settingsBody = await settingsResponse.json();
      const settingsRows = (
        Array.isArray(settingsBody)
          ? settingsBody
          : settingsBody && typeof settingsBody === 'object' && Array.isArray((settingsBody as { content?: unknown }).content)
            ? (settingsBody as { content: unknown[] }).content
            : []
      ) as Array<{ tenantOrganization?: { id?: number }; tenantOrganizationId?: number }>;
      const organizationIds = [
        ...new Set(
          settingsRows
            .map((row) =>
              typeof row.tenantOrganization?.id === 'number' ? row.tenantOrganization.id : row.tenantOrganizationId,
            )
            .filter((id): id is number => typeof id === 'number'),
        ),
      ];
      const access = await getCurrentAdminAccess();
      const loaded = (await Promise.all(organizationIds.map((id) => fetchTenantOrganization(id)))).filter(
        (organization): organization is TenantOrganizationDTO => organization != null,
      );
      const organizations = (await attachWebsiteTenantIds(loaded)).filter((organization) =>
        organizationIsVisible(organization, access),
      );
      return {
        data: organizations,
        totalCount: organizations.length,
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalPages: 1,
      };
    }

    const params = new URLSearchParams();

    // Add pagination parameters
    params.append('page', pagination.page.toString());
    params.append('size', pagination.pageSize.toString());

    // Add filters
    if (filters.search) {
      params.append('organizationName.contains', filters.search);
    }
    if (filters.subscriptionStatus) {
      params.append('subscriptionStatus.equals', filters.subscriptionStatus);
    }
    if (filters.isActive !== undefined) {
      params.append('isActive.equals', filters.isActive.toString());
    }

    // Add sorting
    if (filters.sortBy) {
      const sortDirection = filters.sortOrder || 'asc';
      params.append('sort', `${filters.sortBy},${sortDirection}`);
    }

    const response = await fetchWithJwtRetry(
      `${API_BASE_URL}/api/tenant-organizations?${params.toString()}`,
      { cache: 'no-store' }
    );

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      console.error('[fetchTenantOrganizations] Backend error:', {
        status: response.status,
        statusText: response.statusText,
        body: errorBody.slice(0, 2000),
      });
      throw new Error(
        `Failed to fetch tenant organizations: ${response.statusText}${errorBody ? ` — ${errorBody.slice(0, 500)}` : ''}`,
      );
    }

    const data = await response.json();
    const access = await getCurrentAdminAccess();
    const rows = (Array.isArray(data) ? data : []) as TenantOrganizationDTO[];
    const totalCount = parseInt(response.headers.get('x-total-count') || '0');
    const withWebsiteIds = (await attachWebsiteTenantIds(rows)).filter((organization) =>
      organizationIsVisible(organization, access),
    );

    return {
      data: withWebsiteIds,
      totalCount,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(totalCount / pagination.pageSize)
    };
  } catch (error) {
    console.error('Error fetching tenant organizations:', error);
    throw new Error('Failed to fetch tenant organizations');
  }
}

/**
 * Fetch a single tenant organization by ID
 */
export async function fetchTenantOrganization(id: number): Promise<TenantOrganizationDTO | null> {
  try {
    const response = await fetchWithJwtRetry(
      `${API_BASE_URL}/api/tenant-organizations/${id}`,
      { cache: 'no-store' }
    );

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`Failed to fetch tenant organization: ${response.statusText}`);
    }

    const organization = (await response.json()) as TenantOrganizationDTO;
    const access = await getCurrentAdminAccess();
    if (!organizationIsVisible(organization, access)) {
      return null;
    }
    return organization;
  } catch (error) {
    console.error('Error fetching tenant organization:', error);
    throw new Error('Failed to fetch tenant organization');
  }
}

/**
 * Fetch one organization by its tenant id.
 * Approval stores a numeric id that can go stale after a database restore; tenant id stays the same.
 */
export async function fetchTenantOrganizationByTenantId(tenantId: string): Promise<TenantOrganizationDTO | null> {
  const tid = tenantId.trim();
  if (!tid) return null;
  try {
    const params = new URLSearchParams();
    params.set('tenantId.equals', tid);
    params.set('size', '1');
    const response = await fetchWithJwtRetry(
      `${API_BASE_URL}/api/tenant-settings?${params.toString()}`,
      { cache: 'no-store', headers: { 'X-Tenant-ID': tid } }
    );
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Error(`Failed to fetch tenant organization: ${response.statusText}`);
    }
    const data = await response.json();
    const settings = (Array.isArray(data) ? data[0] : null) as { tenantOrganization?: { id?: number } } | null;
    const organizationId = settings?.tenantOrganization?.id;
    if (!organizationId) return null;
    return fetchTenantOrganization(organizationId);
  } catch (error) {
    console.error('Error fetching tenant organization by tenant id:', error);
    throw new Error('Failed to fetch tenant organization');
  }
}

/**
 * Create a new tenant organization
 */
export async function createTenantOrganization(data: TenantOrganizationFormDTO): Promise<TenantOrganizationDTO> {
  await assertPlatformSuperAdmin();
  try {
    const normalized = stripSuspensionFields(normalizeTenantOrganizationPayload(data) as Record<string, unknown>) as typeof data;
    const payload = withTenantId({
      ...normalized,
      billingScope: resolveBillingScope(normalized.billingScope),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/tenant-organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(parseTenantOrganizationApiError(errorText, 'create'));
    }

    return await response.json();
  } catch (error) {
    console.error('Error creating tenant organization:', error);
    if (error instanceof Error && error.message !== 'Failed to create tenant organization') {
      throw error;
    }
    throw new Error('Failed to create tenant organization');
  }
}

/**
 * Update an existing tenant organization.
 * Tenant ID changes are applied only for a platform super admin.
 */
export async function updateTenantOrganization(
  id: number,
  data: Partial<TenantOrganizationFormDTO>
): Promise<TenantOrganizationDTO> {
  await assertPlatformSuperAdmin();
  try {
    // First fetch the existing tenant organization to get the original createdAt
    const existingOrganization = await fetchTenantOrganization(id);
    if (!existingOrganization) {
      throw new Error('Organization not found');
    }

    // A full save keeps the stored suspension; only the super admin suspension tool changes it.
    const normalized = keepStoredSuspensionFields(
      normalizeTenantOrganizationPayload(data) as Record<string, unknown>,
      existingOrganization,
    ) as typeof data;
    const payload = withTenantId({
      ...normalized,
      billingScope: resolveBillingScope(normalized.billingScope, existingOrganization.billingScope),
      stripeSubscriptionId:
        normalized.stripeSubscriptionId !== undefined
          ? normalized.stripeSubscriptionId
          : existingOrganization.stripeSubscriptionId ?? null,
      parentOrganizationId:
        normalized.parentOrganizationId !== undefined
          ? normalized.parentOrganizationId
          : existingOrganization.parentOrganizationId ?? null,
      id,
      createdAt: existingOrganization.createdAt, // Preserve original createdAt
      updatedAt: new Date().toISOString(),
    });

    const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/tenant-organizations/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(parseTenantOrganizationApiError(errorText, 'update'));
    }

    return await response.json();
  } catch (error) {
    console.error('Error updating tenant organization:', error);
    if (error instanceof Error && error.message !== 'Failed to update tenant organization') {
      throw error;
    }
    throw new Error('Failed to update tenant organization');
  }
}

/**
 * Partially update an existing tenant organization
 */
export async function patchTenantOrganization(
  id: number,
  data: Partial<TenantOrganizationFormDTO>
): Promise<TenantOrganizationDTO> {
  const access = await getCurrentAdminAccess();
  // Subscription, fee and Stripe fields are platform billing, so organization admins may not change them.
  if (!access.isPlatformSuperAdmin) {
    throw new Error('Only a platform super admin can change the organization or its subscription.');
  }
  try {
    const existingOrganization = await fetchTenantOrganization(id);
    if (!existingOrganization) {
      throw new Error('Organization not found');
    }
    const payload = withTenantId({
      ...stripSuspensionFields(normalizeTenantOrganizationPayload(data) as Record<string, unknown>),
      id,
      updatedAt: new Date().toISOString(),
    });

    const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/tenant-organizations/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/merge-patch+json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(parseTenantOrganizationApiError(errorText, 'update'));
    }

    return await response.json();
  } catch (error) {
    console.error('Error patching tenant organization:', error);
    if (error instanceof Error && error.message !== 'Failed to update tenant organization') {
      throw error;
    }
    throw new Error('Failed to update tenant organization');
  }
}

function explainOrganizationDeleteFailure(status: number, body: string): string {
  let detail = body.trim();
  try {
    const parsed = JSON.parse(body) as { detail?: string; title?: string; message?: string };
    detail = (parsed.detail || parsed.message || parsed.title || detail).trim();
  } catch {
    // Response was plain text.
  }
  const combined = `${body} ${detail}`.toLowerCase();
  if (
    combined.includes('organization_portfolio') ||
    combined.includes('fk_organization_portfolio') ||
    combined.includes('primary_tenant')
  ) {
    return 'This tenant ID is the access tenant for an organization portfolio. The portfolio is the organization group, and this tenant ID is the one whose admins can open the other sites. Choose another tenant ID in that portfolio for that access, or remove the portfolio, then delete this organization.';
  }
  if (detail && detail.length > 0 && detail.length < 500 && !detail.startsWith('{') && !detail.startsWith('[')) {
    return detail;
  }
  if (status === 400 || status === 409) {
    return 'This organization could not be deleted because other records still reference this tenant ID.';
  }
  return 'Failed to delete tenant organization';
}

/**
 * Delete a tenant organization
 */
export async function deleteTenantOrganization(id: number): Promise<void> {
  await assertPlatformSuperAdmin();
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/tenant-organizations/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok && response.status !== 204) {
    const errorText = await response.text().catch(() => '');
    console.error('Error deleting tenant organization:', response.status, errorText);
    throw new Error(explainOrganizationDeleteFailure(response.status, errorText));
  }
}

export type CascadeDeleteStepResult = {
  resource: string;
  id: number | string;
  ok: boolean;
  detail?: string;
};

export type CascadeDeleteTenantOrganizationResult = {
  ok: boolean;
  tenantId: string;
  organizationId: number;
  steps: CascadeDeleteStepResult[];
  error?: string;
};

function parseIdList(data: unknown): { id?: number }[] {
  if (Array.isArray(data)) return data as { id?: number }[];
  if (data && typeof data === 'object') {
    const obj = data as { content?: unknown[]; _embedded?: Record<string, unknown[]> };
    if (Array.isArray(obj.content)) return obj.content as { id?: number }[];
    if (obj._embedded) {
      const first = Object.values(obj._embedded).find(Array.isArray);
      if (Array.isArray(first)) return first as { id?: number }[];
    }
  }
  return [];
}

async function listIdsByTenantEquals(apiPath: string, tenantId: string): Promise<number[]> {
  const params = new URLSearchParams();
  params.set('tenantId.equals', tenantId);
  params.set('page', '0');
  params.set('size', '200');
  const response = await fetchWithJwtRetry(`${API_BASE_URL}${apiPath}?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Failed to list ${apiPath} for tenant ${tenantId}: ${response.status} ${text}`);
  }
  return parseIdList(await response.json())
    .map((row) => row.id)
    .filter((id): id is number => typeof id === 'number');
}

async function deleteById(
  apiPath: string,
  id: number,
  resourceLabel: string,
  steps: CascadeDeleteStepResult[]
): Promise<void> {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}${apiPath}/${id}`, {
    method: 'DELETE',
  });
  if (response.ok || response.status === 204 || response.status === 404) {
    steps.push({
      resource: resourceLabel,
      id,
      ok: true,
      detail: response.status === 404 ? 'already absent' : undefined,
    });
    return;
  }
  const text = await response.text().catch(() => '');
  steps.push({ resource: resourceLabel, id, ok: false, detail: text || response.statusText });
  throw new Error(`Failed to delete ${resourceLabel} #${id}: ${text || response.statusText}`);
}

/**
 * Cascade-delete a tenant organization and related tenant-scoped rows so the
 * tenant can be re-provisioned. Deletes (in order): satellite domains, tenant
 * email addresses, tenant settings, then the organization itself.
 * Does not delete user profiles, events, or onboarding request history.
 */
export async function cascadeDeleteTenantOrganizationServer(
  organizationId: number,
  expectedOrganizationName?: string
): Promise<CascadeDeleteTenantOrganizationResult> {
  const steps: CascadeDeleteStepResult[] = [];
  await assertPlatformSuperAdmin();

  const org = await fetchTenantOrganization(organizationId);
  if (!org) {
    return {
      ok: false,
      tenantId: '',
      organizationId,
      steps,
      error: `Organization #${organizationId} was not found`,
    };
  }

  const tenantIds = org.websiteTenantIds?.map((id) => id.trim()).filter(Boolean) || [];
  const tenantId = tenantIds[0] || '';
  // Confirm by organization name: an organization can own many tenant IDs, so no single one identifies it.
  if (
    expectedOrganizationName &&
    expectedOrganizationName.trim() !== (org.organizationName || '').trim()
  ) {
    return {
      ok: false,
      tenantId,
      organizationId,
      steps,
      error: `Organization name mismatch: expected ${expectedOrganizationName.trim()}`,
    };
  }

  try {
    for (const siteTenantId of tenantIds) {
      const satelliteIds = await listIdsByTenantEquals('/api/satellite-domains', siteTenantId);
      for (const id of satelliteIds) {
        await deleteById('/api/satellite-domains', id, 'satellite-domain', steps);
      }

      const emailIds = await listIdsByTenantEquals('/api/tenant-email-addresses', siteTenantId);
      for (const id of emailIds) {
        await deleteById('/api/tenant-email-addresses', id, 'tenant-email-address', steps);
      }

      const settingsIds = await listIdsByTenantEquals('/api/tenant-settings', siteTenantId);
      for (const id of settingsIds) {
        await deleteById('/api/tenant-settings', id, 'tenant-settings', steps);
      }
    }

    await deleteById('/api/tenant-organizations', organizationId, 'tenant-organization', steps);

    return { ok: true, tenantId, organizationId, steps };
  } catch (error) {
    console.error('[cascadeDeleteTenantOrganization]', error);
    return {
      ok: false,
      tenantId,
      organizationId,
      steps,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Toggle the active status of a tenant organization
 */
export async function toggleTenantOrganizationStatus(id: number, isActive: boolean): Promise<TenantOrganizationDTO> {
  await assertPlatformSuperAdmin();
  try {
    const payload = withTenantId({
      id,
      isActive,
      updatedAt: new Date().toISOString(),
    });

    const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/tenant-organizations/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/merge-patch+json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to toggle tenant organization status: ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error toggling tenant organization status:', error);
    throw new Error('Failed to toggle tenant organization status');
  }
}


/**
 * List tenant organizations that have at least one website (tenant_settings)
 * whose site type is one of the given archetypes
 * (e.g. ['GAS_STATION'] or ['PERSONAL_PROFILE', 'HYBRID']).
 * Used by module dashboards to offer a tenant picker for their category.
 */
export async function fetchTenantOrganizationsBySiteTypes(
  siteTypes: string[]
): Promise<TenantOrganizationDTO[]> {
  try {
    if (!siteTypes.length) return [];
    const settingsParams = new URLSearchParams({
      sort: 'tenantId,asc',
      size: '200',
    });
    for (const siteType of siteTypes) {
      settingsParams.append('siteType.in', siteType);
    }
    const settingsResponse = await fetchWithJwtRetry(
      `${API_BASE_URL}/api/tenant-settings?${settingsParams.toString()}`,
      { cache: 'no-store' }
    );
    if (!settingsResponse.ok) return [];
    const settingsData = await settingsResponse.json();
    const settingsRows = Array.isArray(settingsData) ? settingsData : [];
    const orgIds = new Set<number>();
    const siteTypeByOrgId = new Map<number, string>();
    for (const row of settingsRows) {
      const orgId =
        typeof row?.tenantOrganization?.id === 'number'
          ? row.tenantOrganization.id
          : typeof row?.tenantOrganizationId === 'number'
            ? row.tenantOrganizationId
            : null;
      if (orgId == null) continue;
      orgIds.add(orgId);
      if (typeof row?.siteType === 'string' && !siteTypeByOrgId.has(orgId)) {
        siteTypeByOrgId.set(orgId, row.siteType);
      }
    }
    if (orgIds.size === 0) return [];

    const orgParams = new URLSearchParams({
      sort: 'organizationName,asc',
      size: '200',
    });
    for (const id of orgIds) {
      orgParams.append('id.in', String(id));
    }
    const orgResponse = await fetchWithJwtRetry(
      `${API_BASE_URL}/api/tenant-organizations?${orgParams.toString()}`,
      { cache: 'no-store' }
    );
    if (!orgResponse.ok) return [];
    const orgData = await orgResponse.json();
    const rows = Array.isArray(orgData) ? (orgData as TenantOrganizationDTO[]) : [];
    const withSiteType = rows.map((org) => ({
      ...org,
      siteType: (org.id != null ? siteTypeByOrgId.get(org.id) : undefined) || org.siteType,
    }));
    return attachWebsiteTenantIds(withSiteType);
  } catch (error) {
    console.error('Error fetching tenant organizations by site type:', error);
    return [];
  }
}
