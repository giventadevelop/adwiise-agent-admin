'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import AdminTenantFilterField from './AdminTenantFilterField';
import AdminHelpChat from '@/components/admin/AdminHelpChat';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import { selectAdminSessionTenantClient, syncAdminSessionFromUrlTenant } from '@/lib/adminSessionTenantClient';
import { isAdminSessionAllTenants } from '@/lib/adminSessionTenant';

export type AdminAccessContextValue = {
  tenantId?: string;
  isPlatformSuperAdmin: boolean;
  canQueryAllTenants: boolean;
  allowedTenantIds: string[];
  defaultTenantId?: string;
  limitNavToRetail: boolean;
  /** Set on record pages (see AdminRecordTenantProvider): the tenant that owns the record. */
  recordTenantId?: string;
};

const AdminAccessContext = createContext<AdminAccessContextValue>({
  tenantId: undefined,
  isPlatformSuperAdmin: false,
  canQueryAllTenants: false,
  allowedTenantIds: [],
  limitNavToRetail: false,
});

export function useAdminAccess(): AdminAccessContextValue {
  return useContext(AdminAccessContext);
}

export function useAdminTenantId(): string | undefined {
  return useContext(AdminAccessContext).tenantId;
}

interface AdminTenantLayoutClientProps {
  showTenantSelector: boolean;
  isPlatformSuperAdmin?: boolean;
  canQueryAllTenants?: boolean;
  allowedTenantIds?: string[];
  defaultTenantId?: string;
  limitNavToRetail?: boolean;
  children: React.ReactNode;
}

/**
 * Pages that already render `AdminTenantFilterField` in their search form.
 * Hide the layout top bar there to avoid two identical typeaheads fighting over focus / debounce.
 * (Shared field already searches organizationName + tenantId + domain — see typeahead_search_combobox.mdc.)
 */
function hasInlineTenantFilter(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === '/admin' || pathname === '/admin/') return true;
  return (
    pathname.includes('/manage-usage') ||
    pathname.includes('/gallery/albums') ||
    pathname.includes('/manage-events') ||
    pathname.includes('/executive-committee') ||
    pathname.includes('/team-groups') ||
    pathname.includes('/team-members') ||
    pathname.includes('/roster-catalogs') ||
    pathname.includes('/access-catalogs') ||
    pathname.includes('/homepage-cache') ||
    pathname.includes('/event-sponsors') ||
    pathname.includes('/associate-or-business-partners') ||
    pathname.includes('/client-testimonials') ||
    pathname.includes('/event-contacts') ||
    pathname.includes('/event-featured-performers') ||
    pathname.includes('/event-program-directors') ||
    pathname.includes('/event-emails') ||
    pathname.includes('/newsletter-emails') ||
    pathname.includes('/promotion-emails') ||
    pathname.includes('/tenant-email-addresses') ||
    pathname.includes('/tenant-contacts') ||
    pathname.includes('/tenant-vcards') ||
    pathname.includes('/manual-payments') ||
    pathname.includes('/satellite-domains') ||
    pathname.includes('/tenant-management/settings') ||
    pathname.includes('/membership/plans') ||
    pathname.includes('/membership/subscriptions') ||
    pathname.includes('/polls') ||
    pathname.includes('/focus-groups') ||
    pathname.includes('/tournaments') ||
    pathname.includes('/media/list') ||
    pathname.includes('/official-documents') ||
    pathname.includes('/official-document-categories') ||
    // Own organization combobox — avoid a second typeahead + server-action refresh loop
    pathname.includes('/onboarding-requests') ||
    // Facility rentals: tenant comes from Admin Home workspace — no second typeahead
    pathname.includes('/facilities') ||
    pathname.includes('/facility-manual-payments')
  );
}

function tenantFromSearchParams(
  searchParams: { get: (key: string) => string | null },
  canQueryAllTenants: boolean,
  allowedTenantIds: string[],
  defaultTenantId?: string,
): string | undefined {
  const raw = (searchParams.get('tenant') ?? '').trim();
  if (canQueryAllTenants) {
    return raw || defaultTenantId || undefined;
  }
  if (raw && allowedTenantIds.includes(raw)) {
    return raw;
  }
  return defaultTenantId;
}

/**
 * Organization list, view, edit and move pages. The organization comes from the list or the URL,
 * and one organization can own many tenant IDs, so the workspace tenant bar does not apply there.
 */
function isOrganizationRecordPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === '/admin/tenant-management/organizations' ||
    pathname.startsWith('/admin/tenant-management/organizations/')
  );
}

/**
 * Pages about one record (an event and its sub-pages, one media file, one tenant's billing, one ticket
 * transaction). The record already belongs to one tenant, so a tenant picker there is misleading:
 * the page shows a read-only tenant label above its form instead (see AdminRecordTenantLabel).
 */
export function isRecordScopedPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    /^\/admin\/events\/\d+(\/|$)/.test(pathname) ||
    /^\/admin\/events-analytics\/\d+(\/|$)/.test(pathname) ||
    /^\/admin\/media\/[^/]+\/edit\/?$/.test(pathname) ||
    /^\/admin\/billing\/[^/]+\/?$/.test(pathname) ||
    /^\/admin\/platform-billing\/organization\/[^/]+\/?$/.test(pathname) ||
    (/^\/admin\/platform-billing\/[^/]+\/?$/.test(pathname) &&
      !/^\/admin\/platform-billing\/(charges|plans|organization)\/?$/.test(pathname)) ||
    pathname.startsWith('/admin/qrcode-scan/tickets/events/')
  );
}

/**
 * Re-provides the admin context with the tenant that owns the current record (for example the event),
 * so tenant banners, labels and tenant-scoped saves on record pages use the record's tenant even when
 * the session is on "all tenants". A tenant ADMIN only gets the override for a tenant they may access.
 */
export function AdminRecordTenantProvider({
  tenantId,
  children,
}: {
  tenantId?: string | null;
  children: React.ReactNode;
}) {
  const parent = useContext(AdminAccessContext);
  const recordTenantId = tenantId?.trim() || undefined;
  const allowed =
    !!recordTenantId && (parent.canQueryAllTenants || parent.allowedTenantIds.includes(recordTenantId));
  const value = useMemo<AdminAccessContextValue>(
    () => (allowed ? { ...parent, tenantId: recordTenantId, recordTenantId } : parent),
    [allowed, parent, recordTenantId],
  );
  return <AdminAccessContext.Provider value={value}>{children}</AdminAccessContext.Provider>;
}

/**
 * Provides selected tenant from URL (?tenant=), falling back to the session workspace
 * (`defaultTenantId` = admin_session_tenant cookie), plus an optional tenant selector bar.
 * Tenant ADMIN cannot clear to "all tenants"; spoofed ?tenant= values are clamped client-side
 * (server actions also enforce the allowlist).
 */
