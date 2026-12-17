'use client';

import { useEffect, useState } from 'react';
import { useAdminAccess, useAdminTenantId } from '@/app/admin/AdminTenantContext';
import { searchWorkspaceOrganizationsServer } from '@/app/admin/tenant-management/organizations/organizationSelectServerActions';

type AdminTenantIdBannerProps = {
  /**
   * Explicit tenant (record or page override). In workspace mode (no entityLabel),
   * falls back to AdminTenantContext when omitted.
   */
  tenantId?: string | null;
  /** Used in the empty-state message, e.g. "album", "sponsor". Presence selects entity (sky) mode. */
  entityLabel?: string;
  /** One-line description of the table/form below this card. */
  contextLine?: string;
  className?: string;
  /**
   * When true (default for workspace mode), always render the banner —
   * including an "all tenants / none selected" state. Set false to hide when empty.
   */
  alwaysShow?: boolean;
};

/**
 * Tenant banner.
 * - Workspace mode: full-width bevelled card (same look as the former facilities / AdminRecordTenantLabel).
 * - Entity mode (edit forms): sky card for the record’s tenantId.
 */
export default function AdminTenantIdBanner({
  tenantId: tenantIdProp,
  entityLabel,
  contextLine,
  className = '',
  alwaysShow = true,
}: AdminTenantIdBannerProps) {
  const workspaceTenantId = useAdminTenantId();
  const isEntityMode = entityLabel !== undefined;

  if (isEntityMode) {
    return (
      <EntityTenantIdBanner
        tenantId={tenantIdProp}
        entityLabel={entityLabel}
        contextLine={contextLine}
        className={className}
      />
    );
  }

  const tid = (tenantIdProp?.trim() || workspaceTenantId || '').trim() || undefined;
  return (
    <WorkspaceTenantIdBanner
      tenantId={tid}
      contextLine={contextLine}
      className={className}
      alwaysShow={alwaysShow}
    />
  );
}

function EntityTenantIdBanner({
  tenantId,
  entityLabel = 'record',
  contextLine,
  className = '',
}: {
  tenantId?: string | null;
  entityLabel?: string;
  contextLine?: string;
  className?: string;
}) {
  const tid = tenantId?.trim() || '';

  if (tid) {
    return (
      <div
        className={`mt-4 inline-flex flex-col gap-2 rounded-xl border-2 border-sky-300 bg-sky-50 px-4 py-3 shadow-sm ${className}`}
        title={`Tenant that owns this ${entityLabel}`}
        aria-label={`Tenant ID ${tid}`}
      >
        <div className="inline-flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-sky-700">Tenant ID</span>
          <code className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-sky-900 border border-sky-200 break-all">
            {tid}
          </code>
        </div>
        {contextLine ? <p className="text-sm font-medium text-sky-800 leading-snug">{contextLine}</p> : null}
      </div>
    );
  }

  return (
    <div
      className={`mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 shadow-sm ${className}`}
    >
      <span className="text-sm font-medium text-amber-800">Tenant ID is not set on this {entityLabel}.</span>
    </div>
  );
}

/** Full-width bevelled banner — amber / golden (same as facilities AdminRecordTenantLabel). */
const BANNER_SHELL =
  'mb-2 flex w-full items-center gap-5 rounded-2xl border-2 border-b-[6px] border-amber-500 border-b-orange-600 bg-gradient-to-br from-yellow-200 via-amber-300 to-orange-400 px-6 py-5 text-orange-950';
const BANNER_SHADOW =
  'inset 3px 3px 0 rgba(255,255,255,0.75), inset -3px -3px 0 rgba(154,52,18,0.35), 0 10px 22px rgba(194,65,12,0.35), 0 3px 6px rgba(0,0,0,0.15)';
const ICON_SHELL =
  'flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-white to-amber-100 border-2 border-amber-400';
const ICON_SHADOW = 'inset 2px 2px 0 #fff, inset -2px -2px 0 rgba(180,83,9,0.3), 0 4px 8px rgba(0,0,0,0.2)';

function BuildingIcon() {
  return (
    <svg className="h-10 w-10 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
      />
    </svg>
  );
}

