'use server';

import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { fetchTenantOrganization, fetchTenantOrganizations } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import type { TenantSettingsDTO } from '@/app/admin/tenant-management/types';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';

export type RepositoryDirectoryRow = {
  id: number;
  tenantId: string;
  organizationId: number | null;
  organizationName: string;
  repositoryUrl: string;
  repositoryProjectFolder: string;
};

export type RepositoryDirectoryPage = {
  rows: RepositoryDirectoryRow[];
  totalCount: number;
  page: number;
  pageSize: number;
};

const PAGE_SIZE = 20;

function asSettingsList(body: unknown): TenantSettingsDTO[] {
  if (Array.isArray(body)) return body as TenantSettingsDTO[];
  if (body && typeof body === 'object' && Array.isArray((body as { content?: unknown }).content)) {
    return (body as { content: TenantSettingsDTO[] }).content;
  }
  return [];
}

function organizationFrom(row: TenantSettingsDTO): { id: number | null; name: string } {
  const nested = row.tenantOrganization;
  const id = typeof nested?.id === 'number' ? nested.id : null;
  return { id, name: nested?.organizationName?.trim() || '' };
}

function toRow(row: TenantSettingsDTO): RepositoryDirectoryRow | null {
  if (typeof row.id !== 'number' || !row.tenantId) return null;
  const organization = organizationFrom(row);
  return {
    id: row.id,
    tenantId: row.tenantId,
    organizationId: organization.id,
    organizationName: organization.name,
    repositoryUrl: row.repositoryUrl?.trim() || '',
    repositoryProjectFolder: row.repositoryProjectFolder?.trim() || '',
  };
}

async function withOrganizationNames(rows: RepositoryDirectoryRow[]): Promise<RepositoryDirectoryRow[]> {
  const missingIds = [...new Set(rows.filter((row) => !row.organizationName && row.organizationId).map((row) => row.organizationId as number))];
  const names = new Map<number, string>();
  await Promise.all(missingIds.map(async (id) => {
    const organization = await fetchTenantOrganization(id).catch(() => null);
    if (organization?.organizationName) names.set(id, organization.organizationName);
  }));
  return rows.map((row) => {
    if (row.organizationName || !row.organizationId) return row;
    return { ...row, organizationName: names.get(row.organizationId) || `Organization #${row.organizationId}` };
  });
}

async function fetchSettings(params: URLSearchParams): Promise<TenantSettingsDTO[]> {
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/tenant-settings?${params.toString()}`,
    { cache: 'no-store' },
  );
  if (!response.ok) {
    throw new Error(`Could not load tenant settings (${response.status}).`);
  }
  return asSettingsList(await response.json());
}

async function fetchSettingsPage(page: number, pageSize: number): Promise<{ rows: RepositoryDirectoryRow[]; totalCount: number }> {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('size', String(pageSize));
  params.set('sort', 'tenantId,asc');
  const response = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/tenant-settings?${params.toString()}`,
    { cache: 'no-store' },
  );
  if (!response.ok) {
    throw new Error(`Could not load tenant settings (${response.status}).`);
  }
  const totalCount = Number(response.headers.get('x-total-count') || '0');
  const rows = await withOrganizationNames(
    asSettingsList(await response.json()).map(toRow).filter((row): row is RepositoryDirectoryRow => row != null),
  );
  return { rows, totalCount };
}

async function searchSettings(query: string): Promise<RepositoryDirectoryRow[]> {
  const byTenant = new URLSearchParams({ 'tenantId.contains': query, size: '500', sort: 'tenantId,asc' });
  const byUrl = new URLSearchParams({ 'repositoryUrl.contains': query, size: '500', sort: 'tenantId,asc' });
  const byFolder = new URLSearchParams({ 'repositoryProjectFolder.contains': query, size: '500', sort: 'tenantId,asc' });
  const [tenantRows, urlRows, folderRows, organizations] = await Promise.all([
    fetchSettings(byTenant),
    fetchSettings(byUrl),
    fetchSettings(byFolder),
    fetchTenantOrganizations({ page: 0, pageSize: 100 }, { search: query }).catch(() => ({ data: [] as { id?: number }[] })),
  ]);
  const orgIds = (organizations.data || []).map((org) => org.id).filter((id): id is number => typeof id === 'number');
  const orgRows = (
    await Promise.all(
      orgIds.map((id) => fetchSettings(new URLSearchParams({ 'tenantOrganizationId.equals': String(id), size: '200' }))),
    )
  ).flat();
  const merged = new Map<number, RepositoryDirectoryRow>();
  for (const row of [...tenantRows, ...urlRows, ...folderRows, ...orgRows]) {
    const mapped = toRow(row);
    if (mapped) merged.set(mapped.id, mapped);
  }
  return withOrganizationNames([...merged.values()].sort((a, b) => a.tenantId.localeCompare(b.tenantId)));
}

export async function searchRepositoryDirectory(query: string, page = 0): Promise<RepositoryDirectoryPage> {
  await assertPlatformSuperAdmin();
  const trimmed = query.trim();
  if (!trimmed) {
    const result = await fetchSettingsPage(page, PAGE_SIZE);
    return { ...result, page, pageSize: PAGE_SIZE };
  }
  const all = await searchSettings(trimmed);
  const start = page * PAGE_SIZE;
  return {
    rows: all.slice(start, start + PAGE_SIZE),
    totalCount: all.length,
    page,
    pageSize: PAGE_SIZE,
  };
}
