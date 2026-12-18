'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import TenantOrganizationSearchSelect from '@/app/admin/tenant-management/components/TenantOrganizationSearchSelect';
import {
  AdminViewSectionCard,
  AdminViewSubsection,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

export default function MoveTenantOrganizationPicker() {
  const router = useRouter();
  const [organizationId, setOrganizationId] = useState('');
  const numericId = Number.parseInt(organizationId, 10);
  const canContinue = Number.isFinite(numericId) && numericId > 0;

  return (
    <AdminViewSectionCard
      title="Select receiving organization"
      subtitle="Search and pick the organization that will own the moved tenant ID"
      tone={ADMIN_VIEW_TONES.indigo}
      icon={
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      }
    >
      <AdminViewSubsection title="Destination organization" tone={ADMIN_VIEW_TONES.sky}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">
              Organization that receives the tenant ID
            </p>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                canContinue
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-800 border-amber-300'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${canContinue ? 'bg-emerald-500' : 'bg-amber-500'}`}
                aria-hidden="true"
              />
              {canContinue ? `Selected · Org #${numericId}` : 'Required'}
            </span>
          </div>

          <TenantOrganizationSearchSelect
            value={organizationId}
            onChange={setOrganizationId}
            required={false}
          />

          <p className="text-xs text-slate-600">
            Start typing an organization name or domain to filter, then pick it from the list.
          </p>
        </div>
      </AdminViewSubsection>

      <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs sm:text-sm text-slate-600">
          {canContinue ? (
            <>
              Ready to look up a tenant ID and move it into{' '}
              <span className="font-semibold text-slate-900">Organization #{numericId}</span>.
            </>
          ) : (
            'Select an organization above to continue to the tenant ID lookup step.'
          )}
        </p>
        <button
          type="button"
          disabled={!canContinue}
          onClick={() => router.push(`/admin/tenant-management/organizations/${numericId}/move-tenant`)}
          className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 px-6 transition-all duration-200 motion-safe:hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          title="Continue to move a tenant ID to this organization"
          aria-label="Continue to move a tenant ID to this organization"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
          </div>
          <span className="font-semibold text-indigo-700 whitespace-nowrap">
            Continue to tenant lookup
          </span>
        </button>
      </div>
    </AdminViewSectionCard>
  );
}
