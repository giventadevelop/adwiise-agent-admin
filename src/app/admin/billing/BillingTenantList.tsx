'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import {
  fetchOrganizationTenantIdsPage,
  type OrganizationTenantIdRow,
} from '@/app/admin/tenant-management/organizations/tenantIdListActions';

const PAGE_SIZE = 10;

export default function BillingTenantList({ organizationId }: { organizationId: number }) {
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<OrganizationTenantIdRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchOrganizationTenantIdsPage(organizationId, page, PAGE_SIZE)
      .then((result) => {
        if (cancelled) return;
        setRows(result.rows);
        setTotalCount(result.totalCount);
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
  }, [organizationId, page]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const buttonClass =
    'w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]';

  return (
    <AdminViewSectionCard
      title="Tenant IDs"
      subtitle="Choose a tenant to open its billing page."
      tone={ADMIN_VIEW_TONES.teal}
      icon={
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
        </svg>
      }
    >
      <div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {loading ? <p className="text-sm text-gray-600">Loading tenant IDs...</p> : null}
        {!loading && !error && rows.length === 0 ? (
          <p className="text-sm text-gray-600">This organization has no tenant IDs yet.</p>
        ) : null}
        {!loading && rows.length > 0 ? (
          <>
            <AdminMobileCardList>
              {rows.map((row) => (
                <article
                  key={row.settingsId}
                  className="rounded-xl border-2 border-amber-200 bg-white shadow-sm p-4"
                >
                  <p className="text-sm font-mono text-gray-900 break-all mb-3">{row.tenantId}</p>
                  <Link
                    href={`/admin/billing/${encodeURIComponent(row.tenantId)}`}
                    className="inline-flex min-h-[44px] h-12 sm:h-14 rounded-xl bg-amber-100 hover:bg-amber-200 items-center justify-center gap-3 px-4 transition-all duration-300 hover:scale-105"
                    title={`Open billing for ${row.tenantId}`}
                    aria-label={`Open billing for ${row.tenantId}`}
                  >
                    <span className="font-semibold text-amber-800">Open billing</span>
                  </Link>
                </article>
              ))}
            </AdminMobileCardList>
            <div className="hidden md:block overflow-x-auto border border-gray-200 rounded-lg">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tenant ID</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Billing</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {rows.map((row) => (
                    <tr key={row.settingsId}>
                      <td className="px-4 py-3 font-mono text-sm text-gray-900 break-all">{row.tenantId}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/billing/${encodeURIComponent(row.tenantId)}`}
                          className="inline-flex h-14 rounded-xl bg-amber-100 hover:bg-amber-200 items-center justify-center gap-3 px-4 transition-all duration-300 hover:scale-105"
                          title={`Open billing for ${row.tenantId}`}
                          aria-label={`Open billing for ${row.tenantId}`}
                        >
                          <span className="font-semibold text-amber-800">Open billing</span>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
        <div className="mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              disabled={page === 0 || loading}
              className={buttonClass}
              title="Previous Page"
              aria-label="Previous Page"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </button>
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center text-sm font-bold text-blue-700">
              Page {page + 1} of {totalPages}
            </div>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= totalPages - 1 || loading}
              className={buttonClass}
              title="Next Page"
              aria-label="Next Page"
            >
              <span>Next</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </AdminViewSectionCard>
  );
}
