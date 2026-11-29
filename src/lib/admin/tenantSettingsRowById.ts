import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import type { TenantSettingsDTO } from '@/app/admin/tenant-management/types';

/**
 * Load one tenant_settings row by primary key straight from the database.
 *
 * Do not use GET /api/tenant-settings/{id} for this. That endpoint is served from the
 * backend's id-keyed caches (Spring @Cacheable + Hibernate second-level cache). When rows
 * are changed or renumbered directly in SQL, those caches keep the old id -> tenant mapping
 * for hours, and the admin then shows (and saves) a different tenant than the list row the
 * person clicked. The criteria list query (`id.equals`) always reads the current row.
 *
 * Returns null when no row has that id.
 */
export async function fetchTenantSettingsRowById(id: number): Promise<TenantSettingsDTO | null> {
  if (!Number.isFinite(id) || id <= 0) return null;
  const params = new URLSearchParams({ 'id.equals': String(id), page: '0', size: '1' });
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/tenant-settings?${params.toString()}`,
    { cache: 'no-store' },
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch tenant setting ${id}: ${response.status} ${response.statusText}`);
  }
  const body = (await response.json().catch(() => null)) as unknown;
  const rows: unknown[] = Array.isArray(body)
    ? body
    : body && typeof body === 'object' && Array.isArray((body as { content?: unknown }).content)
      ? ((body as { content: unknown[] }).content)
      : [];
  const row = rows.find((item) => Number((item as { id?: unknown })?.id) === id);
  return (row as TenantSettingsDTO | undefined) ?? null;
}
