'use server';

import {
  appendAdminTenantFilter,
  headersForAdminTenantScope,
  resolveAdminMutationTenantId,
} from '@/app/admin/adminAccessServer';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type { LastMatchDTO } from '@/types/lastMatch';

const API_BASE = '/api/last-matches';

function normalizeList(data: unknown): LastMatchDTO[] {
  if (Array.isArray(data)) return data as LastMatchDTO[];
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.content)) return obj.content as LastMatchDTO[];
    const embedded = obj._embedded as Record<string, unknown> | undefined;
    if (embedded) {
      const firstArray = Object.values(embedded).find(Array.isArray);
      if (firstArray) return firstArray as LastMatchDTO[];
    }
  }
  return [];
}

async function request<T>(path: string, init: RequestInit = {}, scopeTenantId?: string | null): Promise<T> {
  const scopedHeaders = await headersForAdminTenantScope(scopeTenantId);
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...scopedHeaders,
      ...(init.headers || {}),
    },
  });
  if (!response.ok) {
    const details = await response.text();
    if (details.includes('timezoneinvalid')) throw new Error('That time zone is not recognised. Pick one from the list.');
    throw new Error(details || `Request failed (${response.status})`);
  }
  if (response.status === 204) return null as T;
  return response.json();
}

/** Every match card for the tenant (results and fixtures), newest priority first. */
export async function listMatchCards(tenantId?: string | null): Promise<LastMatchDTO[]> {
  const params = new URLSearchParams({ size: '400', sort: 'priorityOrder,asc' });
  await appendAdminTenantFilter(params, tenantId);
  const data = await request<unknown>(`${API_BASE}?${params.toString()}`, {}, tenantId);
  return normalizeList(data);
}

/**
 * Create, or replace an existing card with PUT so cleared fields (kickoff time,
 * time zone) are really cleared; PATCH would keep the old values.
 */
export async function saveMatchCard(card: LastMatchDTO, tenantId?: string | null): Promise<LastMatchDTO> {
  const resolvedTenantId = await resolveAdminMutationTenantId(tenantId || card.tenantId);
  const body = {
    ...card,
    kickoffTime: card.kickoffTime || null,
    timeZone: card.timeZone || null,
    tenantId: resolvedTenantId,
  };
  if (card.id) {
    return request<LastMatchDTO>(
      `${API_BASE}/${card.id}`,
      { method: 'PUT', body: JSON.stringify({ ...body, id: card.id }) },
      resolvedTenantId,
    );
  }
  const now = new Date().toISOString();
  return request<LastMatchDTO>(
    API_BASE,
    { method: 'POST', body: JSON.stringify({ ...body, id: null, createdAt: now, updatedAt: now }) },
    resolvedTenantId,
  );
}

export async function deleteMatchCard(id: number, tenantId?: string | null): Promise<void> {
  await request(`${API_BASE}/${id}`, { method: 'DELETE' }, tenantId);
}
