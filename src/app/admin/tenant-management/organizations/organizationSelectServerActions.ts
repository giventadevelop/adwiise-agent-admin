'use server';

import { fetchTenantOrganizations } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import { attachWebsiteTenantIds } from '@/app/admin/tenant-management/organizations/websiteTenantIdsServer';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import type {
  PaginatedResponse,
  TenantOrganizationDTO,
  TenantOrganizationFilters,
} from '@/app/admin/tenant-management/types';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

const TENANT_ORG_SELECT_LIMIT = 20;

async function filterOrgsForCurrentAdmin(
  orgs: TenantOrganizationDTO[],
): Promise<TenantOrganizationDTO[]> {
  const access = await getCurrentAdminAccess();
  if (access.canQueryAllTenants) return orgs;
  const allowed = new Set(access.allowedTenantIds);
  return orgs.filter((org) => (org.websiteTenantIds || []).some((tenantId) => allowed.has(tenantId)));
}

function mergeOrganizationsByKey(
  ...lists: TenantOrganizationDTO[][]
): TenantOrganizationDTO[] {
  const byKey = new Map<string, TenantOrganizationDTO>();
  for (const list of lists) {
    for (const org of list) {
      const key = String(org.id ?? org.tenantId ?? '');
      if (!key || byKey.has(key)) continue;
      byKey.set(key, org);
    }
  }
  return Array.from(byKey.values());
}

/** Latest organizations for settings create / typeahead (newest first). */
export async function fetchRecentTenantOrganizationsForSelectServer(): Promise<TenantOrganizationDTO[]> {
  try {
    const result = await fetchTenantOrganizations(
      { page: 0, pageSize: TENANT_ORG_SELECT_LIMIT },
      { sortBy: 'createdAt', sortOrder: 'desc' },
    );
    return filterOrgsForCurrentAdmin(result.data);
  } catch (error) {
    console.error('[fetchRecentTenantOrganizationsForSelectServer] Failed:', error);
    return [];
  }
}

/**
 * Typeahead search by organization name OR tenant ID (contains), max 20, newest first.
 * Typing "ten" matches tenant_demo_002; typing "techie" matches Techies US.
 */
export async function searchTenantOrganizationsForSelectServer(
  query: string,
): Promise<TenantOrganizationDTO[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return fetchRecentTenantOrganizationsForSelectServer();
  }

  try {
    const sort = { sortBy: 'createdAt' as const, sortOrder: 'desc' as const };
    const page = { page: 0, pageSize: TENANT_ORG_SELECT_LIMIT };

    const [byName, byTenantId] = await Promise.all([
      fetchTenantOrganizations(page, { search: trimmed, ...sort }),
      fetchTenantOrganizations(page, { tenantIdContains: trimmed, ...sort }),
    ]);

    return filterOrgsForCurrentAdmin(
      mergeOrganizationsByKey(byTenantId.data, byName.data).slice(0, TENANT_ORG_SELECT_LIMIT),
    );
  } catch (error) {
    console.error('[searchTenantOrganizationsForSelectServer] Failed:', error);
    return [];
  }
}

export type WorkspaceOrganizationSearchParams = {
  query: string;
  page: number;
  pageSize: number;
  isActive?: boolean;
  suspended?: boolean;
  hasTenantId?: boolean;
  siteType?: string;
};

export type WorkspaceOrganizationSearchResult = {
  organizations: TenantOrganizationDTO[];
  totalCount: number;
};

const WORKSPACE_SEARCH_MAX_PAGE_SIZE = 50;

/**
 * Admin workspace search: GET /api/tenant-organizations/search matches name, domain, contact email,
 * city and every website Tenant ID in one query, best match first, with an exact X-Total-Count.
 * Until that endpoint is deployed (404), falls back to the older capped name + Tenant ID search.
 */
