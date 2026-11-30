'use server';

import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getAppUrl } from '@/lib/env';
import { getProfilePackPresetSettings } from '@/lib/siteTypePresets';
import { assertCanEditProfileSite } from './profileOwnerServer';
import { fetchRosterCatalog } from '@/app/admin/roster-catalogs/ApiServerActions';
import {
  fetchTenantSettingsByTenantId,
  patchTenantSetting,
} from '@/app/admin/tenant-management/settings/ApiServerActions';
import type {
  PublicProfileDTO,
  ProfileWritingDTO,
  ProfileAchievementDTO,
  ProfileAffiliationDTO,
  ProfileMediaAssetDTO,
  ProfileProjectDTO,
  ProfileAudienceContactDTO,
  ProfileAudienceBulkImportResultDTO,
  ProfilePackDTO,
} from '@/types/profileSite';

const API_BASE_URL = getApiBaseUrl();

export type ProfileCollectionPath =
  | '/api/profile-writings'
  | '/api/profile-achievements'
  | '/api/profile-affiliations'
  | '/api/profile-media-assets'
  | '/api/profile-projects'
  | '/api/profile-services'
  | '/api/profile-family-members'
  | '/api/profile-stats';

/**
 * Load a row by id and check the caller may edit its tenant (admin of that tenant, or its
 * PROFILE_OWNER). When expectedTenantId is given, the row must belong to that tenant.
 */
async function assertRowInTenant(path: string, id: number, expectedTenantId?: string): Promise<void> {
  const res = await fetchWithJwtRetry(`${API_BASE_URL}${path}/${id}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Row ${id} not found`);
  const row = (await res.json()) as { tenantId?: string | null };
  const rowTenant = row.tenantId?.trim();
  if (!rowTenant || (expectedTenantId && rowTenant !== expectedTenantId.trim())) {
    throw new Error('Row belongs to another tenant');
  }
  await assertCanEditProfileSite(rowTenant);
}

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.content)) return obj.content as T[];
    const embedded = obj._embedded as Record<string, unknown> | undefined;
    if (embedded) {
      const firstArray = Object.values(embedded).find(Array.isArray);
      if (firstArray) return firstArray as T[];
    }
  }
  return [];
}

export async function fetchPublicProfileServer(tenantId: string): Promise<PublicProfileDTO | null> {
  try {
    await assertCanEditProfileSite(tenantId);
    const params = new URLSearchParams({ 'tenantId.equals': tenantId, size: '1' });
    const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/public-profiles?${params}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const list = normalizeList<PublicProfileDTO>(await res.json());
    return list[0] ?? null;
  } catch (error) {
    console.error('[fetchPublicProfileServer]', error);
    return null;
  }
}

export async function upsertPublicProfileServer(
  tenantId: string,
  payload: Partial<PublicProfileDTO> & { displayName: string }
): Promise<PublicProfileDTO | null> {
  try {
    await assertCanEditProfileSite(tenantId);
    const existing = await fetchPublicProfileServer(tenantId);
    const body = {
      ...payload,
      tenantId,
      updatedAt: new Date().toISOString(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };

    if (existing?.id) {
      const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/public-profiles/${existing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/merge-patch+json' },
        body: JSON.stringify({ ...body, id: existing.id }),
      });
      if (!res.ok) throw new Error(await res.text());
      return await res.json();
    }

    const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/public-profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  } catch (error) {
    console.error('[upsertPublicProfileServer]', error);
    return null;
  }
}

export async function fetchProfileCollectionServer<T>(
  path: ProfileCollectionPath,
  tenantId: string
): Promise<T[]> {
  try {
    await assertCanEditProfileSite(tenantId);
    const params = new URLSearchParams({
      'tenantId.equals': tenantId,
      sort: 'displayOrder,asc',
      size: '200',
    });
    const res = await fetchWithJwtRetry(`${API_BASE_URL}${path}?${params}`, { cache: 'no-store' });
    if (!res.ok) return [];
    return normalizeList<T>(await res.json());
  } catch (error) {
    console.error(`[fetchProfileCollectionServer] ${path}`, error);
    return [];
  }
}

