/**
 * Per-tenant feature switches on tenant_settings. Only platform super admins may change them
 * (Tenant Settings > General > Site feature switches). They replace these env vars:
 *
 *   facilityRentalsEnabled  NEXT_PUBLIC_FACILITY_RENTALS_ENABLED (satellite /facilities link and page)
 *                           and HUB_FACILITY_RENTALS_TENANT_IDS (hub /t/<tenantId>/facilities). Off by default.
 *   guestCheckoutEnabled    GUEST_CHECKOUT_ENABLED (event ticket card checkout without sign-in). On by default.
 *
 * Sites read them with @adwiise/site-features/site-flags. The env vars are only a fallback while a
 * backend without the columns is still deployed.
 */
export const SITE_FEATURE_SWITCH_FIELDS = ['facilityRentalsEnabled', 'guestCheckoutEnabled'] as const;

export type SiteFeatureSwitchField = (typeof SITE_FEATURE_SWITCH_FIELDS)[number];

export const SITE_FEATURE_SWITCH_DEFAULTS: Record<SiteFeatureSwitchField, boolean> = {
  facilityRentalsEnabled: false,
  guestCheckoutEnabled: true,
};

/** True when the backend returned the switches for this row (it has the columns). */
export function backendHasSiteFeatureSwitches(row: Record<string, unknown> | null | undefined): boolean {
  return Boolean(row) && SITE_FEATURE_SWITCH_FIELDS.every((f) => typeof row?.[f] === 'boolean');
}

/**
 * Keeps the switches in a save payload only for a platform super admin; anyone else's save leaves the
 * stored values alone (the backend ignores fields that are not sent). When `existing` is given (an update)
 * and the backend does not return the switches yet, they are not sent either.
 */
export function siteFeatureSwitchesForSave<T extends Record<string, unknown>>(
  payload: T,
  options: { isPlatformSuperAdmin: boolean; existing?: Record<string, unknown> | null },
): T {
  const next = { ...payload } as Record<string, unknown>;
  const supported = options.existing === undefined || backendHasSiteFeatureSwitches(options.existing);
  for (const field of SITE_FEATURE_SWITCH_FIELDS) {
    if (!options.isPlatformSuperAdmin || !supported || typeof next[field] !== 'boolean') {
      delete next[field];
    }
  }
  return next as T;
}
