/**
 * Client-side admin session tenant updates via App Router API.
 * Prefer this over Server Actions so a stale Amplify deploy (old action hash)
 * does not break "Return to all tenants" until a hard refresh.
 */

import {
  ADMIN_SESSION_ALL_TENANTS,
  isAdminSessionAllTenants,
} from '@/lib/adminSessionTenant';

export type SelectAdminSessionTenantResult =
  | { ok: true; tenantId: string | null; allTenants: boolean; changed?: boolean }
  | { ok: false; error: string };

export async function selectAdminSessionTenantClient(
  tenantId: string,
): Promise<SelectAdminSessionTenantResult> {
  const trimmed = tenantId.trim() || ADMIN_SESSION_ALL_TENANTS;
  try {
    const response = await fetch('/api/admin/session-tenant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify({ tenantId: trimmed }),
    });

    let data: SelectAdminSessionTenantResult & { error?: string } = {
      ok: false,
      error: 'Could not update admin workspace',
    };
    try {
      data = (await response.json()) as SelectAdminSessionTenantResult & { error?: string };
    } catch {
      // keep default error
    }

    if (!response.ok) {
      return {
        ok: false,
        error:
          (typeof data.error === 'string' && data.error) ||
          `Could not update admin workspace (${response.status})`,
      };
    }

    if (data && data.ok === true) {
      return data;
    }

    return {
      ok: false,
      error: (typeof data.error === 'string' && data.error) || 'Could not update admin workspace',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update admin workspace',
    };
  }
}

export type SyncAdminSessionFromUrlOptions = {
  /** Concrete `?tenant=` value (already trimmed). Empty / all-tenants → no-op. */
  urlTenant: string | null | undefined;
  /** Current session cookie tenant id (or null when unset / all-tenants). */
  currentSessionTenantId?: string | null;
  /** True when the session is platform “all tenants”. */
  sessionAllTenants?: boolean;
  /**
   * When non-empty, only sync if `urlTenant` is in this list.
   * Empty array + `canQueryAllTenants` means any concrete id is allowed (API still enforces).
   */
  allowedTenantIds?: string[];
  canQueryAllTenants?: boolean;
};

/**
 * When a concrete allowed `?tenant=` differs from the session cookie, write the cookie
 * so banner, “Working on”, and cookie-fallback API calls stay aligned.
 * Does not sync empty URL → all-tenants (that would wipe a prior workspace).
 */
export async function syncAdminSessionFromUrlTenant(
  options: SyncAdminSessionFromUrlOptions,
): Promise<SelectAdminSessionTenantResult | null> {
  const urlTenant = (options.urlTenant ?? '').trim();
  if (!urlTenant || isAdminSessionAllTenants(urlTenant)) {
    return null;
  }

  const allowed = options.allowedTenantIds ?? [];
  const canAll = !!options.canQueryAllTenants;
  if (!canAll && allowed.length > 0 && !allowed.includes(urlTenant)) {
    return null;
  }

  const current = (options.currentSessionTenantId ?? '').trim();
  const sessionIsAll = !!options.sessionAllTenants || isAdminSessionAllTenants(current);
  if (!sessionIsAll && current === urlTenant) {
    return null;
  }

  return selectAdminSessionTenantClient(urlTenant);
}