export function AdminTenantLayoutClient({
  showTenantSelector,
  isPlatformSuperAdmin = false,
  canQueryAllTenants = false,
  allowedTenantIds = [],
  defaultTenantId,
  limitNavToRetail = false,
  children,
}: AdminTenantLayoutClientProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isLoaded, userId } = useAuth();
  // SUPER_ADMIN organization pages show the organization from the URL, not the Admin Home workspace.
  const showTopTenantBar =
    showTenantSelector &&
    !hasInlineTenantFilter(pathname) &&
    !isRecordScopedPath(pathname) &&
    !(isPlatformSuperAdmin && isOrganizationRecordPath(pathname));

  // Layout server component rebuilds a new array every RSC refresh; stabilize by value.
  const allowedTenantIdsKey = [...allowedTenantIds].sort().join('\0');
  const stableAllowedTenantIds = useMemo(
    () => [...allowedTenantIds],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by sorted join
    [allowedTenantIdsKey],
  );

  useEffect(() => {
    if (isLoaded && !userId) {
      window.location.replace('/');
    }
  }, [isLoaded, userId]);

  const tenantId = tenantFromSearchParams(
    searchParams ?? new URLSearchParams(),
    canQueryAllTenants,
    stableAllowedTenantIds,
    defaultTenantId,
  );

  const urlTenant = (searchParams?.get('tenant') ?? '').trim();
  useEffect(() => {
    if (canQueryAllTenants) return;
    if (pathname === '/admin' || pathname === '/admin/') return;
    const allowed = tenantId ?? defaultTenantId;
    if (!allowed) return;
    if (urlTenant === allowed) return;
    const next = new URLSearchParams(searchParams?.toString() ?? '');
    next.set('tenant', allowed);
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
  }, [canQueryAllTenants, tenantId, defaultTenantId, urlTenant, pathname, router, searchParams]);

  // Concrete ?tenant= wins: sync into admin_session_tenant so banner / Working on / cookie fallback match.
  const syncedUrlTenantRef = useRef<string | null>(null);
  useEffect(() => {
    if (!urlTenant || isAdminSessionAllTenants(urlTenant)) {
      syncedUrlTenantRef.current = null;
      return;
    }
    if (syncedUrlTenantRef.current === urlTenant) return;
    if (!canQueryAllTenants && stableAllowedTenantIds.length > 0 && !stableAllowedTenantIds.includes(urlTenant)) {
      return;
    }
    const sessionId = (defaultTenantId ?? '').trim();
    const sessionIsAll = !sessionId || isAdminSessionAllTenants(sessionId);
    if (!sessionIsAll && sessionId === urlTenant) {
      syncedUrlTenantRef.current = urlTenant;
      return;
    }

    let cancelled = false;
    syncedUrlTenantRef.current = urlTenant;
    void (async () => {
      const result = await syncAdminSessionFromUrlTenant({
        urlTenant,
        currentSessionTenantId: sessionIsAll ? null : sessionId,
        sessionAllTenants: sessionIsAll,
        allowedTenantIds: stableAllowedTenantIds,
        canQueryAllTenants,
      });
      if (cancelled) return;
      if (result?.ok) {
        router.refresh();
      } else if (result && !result.ok) {
        // Allow a retry if the API rejected (e.g. allowlist race).
        syncedUrlTenantRef.current = null;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [urlTenant, defaultTenantId, canQueryAllTenants, stableAllowedTenantIds, router]);

  // The workspace cookie is shared by every admin tab. When this tab (with a concrete ?tenant=)
  // comes back into view, re-assert its tenant so a tenant picked in another tab does not leak
  // into pages without ?tenant= (e.g. Manage Events) opened from here.
  useEffect(() => {
    if (!urlTenant || isAdminSessionAllTenants(urlTenant)) return;
    if (!canQueryAllTenants && stableAllowedTenantIds.length > 0 && !stableAllowedTenantIds.includes(urlTenant)) {
      return;
    }
    let busy = false;
    const reassert = () => {
      if (document.visibilityState !== 'visible' || busy) return;
      busy = true;
      void selectAdminSessionTenantClient(urlTenant)
        .then((result) => {
          if (result.ok && result.changed) router.refresh();
        })
        .finally(() => {
          busy = false;
        });
    };
    window.addEventListener('focus', reassert);
    document.addEventListener('visibilitychange', reassert);
    return () => {
      window.removeEventListener('focus', reassert);
      document.removeEventListener('visibilitychange', reassert);
    };
  }, [urlTenant, canQueryAllTenants, stableAllowedTenantIds, router]);

  const value = useMemo<AdminAccessContextValue>(
    () => ({
      tenantId,
      isPlatformSuperAdmin,
      canQueryAllTenants,
      allowedTenantIds: stableAllowedTenantIds,
      defaultTenantId,
      limitNavToRetail,
    }),
    [tenantId, isPlatformSuperAdmin, canQueryAllTenants, stableAllowedTenantIds, defaultTenantId, limitNavToRetail],
  );

  return (
    <AdminAccessContext.Provider value={value}>
      {/* Clears sticky site header so filter + tenant banner are never cut off */}
      <div style={{ paddingTop: '110px' }}>
        {showTopTenantBar && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 px-4 py-2 bg-blue-50 border-b border-blue-200 text-sm">
            {isPlatformSuperAdmin ? (
              <>
                <span className="font-medium text-blue-800 sm:whitespace-nowrap">
                  {canQueryAllTenants
                    ? 'Tenant ID (optional – leave empty for all):'
                    : 'Tenant ID (your organizations only):'}
                </span>
                <AdminTenantFilterField
                  variant="compact"
                  inputId="admin-tenant-id"
                  className="flex-1 min-w-0 w-full sm:max-w-md"
                />
                <a
                  href="/admin"
                  className="font-semibold text-indigo-700 hover:text-indigo-900 underline sm:whitespace-nowrap"
                >
                  Change workspace
                </a>
              </>
            ) : (
              <span className="font-medium text-blue-800 break-all">
                Tenant ID:{' '}
                <span className="font-mono font-semibold">{tenantId || defaultTenantId || '—'}</span>
              </span>
            )}
          </div>
        )}
        {/* Global full-width tenant / organization banner (every /admin page) */}
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
          <AdminTenantIdBanner alwaysShow />
        </div>
      </div>
      <div className="admin-page-shell w-full">{children}</div>
      <AdminHelpChat />
    </AdminAccessContext.Provider>
  );
}
