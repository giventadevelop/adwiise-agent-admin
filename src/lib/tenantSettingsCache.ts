import type { TenantSettingsDTO } from '@/types';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { logServerFetchFailure } from '@/lib/logServerFetchFailure';

/**
 * Tenant settings by tenant ID. Deliberately not cached: tenant settings are an identity
 * lookup (tenant -> organization, suspension, branding), and a cached copy goes wrong
 * whenever rows change outside this process (SQL fixes, another server, the admin app).
 * The name is kept so existing imports keep working.
 */
export async function getTenantSettings(tenantId: string): Promise<TenantSettingsDTO | null> {
  try {
    const apiBase = getApiBaseUrl();
    const url = `${apiBase}/api/tenant-settings?tenantId.equals=${encodeURIComponent(tenantId)}`;
    const res = await fetchWithJwtRetry(url, { cache: 'no-store' });
    if (!res.ok) {
      console.warn(`[tenantSettingsCache] Failed to fetch tenant settings for tenantId=${tenantId}: ${res.status}`);
      return null;
    }
    const data = await res.json();
    const settings: TenantSettingsDTO | null = Array.isArray(data) ? data[0] : data;
    return settings;
  } catch (error) {
    logServerFetchFailure('tenantSettingsCache', error);
    return null;
  }
}