function WorkspaceTenantIdBanner({
  tenantId,
  contextLine,
  className = '',
  alwaysShow = true,
}: {
  tenantId?: string;
  contextLine?: string;
  className?: string;
  alwaysShow?: boolean;
}) {
  const { canQueryAllTenants } = useAdminAccess();
  const [organizationName, setOrganizationName] = useState<string | null>(null);
  const [organizationId, setOrganizationId] = useState<number | null>(null);
  const [siteHostname, setSiteHostname] = useState<string | null>(null);

  useEffect(() => {
    setOrganizationName(null);
    setOrganizationId(null);
    setSiteHostname(null);
    if (!tenantId) return;
    let cancelled = false;
    searchWorkspaceOrganizationsServer({ query: tenantId, page: 0, pageSize: 5 })
      .then(({ organizations: orgs }) => {
        if (cancelled) return;
        const match = orgs.find(
          (org) =>
            org.tenantId === tenantId || (org.websiteTenantIds || []).includes(tenantId),
        );
        setOrganizationName(match?.organizationName?.trim() || null);
        setOrganizationId(typeof match?.id === 'number' ? match.id : null);
        const matchingSites = (match?.websiteSites ?? []).filter(
          (s) => s.tenantId?.trim() === tenantId,
        );
        const primarySite = matchingSites.find((s) => s.enabled !== false) ?? matchingSites[0];
        const resolvedHost =
          primarySite?.hostname?.trim() ||
          primarySite?.domain?.trim() ||
          match?.domain?.trim() ||
          null;
        setSiteHostname(resolvedHost);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  if (!tenantId && !alwaysShow) return null;

  if (!tenantId) {
    return (
      <div
        className={`${BANNER_SHELL} ${className}`.trim()}
        style={{ boxShadow: BANNER_SHADOW }}
        role="status"
        aria-label="No tenant selected"
        title="Select a workspace tenant on Admin Home or in the tenant bar."
      >
        <div className={ICON_SHELL} style={{ boxShadow: ICON_SHADOW }}>
          <BuildingIcon />
        </div>
        <div className="min-w-0">
          <span className="block text-sm font-bold uppercase tracking-wider text-orange-800">Tenant</span>
          <span className="block text-2xl sm:text-3xl font-extrabold leading-tight text-orange-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]">
            {canQueryAllTenants ? 'All tenants (none selected)' : 'No tenant in workspace'}
          </span>
          <p className="mt-2 text-sm font-medium text-orange-900 leading-snug">
            {canQueryAllTenants
              ? 'Select a tenant in the bar above or on Admin Home so this page is scoped to one organization.'
              : 'Open Admin Home and choose a workspace organization.'}
          </p>
          {contextLine ? (
            <p className="mt-2 text-sm font-semibold text-orange-900 leading-snug">{contextLine}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${BANNER_SHELL} ${className}`.trim()}
      style={{ boxShadow: BANNER_SHADOW }}
      title="The tenant that owns this workspace. Change workspace on Admin Home to work on another tenant."
      aria-label={`Tenant ${organizationName ? `${organizationName} ` : ''}${tenantId}`}
    >
      <div className={ICON_SHELL} style={{ boxShadow: ICON_SHADOW }}>
        <BuildingIcon />
      </div>
      <div className="min-w-0">
        <span className="block text-sm font-bold uppercase tracking-wider text-orange-800">Tenant</span>
        {organizationName ? (
          <span className="block text-2xl sm:text-3xl font-extrabold leading-tight text-orange-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]">
            {organizationName}
            {organizationId != null ? (
              <span className="ml-2 text-lg sm:text-xl font-bold text-orange-800">(Org ID: {organizationId})</span>
            ) : null}
          </span>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <code
            className="inline-block rounded-lg border-2 border-amber-400 bg-white px-3 py-1 font-mono text-lg sm:text-xl font-bold text-orange-900 break-all"
            style={{ boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.12)' }}
          >
            {tenantId}
          </code>
          {siteHostname ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-amber-500/80 bg-amber-50/95 px-3 py-1 text-sm sm:text-base font-semibold text-orange-900 break-all"
              title={`Domain for ${tenantId}`}
            >
              <svg className="h-4 w-4 flex-shrink-0 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
              {siteHostname}
            </span>
          ) : null}
        </div>
        {contextLine ? (
          <p className="mt-2 text-sm font-semibold text-orange-900 leading-snug">{contextLine}</p>
        ) : null}
      </div>
    </div>
  );
}