export async function createProfileItemServer<T extends object>(
  path: ProfileCollectionPath,
  tenantId: string,
  data: T
): Promise<T | null> {
  try {
    await assertCanEditProfileSite(tenantId);
    const body = {
      ...data,
      tenantId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const res = await fetchWithJwtRetry(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  } catch (error) {
    console.error(`[createProfileItemServer] ${path}`, error);
    return null;
  }
}

export async function updateProfileItemServer<T extends object>(
  path: ProfileCollectionPath,
  id: number,
  tenantId: string,
  data: Partial<T>
): Promise<T | null> {
  try {
    await assertRowInTenant(path, id, tenantId);
    const payload = { ...data, id, tenantId, updatedAt: new Date().toISOString() };
    const res = await fetchWithJwtRetry(`${API_BASE_URL}${path}/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  } catch (error) {
    console.error(`[updateProfileItemServer] ${path}`, error);
    return null;
  }
}

export async function deleteProfileItemServer(
  path: ProfileCollectionPath,
  id: number
): Promise<boolean> {
  try {
    await assertRowInTenant(path, id);
    const res = await fetchWithJwtRetry(`${API_BASE_URL}${path}/${id}`, { method: 'DELETE' });
    return res.ok;
  } catch (error) {
    console.error(`[deleteProfileItemServer] ${path}`, error);
    return false;
  }
}

/** Convenience typed fetchers */
export async function fetchProfileWritingsServer(tenantId: string) {
  return fetchProfileCollectionServer<ProfileWritingDTO>('/api/profile-writings', tenantId);
}
export async function fetchProfileAchievementsServer(tenantId: string) {
  return fetchProfileCollectionServer<ProfileAchievementDTO>('/api/profile-achievements', tenantId);
}
export async function fetchProfileAffiliationsServer(tenantId: string) {
  return fetchProfileCollectionServer<ProfileAffiliationDTO>('/api/profile-affiliations', tenantId);
}
export async function fetchProfileMediaAssetsServer(tenantId: string) {
  return fetchProfileCollectionServer<ProfileMediaAssetDTO>('/api/profile-media-assets', tenantId);
}
export async function fetchProfileProjectsServer(tenantId: string) {
  return fetchProfileCollectionServer<ProfileProjectDTO>('/api/profile-projects', tenantId);
}

export async function fetchProfileAudienceContactsServer(
  tenantId: string,
  params?: { emailContains?: string; page?: number; size?: number }
): Promise<{ contacts: ProfileAudienceContactDTO[]; totalCount: number }> {
  try {
    await assertCanEditProfileSite(tenantId);
    const qs = new URLSearchParams({
      'tenantId.equals': tenantId,
      sort: 'createdAt,desc',
      size: String(params?.size ?? 20),
      page: String(params?.page ?? 0),
    });
    if (params?.emailContains?.trim()) {
      qs.append('email.contains', params.emailContains.trim());
    }
    const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/profile-audience-contacts?${qs}`, {
      cache: 'no-store',
    });
    if (!res.ok) return { contacts: [], totalCount: 0 };
    const data = await res.json();
    const contacts = normalizeList<ProfileAudienceContactDTO>(data);
    const totalCount =
      typeof data === 'object' && data !== null && 'totalElements' in data
        ? Number((data as { totalElements: number }).totalElements)
        : contacts.length;
    return { contacts, totalCount };
  } catch (error) {
    console.error('[fetchProfileAudienceContactsServer]', error);
    return { contacts: [], totalCount: 0 };
  }
}

export async function createProfileAudienceContactServer(
  tenantId: string,
  data: Omit<ProfileAudienceContactDTO, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>
): Promise<ProfileAudienceContactDTO | null> {
  try {
    await assertCanEditProfileSite(tenantId);
    const profile = await fetchPublicProfileServer(tenantId);
    if (!profile?.id) return null;
    const body = {
      ...data,
      tenantId,
      publicProfileId: profile.id,
      source: data.source ?? 'ADMIN_MANUAL',
      optInStatus: data.optInStatus ?? 'OPTED_IN',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/profile-audience-contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  } catch (error) {
    console.error('[createProfileAudienceContactServer]', error);
    return null;
  }
}

export async function updateProfileAudienceContactServer(
  tenantId: string,
  id: number,
  data: Partial<ProfileAudienceContactDTO>
): Promise<ProfileAudienceContactDTO | null> {
  try {
    await assertRowInTenant('/api/profile-audience-contacts', id, tenantId);
    const payload = { ...data, id, tenantId, updatedAt: new Date().toISOString() };
    const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/profile-audience-contacts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  } catch (error) {
    console.error('[updateProfileAudienceContactServer]', error);
    return null;
  }
}

export async function deleteProfileAudienceContactServer(id: number): Promise<boolean> {
  try {
    await assertRowInTenant('/api/profile-audience-contacts', id);
    const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/profile-audience-contacts/${id}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (error) {
    console.error('[deleteProfileAudienceContactServer]', error);
    return false;
  }
}

export async function bulkImportProfileAudienceServer(
  tenantId: string,
  contacts: Partial<ProfileAudienceContactDTO>[]
): Promise<ProfileAudienceBulkImportResultDTO | null> {
  try {
    await assertCanEditProfileSite(tenantId);
    const profile = await fetchPublicProfileServer(tenantId);
    if (!profile?.id) return null;
    const payload = contacts
      .filter((c) => c.email?.trim())
      .map((c) => ({
        email: c.email!.trim(),
        firstName: c.firstName ?? '',
        lastName: c.lastName ?? '',
        notes: c.notes ?? '',
        tenantId,
        publicProfileId: profile.id,
        source: 'CSV_IMPORT' as const,
        optInStatus: c.optInStatus ?? 'OPTED_IN',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
    const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/profile-audience-contacts/bulk-import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': tenantId },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await res.text());
    return await res.json();
  } catch (error) {
    console.error('[bulkImportProfileAudienceServer]', error);
    return null;
  }
}

export async function sendToProfileAudienceServer(
  templateId: number
): Promise<{ success: boolean; message?: string }> {
  try {
    await assertRowInTenant('/api/promotion-email-templates', templateId);
    const baseUrl = getAppUrl();
    const url = `${baseUrl}/api/proxy/promotion-email-templates/${templateId}/send-to-profile-audience`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      return { success: false, message: await res.text() };
    }
    return { success: true };
  } catch (error) {
    console.error('[sendToProfileAudienceServer]', error);
    return { success: false, message: String(error) };
  }
}

/** Choices for the profile page dropdowns. Catalogs include shared rows plus this tenant's own. */
export interface ProfileLookupOption {
  value: string;
  label: string;
}

export interface ProfileLookups {
  packs: ProfileLookupOption[];
  achievementCategories: ProfileLookupOption[];
  sportsCategories: ProfileLookupOption[];
  galleryAlbums: ProfileLookupOption[];
}

export async function fetchProfileLookupsServer(tenantId: string): Promise<ProfileLookups> {
  try {
    await assertCanEditProfileSite(tenantId);
  } catch {
    return { packs: [], achievementCategories: [], sportsCategories: [], galleryAlbums: [] };
  }
  const headers = { 'X-Tenant-ID': tenantId };
  const packs = fetchWithJwtRetry(`${API_BASE_URL}/api/profile-packs?size=500&sort=sortOrder,asc`, {
    cache: 'no-store',
    headers,
  })
    .then(async (res) => (res.ok ? normalizeList<ProfilePackDTO>(await res.json()) : []))
    .catch(() => [] as ProfilePackDTO[]);
  const albumParams = new URLSearchParams({ 'tenantId.equals': tenantId, size: '500', sort: 'displayOrder,asc' });
  const albums = fetchWithJwtRetry(`${API_BASE_URL}/api/gallery-albums?${albumParams}`, { cache: 'no-store', headers })
    .then(async (res) => (res.ok ? normalizeList<{ id: number; title: string }>(await res.json()) : []))
    .catch(() => [] as { id: number; title: string }[]);
  const catalog = (resource: 'achievement-categories' | 'sports-categories') =>
    fetchRosterCatalog(resource, tenantId).catch(() => []);
  const [packRows, albumRows, achievementRows, sportRows] = await Promise.all([
    packs,
    albums,
    catalog('achievement-categories'),
    catalog('sports-categories'),
  ]);
  const byId = (rows: { id?: number | null; label: string; isActive?: boolean | null }[]) =>
    rows
      .filter((row) => row.id != null && row.isActive !== false)
      .map((row) => ({ value: String(row.id), label: row.label }));
  return {
    packs: packRows
      .filter((row) => row.isActive !== false)
      .map((row) => ({ value: row.code, label: row.hint ? `${row.label} (${row.hint})` : row.label })),
    achievementCategories: byId(achievementRows),
    sportsCategories: byId(sportRows),
    galleryAlbums: albumRows.map((row) => ({ value: String(row.id), label: row.title })),
  };
}

/**
 * Turn on the homepage sections and header links that suit a profile pack.
 * Returns false when the pack has no preset of its own or the settings row is missing.
 */
export async function applyProfilePackPresetsServer(tenantId: string, packCode: string): Promise<boolean> {
  const preset = getProfilePackPresetSettings(packCode);
  if (!preset) return false;
  try {
    await assertCanEditProfileSite(tenantId);
    const settings = await fetchTenantSettingsByTenantId(tenantId);
    if (!settings?.id) return false;
    await patchTenantSetting(settings.id, { ...preset, tenantId });
    return true;
  } catch (error) {
    console.error('[applyProfilePackPresetsServer]', error);
    return false;
  }
}
