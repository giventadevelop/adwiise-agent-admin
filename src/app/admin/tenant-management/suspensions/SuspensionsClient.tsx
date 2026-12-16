'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import SuspensionDialogButton, { SuspensionBadges } from './SuspensionDialogButton';
import { listTenantSuspensionPage } from './ApiServerActions';
import type {
  SuspendedOrganizationRow,
  SuspendedTenantRow,
  SuspensionOrganizationOption,
  TenantSuspensionListPage,
} from '@/types/tenantSuspension';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

const PAGE_SIZE = 20;

interface SuspensionsClientProps {
  initialTenantSearch: string;
  initialOrganizationId: number | null;
  organizations: SuspensionOrganizationOption[];
  suspendedTenants: SuspendedTenantRow[];
  suspendedOrganizations: SuspendedOrganizationRow[];
  listError: string | null;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

export default function SuspensionsClient({
  initialTenantSearch,
  initialOrganizationId,
  organizations,
  suspendedTenants,
  suspendedOrganizations,
  listError,
}: SuspensionsClientProps) {
  const [organizationId, setOrganizationId] = useState<number | null>(initialOrganizationId);
  const [searchInput, setSearchInput] = useState(initialTenantSearch);
  const [search, setSearch] = useState(initialTenantSearch);
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<TenantSuspensionListPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setResult(await listTenantSuspensionPage({ organizationId, search, page, pageSize: PAGE_SIZE }));
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'The tenant IDs could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [organizationId, search, page]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const selectedOrganization = useMemo(
    () => organizations.find((org) => org.organizationId === organizationId) ?? null,
    [organizations, organizationId],
  );
  const totalCount = result?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const nothingSuspended = suspendedTenants.length === 0 && suspendedOrganizations.length === 0;

