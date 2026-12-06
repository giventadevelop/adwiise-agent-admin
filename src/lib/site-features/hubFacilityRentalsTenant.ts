import 'server-only';
import { cache } from 'react';
import { publicSpaces } from '@adwiise/site-features/facility-rentals';
import { readSiteFeatureFlags } from '@adwiise/site-features/site-flags';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import { getTenantSuspension } from '@/lib/tenantSuspension/server';
import type { TenantSettingsDTO } from '@/types';
import { hubFacilityRentalsBackend } from './facilityRentalsBackend';

/**
 * Who may use the hub-hosted public booking page /t/[tenantId]/facilities.
 *
 * A tenant passes when ALL of these hold (checked on the server for every page load and again
 * before every booking is created):
 *   1. The path value looks like a tenant ID (letters, digits, _ and -).
 *   2. The tenant exists: it has a tenant_settings row.
 *   3. A platform super admin turned on tenant_settings.facility_rentals_enabled (Tenant Settings >
 *      General > Site feature switches). Only while the backend does not return that field yet,
 *      the old env allowlist HUB_FACILITY_RENTALS_TENANT_IDS (comma-separated, optional) applies instead.
 *   4. Its public website is not suspended (tenant or organization suspension).
 *   5. It has at least one facility space that is public AND active.
 *
 * Any failure means "not available" (the page answers 404). Nothing here ever falls back to the
 * hub's own NEXT_PUBLIC_TENANT_ID. Results are not cached across requests (identity data policy);
 * React cache() only dedupes calls within one request.
 */

const TENANT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;

export type HubFacilityTenantFailure =
  | 'invalid'
  | 'not-allowlisted'
  | 'disabled'
  | 'unknown'
  | 'suspended'
  | 'no-public-spaces'
  | 'lookup-failed';

export type HubFacilityTenantCheck =
  | { ok: true; tenantId: string; organizationName: string | null }
  | { ok: false; tenantId: string; reason: HubFacilityTenantFailure };

function envAllowlist(): Set<string> | null {
  const raw = process.env.HUB_FACILITY_RENTALS_TENANT_IDS?.trim();
  if (!raw) return null;
  const ids = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return ids.length ? new Set(ids) : null;
}

async function loadTenantSettingsRow(tenantId: string): Promise<TenantSettingsDTO | null> {
  const params = new URLSearchParams({ 'tenantId.equals': tenantId, size: '1' });
  const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/tenant-settings?${params.toString()}`, {
    method: 'GET',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': tenantId },
  });
  if (!res.ok) throw new Error(`tenant settings ${tenantId}: ${res.status}`);
  const data = (await res.json()) as unknown;
  const rows = Array.isArray(data) ? (data as TenantSettingsDTO[]) : [];
  return rows.find((r) => r.tenantId?.trim() === tenantId) ?? null;
}

async function runCheck(rawTenantId: string | null | undefined): Promise<HubFacilityTenantCheck> {
  const tenantId = (rawTenantId ?? '').trim();
  if (!TENANT_ID_PATTERN.test(tenantId)) return { ok: false, tenantId, reason: 'invalid' };

  try {
    const row = await loadTenantSettingsRow(tenantId);
    if (!row) return { ok: false, tenantId, reason: 'unknown' };

    const flags = readSiteFeatureFlags(row, { facilityRentalsEnabled: true, guestCheckoutEnabled: true });
    if (typeof row.facilityRentalsEnabled === 'boolean') {
      if (!flags.facilityRentalsEnabled) return { ok: false, tenantId, reason: 'disabled' };
    } else {
      // Rollout fallback: backend without the column yet.
      const allow = envAllowlist();
      if (allow && !allow.has(tenantId)) return { ok: false, tenantId, reason: 'not-allowlisted' };
    }

    const suspension = await getTenantSuspension(tenantId);
    if (suspension.website) return { ok: false, tenantId, reason: 'suspended' };

    const spaces = publicSpaces(await hubFacilityRentalsBackend.listPublicSpaces(tenantId));
    if (spaces.length === 0) return { ok: false, tenantId, reason: 'no-public-spaces' };

    const organizationName = row.tenantOrganization?.organizationName?.trim() || null;
    return { ok: true, tenantId, organizationName };
  } catch (error) {
    console.error('[hubFacilityRentals] tenant check failed', tenantId, error);
    return { ok: false, tenantId, reason: 'lookup-failed' };
  }
}

/** Validates a tenant for the hub-hosted public booking page (deduped per request). */
export const checkHubFacilityTenant = cache(runCheck);