export async function searchWorkspaceOrganizationsServer(
  params: WorkspaceOrganizationSearchParams,
): Promise<WorkspaceOrganizationSearchResult> {
  const query = params.query.trim();
  const pageSize = Math.min(Math.max(params.pageSize, 1), WORKSPACE_SEARCH_MAX_PAGE_SIZE);
  const page = Math.max(params.page, 0);
  const search = new URLSearchParams({ page: String(page), size: String(pageSize) });
  if (query) search.set('q', query);
  if (params.isActive !== undefined) search.set('isActive', String(params.isActive));
  if (params.suspended !== undefined) search.set('suspended', String(params.suspended));
  if (params.hasTenantId !== undefined) search.set('hasTenantId', String(params.hasTenantId));
  if (params.siteType?.trim()) search.set('siteType', params.siteType.trim());

  const legacyPaged = async (): Promise<WorkspaceOrganizationSearchResult> => {
    const legacy = await searchTenantOrganizationsForSelectServer(query);
    const start = page * pageSize;
    return { organizations: legacy.slice(start, start + pageSize), totalCount: legacy.length };
  };

  try {
    const response = await fetchWithJwtRetry(
      `${getApiBaseUrl()}/api/tenant-organizations/search?${search.toString()}`,
      { cache: 'no-store' },
    );
    // 404 (not deployed) or 4xx/5xx (e.g. 400 schema mismatch) → name + tenantIdContains merge
    if (!response.ok) {
      console.warn(
        `[searchWorkspaceOrganizationsServer] /search returned ${response.status}; using legacy name+tenantId search`,
      );
      return legacyPaged();
    }
    const body = (await response.json()) as unknown;
    const rows = (Array.isArray(body) ? body : []) as TenantOrganizationDTO[];
    const headerCount = Number.parseInt(response.headers.get('x-total-count') || '', 10);
    const organizations = await filterOrgsForCurrentAdmin(rows);
    return {
      organizations,
      totalCount: Number.isFinite(headerCount) ? headerCount : organizations.length,
    };
  } catch (error) {
    console.error('[searchWorkspaceOrganizationsServer] Failed; using legacy fallback:', error);
    try {
      return await legacyPaged();
    } catch (legacyError) {
      console.error('[searchWorkspaceOrganizationsServer] Legacy fallback failed:', legacyError);
      return { organizations: [], totalCount: 0 };
    }
  }
}

export type TenantOrganizationListPageParams = {
  page: number;
  pageSize: number;
  search?: string;
  subscriptionStatus?: string;
  isActive?: boolean;
  sortBy?: TenantOrganizationFilters['sortBy'];
  sortOrder?: TenantOrganizationFilters['sortOrder'];
};

/**
 * Main Tenant Organizations list loader.
 * Empty search → paginated criteria list.
 * Non-empty search → multi-field workspace search (name, domain, email, city, website Tenant IDs)
 * with legacy name + tenantIdContains fallback when /search is unavailable.
 */
export async function fetchTenantOrganizationListPageServer(
  params: TenantOrganizationListPageParams,
): Promise<PaginatedResponse<TenantOrganizationDTO>> {
  const page = Math.max(params.page, 0);
  const pageSize = Math.min(Math.max(params.pageSize, 1), WORKSPACE_SEARCH_MAX_PAGE_SIZE);
  const search = (params.search || '').trim();

  try {
    if (!search) {
      return await fetchTenantOrganizations(
        { page, pageSize },
        {
          subscriptionStatus: params.subscriptionStatus || undefined,
          isActive: params.isActive,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
        },
      );
    }

    const workspace = await searchWorkspaceOrganizationsServer({
      query: search,
      page,
      pageSize,
      isActive: params.isActive,
    });

    let organizations = await attachWebsiteTenantIds(workspace.organizations);

    const status = (params.subscriptionStatus || '').trim();
    if (status) {
      organizations = organizations.filter(
        (org) => (org.subscriptionStatus || '').toUpperCase() === status.toUpperCase(),
      );
    }

    const totalCount = status ? organizations.length : workspace.totalCount;
    return {
      data: organizations,
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize) || 1),
    };
  } catch (error) {
    console.error('[fetchTenantOrganizationListPageServer] Failed:', error);
    throw new Error('Failed to fetch tenant organizations');
  }
}
