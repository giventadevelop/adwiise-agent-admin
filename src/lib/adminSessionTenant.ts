/** Tenant card shown on the /admin workspace picker. Keep this out of `'use server'` files. */
export type AdminWorkspaceTenant = {
  tenantId: string;
  organizationId?: number;
  organizationName: string;
  /** Primary domain for this organization (used for grouping when organizationId is absent). */
  organizationDomain?: string;
  /** Primary hostname/domain for this tenant ID (from satellite_domain, falling back to org domain). */
  domain?: string;
  /** All known hostnames/domains for this tenant ID (from satellite_domain + org fallback). */
  domains?: string[];
  websiteDisplayName?: string;
  enabled?: boolean;
  isActive?: boolean;
  role: string;
  mappedToUser: boolean;
};

/** HttpOnly cookie: tenant this admin is working on for the current browser session. */
export const ADMIN_SESSION_TENANT_COOKIE = 'admin_session_tenant';

/** SUPER_ADMIN chose to query every tenant (empty ?tenant= / all-tenants filter). */
export const ADMIN_SESSION_ALL_TENANTS = '__all__';

export function isAdminSessionAllTenants(value: string | null | undefined): boolean {
  return (value ?? '').trim() === ADMIN_SESSION_ALL_TENANTS;
}
