'use server';

import { getCurrentAdminAccess, resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type { AccessRoleDTO, DomainOwnershipCatalogDTO, ProfilePackCatalogDTO, RecommendationCategoryDTO, RetailerSizeBandDTO, RetailerTypeDTO, SiteTypeCatalogDTO, SubscriptionPlanCatalogDTO } from '@/types/accessCatalog';

type CatalogRow = AccessRoleDTO | RetailerTypeDTO | RetailerSizeBandDTO | RecommendationCategoryDTO | SiteTypeCatalogDTO | SubscriptionPlanCatalogDTO | DomainOwnershipCatalogDTO | ProfilePackCatalogDTO;

function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { content?: unknown }).content)) {
    return (data as { content: T[] }).content;
  }
  return [];
}

async function readError(response: Response): Promise<string> {
  const text = await response.text();
  if (!text) return `Request failed (${response.status})`;
  try {
    const body = JSON.parse(text) as { detail?: string; title?: string; message?: string };
    return body.detail || body.message || body.title || text;
  } catch {
    return text;
  }
}

async function fetchCatalog<T>(resource: string, tenantId?: string | null): Promise<T[]> {
  const headers: Record<string, string> = {};
  const scoped = tenantId?.trim();
  if (scoped) headers['X-Tenant-ID'] = scoped;
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/${resource}?size=2000&sort=sortOrder,asc`,
    { cache: 'no-store', headers }
  );
  if (!response.ok) throw new Error(await readError(response));
  return asList<T>(await response.json());
}

async function writeHeaders(shared: boolean, tenantId?: string | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (shared) {
    const access = await getCurrentAdminAccess();
    if (!access.isPlatformSuperAdmin) {
      throw new Error('Only a platform super admin can change a shared catalog row');
    }
    headers['X-Catalog-Global-Write'] = 'true';
    return headers;
  }
  headers['X-Tenant-ID'] = await resolveAdminMutationTenantId(tenantId);
  return headers;
}

async function saveCatalog<T extends CatalogRow>(
  resource: string,
  row: T,
  shared: boolean,
  tenantId?: string | null
): Promise<T> {
  const headers = await writeHeaders(shared, tenantId);
  const body = {
    ...row,
    code: row.code.trim(),
    label: row.label.trim(),
    sortOrder: row.sortOrder ?? 0,
    isActive: row.isActive !== false,
    tenantId: shared ? null : headers['X-Tenant-ID'],
  };
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/${resource}${row.id != null ? `/${row.id}` : ''}`,
    {
      method: row.id != null ? 'PUT' : 'POST',
      headers,
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

async function deleteCatalog(resource: string, row: CatalogRow): Promise<void> {
  if (row.id == null) throw new Error('Catalog row has no id');
  const headers = await writeHeaders(!row.tenantId, row.tenantId);
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/${resource}/${row.id}`, {
    method: 'DELETE',
    headers,
  });
  if (!response.ok && response.status !== 204) throw new Error(await readError(response));
}

export async function fetchAccessRoles(tenantId?: string | null): Promise<AccessRoleDTO[]> {
  return fetchCatalog<AccessRoleDTO>('access-roles', tenantId);
}

export async function fetchRetailerTypes(tenantId?: string | null): Promise<RetailerTypeDTO[]> {
  return fetchCatalog<RetailerTypeDTO>('retailer-types', tenantId);
}

export async function fetchSiteTypes(tenantId?: string | null): Promise<SiteTypeCatalogDTO[]> {
  return fetchCatalog<SiteTypeCatalogDTO>('site-types', tenantId);
}

export async function fetchDomainOwnerships(tenantId?: string | null): Promise<DomainOwnershipCatalogDTO[]> {
  return fetchCatalog<DomainOwnershipCatalogDTO>('domain-ownerships', tenantId);
}

export async function fetchSubscriptionPlans(tenantId?: string | null): Promise<SubscriptionPlanCatalogDTO[]> {
  return fetchCatalog<SubscriptionPlanCatalogDTO>('subscription-plans', tenantId);
}

/** Active roles a caller may assign. Platform-super roles stay hidden from tenant admins. */
export async function fetchAssignableAccessRoles(tenantId?: string | null): Promise<AccessRoleDTO[]> {
  const access = await getCurrentAdminAccess();
  const rows = await fetchAccessRoles(tenantId);
  return rows.filter((row) => {
    if (row.isActive === false) return false;
    if (row.platformSuper && !access.isPlatformSuperAdmin) return false;
    return true;
  });
}

export async function saveAccessRole(row: AccessRoleDTO, shared: boolean, tenantId?: string | null) {
  return saveCatalog('access-roles', row, shared, tenantId);
}

export async function saveRetailerType(row: RetailerTypeDTO, shared: boolean, tenantId?: string | null) {
  return saveCatalog('retailer-types', { ...row, siteTypeCode: row.siteTypeCode || 'RETAIL' }, shared, tenantId);
}

export async function saveSiteType(row: SiteTypeCatalogDTO, shared: boolean, tenantId?: string | null) {
  return saveCatalog('site-types', row, shared, tenantId);
}

export async function saveDomainOwnership(row: DomainOwnershipCatalogDTO, shared: boolean, tenantId?: string | null) {
  return saveCatalog('domain-ownerships', row, shared, tenantId);
}

export async function saveSubscriptionPlan(row: SubscriptionPlanCatalogDTO, shared: boolean, tenantId?: string | null) {
  return saveCatalog('subscription-plans', row, shared, tenantId);
}

export async function deleteAccessRole(row: AccessRoleDTO) {
  return deleteCatalog('access-roles', row);
}

export async function deleteRetailerType(row: RetailerTypeDTO) {
  return deleteCatalog('retailer-types', row);
}

export async function deleteSiteType(row: SiteTypeCatalogDTO) {
  return deleteCatalog('site-types', row);
}

export async function deleteDomainOwnership(row: DomainOwnershipCatalogDTO) {
  return deleteCatalog('domain-ownerships', row);
}

export async function deleteSubscriptionPlan(row: SubscriptionPlanCatalogDTO) {
  return deleteCatalog('subscription-plans', row);
}

export async function fetchRetailerSizeBands(): Promise<RetailerSizeBandDTO[]> {
  return fetchCatalog<RetailerSizeBandDTO>('retailer-size-bands');
}

export async function saveRetailerSizeBand(row: RetailerSizeBandDTO) {
  return saveCatalog('retailer-size-bands', row, true);
}

export async function deleteRetailerSizeBand(row: RetailerSizeBandDTO) {
  return deleteCatalog('retailer-size-bands', row);
}

export async function fetchRecommendationCategories(): Promise<RecommendationCategoryDTO[]> {
  return fetchCatalog<RecommendationCategoryDTO>('recommendation-categories');
}

export async function saveRecommendationCategory(row: RecommendationCategoryDTO) {
  return saveCatalog('recommendation-categories', row, true);
}

export async function deleteRecommendationCategory(row: RecommendationCategoryDTO) {
  return deleteCatalog('recommendation-categories', row);
}

/** Profile types for personal profile sites (profile_pack). */
export async function fetchProfilePacks(tenantId?: string | null): Promise<ProfilePackCatalogDTO[]> {
  return fetchCatalog<ProfilePackCatalogDTO>('profile-packs', tenantId);
}

export async function saveProfilePack(row: ProfilePackCatalogDTO, shared: boolean, tenantId?: string | null) {
  return saveCatalog('profile-packs', { ...row, siteTypeCode: row.siteTypeCode || 'PERSONAL_PROFILE' }, shared, tenantId);
}

export async function deleteProfilePack(row: ProfilePackCatalogDTO) {
  return deleteCatalog('profile-packs', row);
}
