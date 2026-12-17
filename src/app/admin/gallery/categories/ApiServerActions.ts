'use server';

import {
  appendAdminTenantFilter,
  headersForAdminTenantScope,
  resolveAdminMutationTenantId,
} from '@/app/admin/adminAccessServer';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import { withTenantId } from '@/lib/withTenantId';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';
import { throwFormattedBackendError } from '@/lib/api/formatBackendError';
import type { GalleryCategoryDTO } from '@/types';

const API_BASE_URL = getApiBaseUrl();

async function headersForTenantScope(
  tenantId: string | undefined,
  extra: Record<string, string> = {},
): Promise<Record<string, string>> {
  return headersForAdminTenantScope(tenantId, extra);
}

export type FetchGalleryCategoriesOptions = {
  /** When true, include inactive categories (admin list). Default false for album dropdowns. */
  includeInactive?: boolean;
  size?: number;
};

/** Gallery categories for album dropdowns and category admin (tenant-scoped). */
export async function fetchGalleryCategoriesServer(
  tenantId?: string,
  options: FetchGalleryCategoriesOptions = {},
): Promise<GalleryCategoryDTO[]> {
  try {
    const params = new URLSearchParams();
    params.append('page', '0');
    params.append('size', String(options.size ?? 100));
    params.append('sort', 'sortOrder,asc');
    params.append('sort', 'displayName,asc');
    if (!options.includeInactive) {
      params.append('isActive.equals', 'true');
    }
    await appendAdminTenantFilter(params, tenantId);

    const url = `${API_BASE_URL}/api/gallery-categories?${params.toString()}`;
    const res = await fetchWithJwtRetry(url, {
      cache: 'no-store',
      headers: await headersForTenantScope(tenantId),
    });
    if (!res.ok) {
      console.error('[fetchGalleryCategoriesServer] Failed:', res.status, res.statusText);
      return [];
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('[fetchGalleryCategoriesServer]', error);
    return [];
  }
}

export async function fetchGalleryCategoryServer(
  categoryId: number,
  tenantId?: string,
): Promise<GalleryCategoryDTO | null> {
  try {
    const url = `${API_BASE_URL}/api/gallery-categories/${categoryId}`;
    const res = await fetchWithJwtRetry(url, {
      cache: 'no-store',
      headers: await headersForTenantScope(tenantId),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error('[fetchGalleryCategoryServer]', error);
    return null;
  }
}

export async function createGalleryCategoryServer(
  category: Omit<GalleryCategoryDTO, 'id' | 'createdAt' | 'updatedAt'>,
  tenantId?: string,
): Promise<GalleryCategoryDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId ?? category.tenantId);
  const payload = stampCreateTimestamps(
    withTenantId({
      ...category,
      ...(tid ? { tenantId: tid } : {}),
    }),
  );

  const url = `${API_BASE_URL}/api/gallery-categories`;
  const res = await fetchWithJwtRetry(url, {
    method: 'POST',
    headers: await headersForTenantScope(tid, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error('[createGalleryCategoryServer]', res.status, errorText);
    throwFormattedBackendError(errorText, 'Failed to create gallery category');
  }

  return await res.json();
}

export async function updateGalleryCategoryServer(
  categoryId: number,
  updates: Partial<GalleryCategoryDTO>,
  tenantId?: string,
): Promise<GalleryCategoryDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId ?? updates.tenantId);
  const payload = withTenantId({
    ...updates,
    id: categoryId,
    ...(tid ? { tenantId: tid } : {}),
    updatedAt: new Date().toISOString(),
  });

  const url = `${API_BASE_URL}/api/gallery-categories/${categoryId}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'PATCH',
    headers: await headersForTenantScope(tid, { 'Content-Type': 'application/merge-patch+json' }),
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error('[updateGalleryCategoryServer]', res.status, errorText);
    throwFormattedBackendError(errorText, 'Failed to update gallery category');
  }

  return await res.json();
}

export async function deleteGalleryCategoryServer(
  categoryId: number,
  tenantId?: string,
): Promise<void> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const url = `${API_BASE_URL}/api/gallery-categories/${categoryId}`;
  const res = await fetchWithJwtRetry(url, {
    method: 'DELETE',
    cache: 'no-store',
    headers: await headersForTenantScope(tid),
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error('[deleteGalleryCategoryServer]', res.status, errorText);
    throwFormattedBackendError(errorText, 'Failed to delete gallery category');
  }
}
