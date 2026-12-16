'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  fetchOrganizationTenantIdsPage,
  type OrganizationTenantIdRow,
} from './tenantIdListActions';
import { fetchOrganizationTenantSuspensions } from '@/app/admin/tenant-management/suspensions/ApiServerActions';
import SuspensionDialogButton, { SuspensionBadges } from '@/app/admin/tenant-management/suspensions/SuspensionDialogButton';
import type { OrganizationTenantSuspensionRow } from '@/types/tenantSuspension';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

const PAGE_SIZE = 10;

export default function OrganizationTenantIdList({
  organizationId,
  canManageSuspensions = true,
}: {
  organizationId: number;
  /** Suspensions are platform super admin only; their server actions send anyone else back to /admin. */
  canManageSuspensions?: boolean;
}) {
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<OrganizationTenantIdRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [suspensions, setSuspensions] = useState<Record<string, OrganizationTenantSuspensionRow>>({});
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchOrganizationTenantIdsPage(organizationId, page, PAGE_SIZE)
      .then((result) => {
        if (cancelled) return;
        setRows(result.rows);
        setTotalCount(result.totalCount);
        if (!canManageSuspensions) return;
        fetchOrganizationTenantSuspensions(organizationId, result.rows.map((row) => row.tenantId))
          .then((list) => {
            if (!cancelled) setSuspensions(Object.fromEntries(list.map((item) => [item.tenantId, item])));
          })
          .catch(() => {
            if (!cancelled) setSuspensions({});
          });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load tenant IDs.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId, page, reloadKey, canManageSuspensions]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const startItem = totalCount > 0 ? page * PAGE_SIZE + 1 : 0;
  const endItem = totalCount > 0 ? page * PAGE_SIZE + rows.length : 0;

  const pageSuspensionStats = useMemo(() => {
    if (!canManageSuspensions) {
      return { suspended: 0, clear: rows.length };
    }
    let suspended = 0;
    for (const row of rows) {
      const item = suspensions[row.tenantId];
      if (!item) continue;
      if (item.effective.website || item.effective.dashboard) suspended += 1;
    }
    return { suspended, clear: Math.max(0, rows.length - suspended) };
  }, [rows, suspensions, canManageSuspensions]);

  return (
    <div id="tenant-ids" className="scroll-mt-24 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <AdminViewStatTile
          label="Tenant IDs"
          value={loading ? '…' : String(totalCount)}
          hint={totalCount === 0 ? 'None linked yet' : 'All sites for this org'}
          tone={
            totalCount === 0
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-sky-50 border-sky-300 text-sky-950'
          }
        />
        <AdminViewStatTile
          label="This page"
          value={loading ? '…' : String(rows.length)}
          hint={`Page ${page + 1} of ${totalPages}`}
          tone="bg-indigo-50 border-indigo-300 text-indigo-950"
        />
        {canManageSuspensions ? (
          <AdminViewStatTile
            label="Suspended (page)"
            value={loading ? '…' : String(pageSuspensionStats.suspended)}
            hint={
              pageSuspensionStats.suspended > 0
                ? `${pageSuspensionStats.clear} clear on this page`
                : 'No suspension flags on this page'
            }
            tone={
              pageSuspensionStats.suspended > 0
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : 'bg-emerald-50 border-emerald-300 text-emerald-950'
            }
          />
        ) : (
          <AdminViewStatTile
            label="Settings links"
            value={loading ? '…' : String(rows.length)}
            hint="View or edit each site"
            tone="bg-teal-50 border-teal-300 text-teal-950"
          />
        )}
      </div>

      <AdminViewSectionCard
        title="Website tenant IDs"
        subtitle={
          canManageSuspensions
            ? 'Each tenant ID is a settings row for this organization. Use Suspend on a row to turn off just that site or its dashboard.'
            : 'Each tenant ID is a tenant settings row for this organization.'
        }
        tone={ADMIN_VIEW_TONES.sky}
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
        {error ? (
          <p className="text-sm font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </p>
        ) : null}
        {loading ? <p className="text-sm text-slate-600">Loading tenant IDs...</p> : null}
        {!loading && !error && rows.length === 0 ? (
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
            <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="text-sm font-medium text-orange-700">This organization has no tenant IDs yet.</span>
          </div>
        ) : null}
        {!loading && rows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border-2 border-sky-200 shadow-sm">
            <table className="min-w-full divide-y divide-sky-100">
              <thead className="bg-sky-50/90">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-sky-900">
                    Tenant ID
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-sky-900">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-sky-900">
                    Settings
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-sky-100">
                {rows.map((row) => (
                  <tr
                    key={row.settingsId}
                    className="transition-colors duration-150 hover:bg-sky-50/60"
                  >
                    <td className="px-4 py-3 font-mono text-sm font-semibold text-slate-900 break-all">
                      {row.tenantId}
                    </td>
                    <td className="px-4 py-3">
                      {suspensions[row.tenantId] ? (
                        <SuspensionBadges
                          website={suspensions[row.tenantId].effective.website}
                          dashboard={suspensions[row.tenantId].effective.dashboard}
                          source={
                            suspensions[row.tenantId].effective.websiteSource === 'tenant' ||
                            suspensions[row.tenantId].effective.dashboardSource === 'tenant'
                              ? 'tenant'
                              : suspensions[row.tenantId].effective.websiteSource ??
                                suspensions[row.tenantId].effective.dashboardSource
                          }
                        />
                      ) : canManageSuspensions && !loading ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-xs font-bold">
                          Clear
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/admin/tenant-management/settings/${row.settingsId}`}
                          className="inline-flex flex-shrink-0 h-11 rounded-xl bg-green-100 hover:bg-green-200 items-center justify-center gap-2 transition-all duration-300 hover:scale-105 px-3 cursor-pointer"
                          title="View settings"
                          aria-label={`View settings for ${row.tenantId}`}
                        >
                          <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-green-200 flex items-center justify-center">
                            <svg
                              className="w-5 h-5 text-green-700"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                          </div>
                          <span className="text-sm font-semibold text-green-700">View</span>
                        </Link>
                        <Link
                          href={`/admin/tenant-management/settings/${row.settingsId}/edit`}
                          className="inline-flex flex-shrink-0 h-11 rounded-xl bg-blue-100 hover:bg-blue-200 items-center justify-center gap-2 transition-all duration-300 hover:scale-105 px-3 cursor-pointer"
                          title="Edit settings"
                          aria-label={`Edit settings for ${row.tenantId}`}
                        >
                          <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-blue-200 flex items-center justify-center">
                            <svg
                              className="w-5 h-5 text-blue-600"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                          </div>
                          <span className="text-sm font-semibold text-blue-700">Edit</span>
                        </Link>
                        {canManageSuspensions ? (
                          <SuspensionDialogButton
                            compact
                            key={`${row.settingsId}-${String(suspensions[row.tenantId]?.tenant.websiteSuspended)}-${String(suspensions[row.tenantId]?.tenant.dashboardSuspended)}`}
                            target={{ kind: 'tenant', settingsId: row.settingsId, tenantId: row.tenantId }}
                            current={suspensions[row.tenantId]?.tenant}
                            onSaved={() => setReloadKey((value) => value + 1)}
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="mt-8">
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
          <div className="text-center mt-3">
            {loading ? null : totalCount > 0 ? (
              <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                <span className="text-sm text-gray-700">
                  Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                  <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                  <span className="font-bold text-blue-600">{totalCount}</span> tenant IDs
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                <span className="text-sm font-medium text-orange-700">No tenant IDs found</span>
              </div>
            )}
          </div>
        </div>
      </AdminViewSectionCard>
    </div>
  );
}
