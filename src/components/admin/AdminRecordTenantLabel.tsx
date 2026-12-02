'use client';

import { useEffect, useState } from 'react';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import { searchTenantOrganizationsForSelectServer } from '@/app/admin/tenant-management/organizations/organizationSelectServerActions';

/**
 * Small read-only "Tenant: Org name (tenant-id)" line for record pages, placed right above the form.
 * Record pages hide the layout tenant bar, because the record already belongs to one tenant.
 */
export default function AdminRecordTenantLabel({
  tenantId: tenantIdProp,
  className = '',
}: {
  /** The record's tenant. Falls back to the admin context (record tenant, then session tenant). */
  tenantId?: string | null;
  className?: string;
}) {
  const contextTenantId = useAdminTenantId();
  const tenantId = (tenantIdProp?.trim() || contextTenantId || '').trim();
  const [organizationName, setOrganizationName] = useState<string | null>(null);

  useEffect(() => {
    setOrganizationName(null);
    if (!tenantId) return;
    let cancelled = false;
    searchTenantOrganizationsForSelectServer(tenantId)
      .then((orgs) => {
        if (cancelled) return;
        const match = orgs.find(
          (org) => org.tenantId === tenantId || (org.websiteTenantIds || []).includes(tenantId),
        );
        setOrganizationName(match?.organizationName?.trim() || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  if (!tenantId) return null;

  // Bevelled 3D card: light top/left inner edge, dark bottom/right inner edge, thick bottom border and a drop shadow.
  return (
    <div
      className={`mb-6 flex w-full items-center gap-5 rounded-2xl border-2 border-b-[6px] border-amber-500 border-b-orange-600 bg-gradient-to-br from-yellow-200 via-amber-300 to-orange-400 px-6 py-5 text-orange-950 ${className}`.trim()}
      style={{
        boxShadow:
          'inset 3px 3px 0 rgba(255,255,255,0.75), inset -3px -3px 0 rgba(154,52,18,0.35), 0 10px 22px rgba(194,65,12,0.35), 0 3px 6px rgba(0,0,0,0.15)',
      }}
      title="The tenant that owns this record. Change workspace on Admin Home to work on another tenant."
      aria-label={`Tenant ${organizationName ? `${organizationName} ` : ''}${tenantId}`}
    >
      <div
        className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-white to-amber-100 border-2 border-amber-400"
        style={{ boxShadow: 'inset 2px 2px 0 #fff, inset -2px -2px 0 rgba(180,83,9,0.3), 0 4px 8px rgba(0,0,0,0.2)' }}
      >
        <svg className="h-10 w-10 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <span className="block text-sm font-bold uppercase tracking-wider text-orange-800">Tenant</span>
        {organizationName ? (
          <span className="block text-2xl sm:text-3xl font-extrabold leading-tight text-orange-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]">
            {organizationName}
          </span>
        ) : null}
        <code
          className="mt-1 inline-block rounded-lg border-2 border-amber-400 bg-white px-3 py-1 font-mono text-lg sm:text-xl font-bold text-orange-900 break-all"
          style={{ boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.12)' }}
        >
          {tenantId}
        </code>
      </div>
    </div>
  );
}
