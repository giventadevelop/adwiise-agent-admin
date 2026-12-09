'use server';

import {
  appendAdminTenantFilter,
  assertPlatformSuperAdmin,
  headersForAdminTenantScope,
} from '@/app/admin/adminAccessServer';
import { getBackendApiUrl, getDefaultPageSize } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type { UserProfileAccessRoleDTO } from '@/types';

export type FetchUserProfileAccessRolesParams = {
  search?: string;
  searchField?: string;
  roleCode?: string;
  clerkEnvironment?: string;
  page?: number;
  pageSize?: number;
  tenantId?: string;
};

export async function fetchUserProfileAccessRolesServer({
  search = '',
  searchField = 'all',
  roleCode = '',
  clerkEnvironment = '',
  page = 1,
  pageSize,
  tenantId,
}: FetchUserProfileAccessRolesParams): Promise<{
  data: UserProfileAccessRoleDTO[];
  totalCount: number;
}> {
  await assertPlatformSuperAdmin();

  const params = new URLSearchParams();
  const trimmed = search.trim();
  if (trimmed) {
    if (searchField === 'all' || !searchField) {
      params.append('search.contains', trimmed);
    } else {
      params.append(`${searchField}.contains`, trimmed);
    }
  }
  if (roleCode.trim()) {
    params.append('roleCode.equals', roleCode.trim());
  }
  if (clerkEnvironment.trim()) {
    params.append('clerkEnvironment.equals', clerkEnvironment.trim());
  }
  params.append('page', String(Math.max(0, (page ?? 1) - 1)));
  params.append('size', String(pageSize ?? getDefaultPageSize()));
  params.append('sort', 'id,desc');
  await appendAdminTenantFilter(params, tenantId);

  const url = `${getBackendApiUrl()}/api/user-profile-access-roles?${params.toString()}`;
  const res = await fetchWithJwtRetry(url, {
    cache: 'no-store',
    headers: await headersForAdminTenantScope(tenantId),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error('[fetchUserProfileAccessRolesServer] failed', res.status, body);
    throw new Error(`Failed to load profile role mappings (${res.status})`);
  }
  const totalCountHeader = res.headers.get('X-Total-Count') || res.headers.get('x-total-count');
  const data = (await res.json()) as UserProfileAccessRoleDTO[];
  const rows = Array.isArray(data) ? data : [];
  const totalCount = totalCountHeader ? parseInt(totalCountHeader, 10) : rows.length;
  return { data: rows, totalCount: Number.isFinite(totalCount) ? totalCount : rows.length };
}