  return (
    <div className="space-y-6">
      <AdminViewSectionCard
        title="Tenant IDs"
        subtitle="Every tenant ID until you pick an organization. Use Suspend on a row to turn off just that tenant ID."
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"
            />
          </svg>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <select
              value={organizationId ?? ''}
              onChange={(event) => {
                const next = Number.parseInt(event.target.value, 10);
                setOrganizationId(Number.isFinite(next) ? next : null);
                setPage(0);
              }}
              aria-label="Organization"
              className="h-14 rounded-xl border-2 border-indigo-200 bg-indigo-50/40 px-4 text-sm lg:w-80 cursor-pointer focus:border-indigo-400 focus:ring-indigo-400"
            >
              <option value="">All organizations</option>
              {organizations.map((org) => (
                <option key={org.organizationId} value={org.organizationId}>
                  {org.organizationName}
                  {org.flags.websiteSuspended || org.flags.dashboardSuspended ? ' (suspended)' : ''}
                </option>
              ))}
            </select>
            <form
              className="flex flex-1 flex-wrap gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                setSearch(searchInput.trim());
                setPage(0);
              }}
            >
              <input
                type="text"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by tenant ID"
                aria-label="Search by tenant ID"
                className="flex-1 min-w-[12rem] h-14 rounded-xl border-2 border-indigo-200 px-4 font-mono text-sm focus:border-indigo-400 focus:ring-indigo-400"
              />
              <AdminLabeledIconButton label="Search" intent="search" type="submit" />
              {search ? (
                <AdminLabeledIconButton
                  label="Clear"
                  intent="clear"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                    setPage(0);
                  }}
                />
              ) : null}
            </form>
          </div>

          {selectedOrganization ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
              <div className="flex-1 text-sm text-slate-700">
                <Link
                  href={`/admin/tenant-management/organizations/${selectedOrganization.organizationId}`}
                  className="font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  {selectedOrganization.organizationName}
                </Link>{' '}
                <SuspensionBadges
                  website={selectedOrganization.flags.websiteSuspended === true}
                  dashboard={selectedOrganization.flags.dashboardSuspended === true}
                />
                <p className="mt-1">To turn off every tenant ID in this organization at once, use Suspend all.</p>
              </div>
              <SuspensionDialogButton
                compact
                key={`org-${selectedOrganization.organizationId}-${String(selectedOrganization.flags.websiteSuspended)}-${String(selectedOrganization.flags.dashboardSuspended)}`}
                target={{
                  kind: 'organization',
                  organizationId: selectedOrganization.organizationId,
                  organizationName: selectedOrganization.organizationName,
                }}
                current={selectedOrganization.flags}
                onSaved={() => setReloadKey((value) => value + 1)}
              />
            </div>
          ) : null}

          {error ? (
            <p className="text-sm font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          ) : null}
          {loading ? <p className="text-sm text-slate-600">Loading tenant IDs...</p> : null}
          {!loading && !error && result && result.rows.length === 0 ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <span className="text-sm font-medium text-orange-700">No tenant IDs match.</span>
            </div>
          ) : null}
          {!loading && result && result.rows.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border-2 border-indigo-200 shadow-sm">
              <table className="min-w-full divide-y divide-indigo-100">
                <thead className="bg-indigo-50/90">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-indigo-900">
                      Tenant ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-indigo-900">
                      Organization
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-indigo-900">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-indigo-900">
                      Change
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-indigo-100">
                  {result.rows.map((row) => (
                    <tr key={row.settingsId} className="transition-colors duration-150 hover:bg-indigo-50/50">
                      <td className="px-4 py-3 font-mono text-sm font-semibold text-slate-900 break-all">
                        {row.tenantId}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {row.organizationId ? (
                          <button
                            type="button"
                            onClick={() => {
                              setOrganizationId(row.organizationId);
                              setPage(0);
                            }}
                            className="text-blue-600 hover:underline text-left font-medium cursor-pointer"
                            title="Show only this organization"
                          >
                            {row.organizationName || `#${row.organizationId}`}
                          </button>
                        ) : (
                          ''
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <SuspensionBadges
                          website={row.effective.website}
                          dashboard={row.effective.dashboard}
                          source={
                            row.effective.websiteSource === 'tenant' || row.effective.dashboardSource === 'tenant'
                              ? 'tenant'
                              : row.effective.websiteSource ?? row.effective.dashboardSource
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <SuspensionDialogButton
                          compact
                          key={`${row.settingsId}-${String(row.tenant.websiteSuspended)}-${String(row.tenant.dashboardSuspended)}`}
                          target={{ kind: 'tenant', settingsId: row.settingsId, tenantId: row.tenantId }}
                          current={row.tenant}
                          onSaved={() => setReloadKey((value) => value + 1)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="mt-4">
            <div className="flex justify-between items-center">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page === 0 || loading}
                className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer"
                title="Previous Page"
                aria-label="Previous Page"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Previous</span>
              </button>
              <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                <span className="text-sm font-bold text-blue-700">
                  Page <span className="text-blue-600">{page + 1}</span> of{' '}
                  <span className="text-blue-600">{totalPages}</span>
                  <span className="text-blue-600/80 font-medium"> ({totalCount} tenant IDs)</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={page >= totalPages - 1 || loading}
                className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer"
                title="Next Page"
                aria-label="Next Page"
              >
                <span>Next</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Currently suspended"
        subtitle="Organizations with org-wide flags and tenant IDs with direct suspension flags"
        tone={ADMIN_VIEW_TONES.rose}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
            />
          </svg>
        }
      >
        <div className="space-y-6">
          {listError ? (
            <p className="text-sm font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {listError}
            </p>
          ) : null}
          {!listError && nothingSuspended ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 border-2 border-emerald-300 rounded-lg shadow-sm">
              <span className="text-sm font-medium text-emerald-800">Nothing is suspended right now.</span>
            </div>
          ) : null}

          {suspendedOrganizations.length > 0 ? (
            <div>
              <h3 className="text-sm font-bold text-rose-900 mb-2">
                Organizations (every tenant ID they own)
              </h3>
              <div className="overflow-x-auto rounded-xl border-2 border-rose-200 shadow-sm">
                <table className="min-w-full divide-y divide-rose-100">
                  <thead className="bg-rose-50/90">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Organization
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Status
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Note
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Change
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-rose-100">
                    {suspendedOrganizations.map((row) => (
                      <tr key={row.organizationId} className="transition-colors duration-150 hover:bg-rose-50/50">
                        <td className="px-4 py-3 text-sm">
                          <Link
                            href={`/admin/tenant-management/organizations/${row.organizationId}`}
                            className="font-semibold text-blue-600 hover:underline cursor-pointer"
                          >
                            {row.organizationName}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <SuspensionBadges
                            website={row.flags.websiteSuspended === true}
                            dashboard={row.flags.dashboardSuspended === true}
                          />
                          <div className="text-xs text-slate-500 mt-1">{formatDate(row.flags.suspendedAt)}</div>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">{row.flags.suspensionReason || ''}</td>
                        <td className="px-4 py-3">
                          <SuspensionDialogButton
                            compact
                            target={{
                              kind: 'organization',
                              organizationId: row.organizationId,
                              organizationName: row.organizationName,
                            }}
                            current={row.flags}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {suspendedTenants.length > 0 ? (
            <div>
              <h3 className="text-sm font-bold text-rose-900 mb-2">Tenant IDs</h3>
              <div className="overflow-x-auto rounded-xl border-2 border-rose-200 shadow-sm">
                <table className="min-w-full divide-y divide-rose-100">
                  <thead className="bg-rose-50/90">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Tenant ID
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Organization
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Status
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Note
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-rose-900">
                        Change
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-rose-100">
                    {suspendedTenants.map((row) => (
                      <tr key={row.settingsId} className="transition-colors duration-150 hover:bg-rose-50/50">
                        <td className="px-4 py-3 font-mono text-sm font-semibold text-slate-900 break-all">
                          {row.tenantId}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {row.organizationId ? (
                            <Link
                              href={`/admin/tenant-management/organizations/${row.organizationId}`}
                              className="font-semibold text-blue-600 hover:underline cursor-pointer"
                            >
                              {row.organizationName || `#${row.organizationId}`}
                            </Link>
                          ) : (
                            ''
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <SuspensionBadges
                            website={row.flags.websiteSuspended === true}
                            dashboard={row.flags.dashboardSuspended === true}
                          />
                          <div className="text-xs text-slate-500 mt-1">{formatDate(row.flags.suspendedAt)}</div>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-700">{row.flags.suspensionReason || ''}</td>
                        <td className="px-4 py-3">
                          <SuspensionDialogButton
                            compact
                            target={{ kind: 'tenant', settingsId: row.settingsId, tenantId: row.tenantId }}
                            current={row.flags}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      </AdminViewSectionCard>
    </div>
  );
}
