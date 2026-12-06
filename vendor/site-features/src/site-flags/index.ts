/**
 * Per-tenant feature switches stored on tenant_settings and set only by platform super admins
 * in the hub admin (Tenant Settings > General > Site feature switches).
 *
 *   facilityRentalsEnabled  public Facility Rentals booking (/facilities and its menu link on a
 *                           satellite, /t/<tenantId>/facilities on the hub). Off by default.
 *   guestCheckoutEnabled    visitors can buy event tickets by card without signing in. On by default.
 *
 * They replace the env vars NEXT_PUBLIC_FACILITY_RENTALS_ENABLED, HUB_FACILITY_RENTALS_TENANT_IDS
 * and GUEST_CHECKOUT_ENABLED. The env value is only a fallback, used while a backend or database
 * without these columns is still deployed (the field is then missing from the response) or when
 * the settings cannot be read. Results are never cached (tenant identity data policy).
 */
import { buildQuery, asList, type SfBackend } from '../core/backend';

export interface SiteFeatureFlags {
  facilityRentalsEnabled: boolean;
  guestCheckoutEnabled: boolean;
  /** 'tenant-settings' when every value came from the row; 'fallback' when any env fallback was used. */
  source: 'tenant-settings' | 'fallback';
}

export type SiteFeatureFlagFallback = Pick<SiteFeatureFlags, 'facilityRentalsEnabled' | 'guestCheckoutEnabled'>;

/** Fallbacks from the old env vars. Pass process.env values from the site (the package never reads env itself). */
export function siteFeatureFlagFallback(env: {
  facilityRentals?: string | undefined;
  guestCheckout?: string | undefined;
}): SiteFeatureFlagFallback {
  return {
    facilityRentalsEnabled: env.facilityRentals === 'true',
    guestCheckoutEnabled: env.guestCheckout !== 'false',
  };
}

/** Reads the switches from a tenant_settings row (or any object with the same fields). */
export function readSiteFeatureFlags(
  row: { facilityRentalsEnabled?: boolean | null; guestCheckoutEnabled?: boolean | null } | null | undefined,
  fallback: SiteFeatureFlagFallback,
): SiteFeatureFlags {
  const facility = row?.facilityRentalsEnabled;
  const guest = row?.guestCheckoutEnabled;
  const fromRow = typeof facility === 'boolean' && typeof guest === 'boolean';
  return {
    facilityRentalsEnabled: typeof facility === 'boolean' ? facility : fallback.facilityRentalsEnabled,
    guestCheckoutEnabled: typeof guest === 'boolean' ? guest : fallback.guestCheckoutEnabled,
    source: fromRow ? 'tenant-settings' : 'fallback',
  };
}

/** Loads this site's switches from the backend (fresh every call). Never throws. */
export async function loadSiteFeatureFlags(
  backend: SfBackend,
  fallback: SiteFeatureFlagFallback,
): Promise<SiteFeatureFlags> {
  const tenantId = backend.tenantId();
  try {
    const res = await backend.request(`/api/tenant-settings${buildQuery({ 'tenantId.equals': tenantId, size: 1 })}`);
    if (!res.ok) return readSiteFeatureFlags(null, fallback);
    const rows = asList<{ tenantId?: string; facilityRentalsEnabled?: boolean | null; guestCheckoutEnabled?: boolean | null }>(res.data);
    const row = rows.find((r) => (r.tenantId ?? '').trim() === tenantId) ?? null;
    return readSiteFeatureFlags(row, fallback);
  } catch (error) {
    console.error('[site-features] site feature flags lookup failed', error);
    return readSiteFeatureFlags(null, fallback);
  }
}
