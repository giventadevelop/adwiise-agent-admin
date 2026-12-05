/**
 * Client-side admin session tenant updates via App Router API.
 * Prefer this over Server Actions so a stale Amplify deploy (old action hash)
 * does not break "Return to all tenants" until a hard refresh.
 */

import { ADMIN_SESSION_ALL_TENANTS } from '@/lib/adminSessionTenant';

export type SelectAdminSessionTenantResult =
  | { ok: true; tenantId: string | null; allTenants: boolean }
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
