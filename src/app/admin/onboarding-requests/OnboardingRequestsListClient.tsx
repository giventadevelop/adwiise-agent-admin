'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminListSearchCombobox, {
  type AdminListSearchSuggestion,
} from '@/components/admin/AdminListSearchCombobox';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import { ONBOARDING_STATUS_STYLES } from '@/lib/onboarding/onboardingShared';
import { siteTypeOptionsWithCurrent, useRetailerTypeOptions } from '@/lib/onboarding/useRetailerTypeOptions';
import type { OnboardingRequestStatus, TenantOnboardingRequestDTO } from '@/types';
import { fetchOnboardingRequestsServer } from './ApiServerActions';

const PAGE_SIZE = 20;
const STATUS_FILTERS: (OnboardingRequestStatus | 'ALL')[] = ['PENDING', 'FAILED', 'APPROVED', 'REJECTED', 'ALL'];

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

function siteTypeLabel(value: string | null | undefined, options: { value: string; label: string }[]): string {
  return options.find((o) => o.value === value)?.label ?? (value || '—');
}

export default function OnboardingRequestsListClient() {
  const siteTypeOptions = useRetailerTypeOptions('server');
  const [status, setStatus] = useState<OnboardingRequestStatus | 'ALL'>('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<TenantOnboardingRequestDTO[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await fetchOnboardingRequestsServer({ page, size: PAGE_SIZE, status, search });
    if (result.ok) {
      setItems(result.data.items);
      setTotalCount(result.data.totalCount);
    } else {
      setItems([]);
      setTotalCount(0);
      setError(result.error);
    }
    setLoading(false);
  }, [page, status, search]);

  useEffect(() => {
    load();
  }, [load]);

  const fetchSuggestions = useCallback(async (query: string): Promise<AdminListSearchSuggestion[]> => {
    const result = await fetchOnboardingRequestsServer({
      page: 0,
      size: 20,
      status: 'ALL',
      search: query,
    });
    if (!result.ok) return [];
    const byKey = new Map<string, AdminListSearchSuggestion>();
    for (const row of result.data.items) {
      const id = String(row.id ?? row.requestCode ?? Math.random());
      const commitValue =
        row.requestCode ||
        row.organizationName ||
        row.requestedHostname ||
        row.contactEmail ||
        query;
      byKey.set(id, {
        id,
        label: row.organizationName || row.requestCode || 'Request',
        secondary: [row.requestCode, row.requestedHostname, row.contactEmail]
          .filter(Boolean)
          .join(' · '),
        commitValue,
      });
    }
    return Array.from(byKey.values()).slice(0, 20);
  }, []);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE) || 1;
  const isPrevDisabled = page === 0 || loading;
  const isNextDisabled = page >= totalPages - 1 || loading;
  const startItem = totalCount > 0 ? page * PAGE_SIZE + 1 : 0;
  const endItem = totalCount > 0 ? Math.min((page + 1) * PAGE_SIZE, totalCount) : 0;

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation currentPage="onboarding-requests" />
      <AdminBreadcrumb
        accent="indigo-teal"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Onboarding Requests', tone: 'sky' },
        ]}
      />
      <AdminPageHero
        tone="sky-indigo"
        className=""
        title="Onboarding Requests"
        description={
          <>
            New customers request a site at <span className="font-mono">/get-started</span>. Review, edit and approve to create the
            tenant, settings, email addresses, satellite domain and admin access in one step.
          </>
        }
        badges={[
          { label: 'Onboarding', tone: 'sky', uppercase: true },
          { label: `${totalCount} request${totalCount === 1 ? '' : 's'}`, tone: 'indigo' },
          ...(status !== 'ALL' ? [{ label: status.charAt(0) + status.slice(1).toLowerCase(), tone: 'teal' as const }] : []),
        ]}
        actions={
          <>
            <AdminBackButton href="/admin" label="Back to Admin" />
            <Link
              href="/admin/onboarding-requests/new"
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 min-h-[44px]"
              title="Add Request Manually"
              aria-label="Add Request Manually"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700 text-sm sm:text-base">Add Request Manually</span>
            </Link>
          </>
        }
      />

      <AdminViewSectionCard
        title="Filter & search"
        subtitle="Filter by request status or search by organization, email, domain, tenant ID, or ONB- code."
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
        }
      >
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatus(s);
                  setPage(0);
                }}
                className={`min-h-[44px] px-4 py-2 rounded-lg border-2 text-sm font-semibold transition-all duration-300 ${
                  status === s ? 'bg-blue-200 border-blue-400 text-blue-800' : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                }`}
              >
                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <div className="md:ml-auto w-full md:w-auto md:min-w-[22rem]">
            <AdminListSearchCombobox
              committedValue={search}
              onCommit={(value) => {
                setSearch(value);
                setPage(0);
              }}
              fetchSuggestions={fetchSuggestions}
              placeholder="Organization, email, domain, tenant id, organization id, or ONB- code"
              inputId="onboarding-list-search"
            />
          </div>
        </div>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Requests"
        subtitle={`${totalCount} matching request${totalCount === 1 ? '' : 's'}`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        }
      >
        <div>

        {error && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 bg-red-50 border border-red-300 rounded-lg">
            <p className="text-sm font-medium text-red-700">{error}</p>
          </div>
        )}

        <div className="mx-4 sm:mx-6 mt-4 mb-2 px-4 py-3 bg-amber-50 border-2 border-amber-400 rounded-lg shadow-sm" role="note">
          <p className="text-sm font-semibold text-amber-900">
            Tenant IDs land in tenant_settings only after approval.
          </p>
        </div>

        {loading ? (
          <p className="px-4 sm:px-6 py-10 text-center text-gray-500 md:hidden">Loading...</p>
        ) : items.length === 0 ? (
          <div className="md:hidden px-4 sm:px-6 py-6 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-orange-700">No requests match this filter</span>
            </div>
          </div>
        ) : (
          <AdminMobileCardList className="px-4 sm:px-6 pb-4">
            {items.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border-2 border-sky-200 bg-white shadow-sm p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-gray-900 break-words">{r.organizationName}</h3>
                    <p className="text-sm text-gray-500 font-mono break-all">
                      {r.requestCode}
                      {r.source === 'ADMIN_MANUAL' && <span className="ml-2 text-xs text-gray-500">(manual)</span>}
                    </p>
                  </div>
                  {r.status && (
                    <span className={`inline-flex px-2 py-1 rounded-full border text-xs font-semibold shrink-0 ${ONBOARDING_STATUS_STYLES[r.status]}`}>
                      {r.status}
                    </span>
                  )}
                </div>
                <dl className="grid grid-cols-1 gap-2 text-sm mb-4">
                  <div>
                    <dt className="text-gray-500">Domain</dt>
                    <dd className="text-gray-900 break-all">{r.requestedHostname || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Site type</dt>
                    <dd className="text-gray-900">
                      {siteTypeLabel(r.siteType, siteTypeOptionsWithCurrent(siteTypeOptions, r.siteType))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Contact</dt>
                    <dd className="text-gray-900 break-all">{r.contactEmail || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Submitted</dt>
                    <dd className="text-gray-900">{formatDate(r.createdAt)}</dd>
                  </div>
                  {r.assignedTenantId && (
                    <div>
                      <dt className="text-gray-500">Tenant ID</dt>
                      <dd className="text-gray-900 font-mono break-all">{r.assignedTenantId}</dd>
                    </div>
                  )}
                </dl>
                <AdminLabeledIconButton
                  label="View"
                  intent="view"
                  size="sm"
                  href={`/admin/onboarding-requests/${r.id}`}
                />
              </article>
            ))}
          </AdminMobileCardList>
        )}

        <div className="hidden md:block overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gradient-to-r from-blue-600 to-blue-700">
              <tr>
                {['Request', 'Organization', 'Domain', 'Site type', 'Contact', 'Status', 'Submitted', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-gray-500">Loading...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-gray-500">No requests match this filter.</td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id} className="hover:bg-blue-50">
                    <td className="px-4 py-3 font-mono text-sm text-gray-800">
                      {r.requestCode}
                      {r.source === 'ADMIN_MANUAL' && <span className="ml-2 text-xs text-gray-500">(manual)</span>}
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900">{r.organizationName}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{r.requestedHostname}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {siteTypeLabel(r.siteType, siteTypeOptionsWithCurrent(siteTypeOptions, r.siteType))}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">{r.contactEmail}</td>
                    <td className="px-4 py-3">
                      {r.status && (
                        <span className={`inline-flex px-2 py-1 rounded-full border text-xs font-semibold ${ONBOARDING_STATUS_STYLES[r.status]}`}>
                          {r.status}
                        </span>
                      )}
                      {r.assignedTenantId && <div className="text-xs text-gray-500 mt-1 font-mono">{r.assignedTenantId}</div>}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{formatDate(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      <AdminLabeledIconButton
                        label="View"
                        intent="view"
                        size="sm"
                        href={`/admin/onboarding-requests/${r.id}`}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 sm:px-6 pb-6">
          <div className="mt-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={isPrevDisabled}
                className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
                title="Previous Page"
                aria-label="Previous Page"
                type="button"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Previous</span>
              </button>
              <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
                <span className="text-sm font-bold text-blue-700">
                  Page <span className="text-blue-600">{page + 1}</span> of <span className="text-blue-600">{totalPages}</span>
                </span>
              </div>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={isNextDisabled}
                className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
                title="Next Page"
                aria-label="Next Page"
                type="button"
              >
                <span>Next</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
            <div className="text-center mt-3">
              {totalCount > 0 ? (
                <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                  <span className="text-sm text-gray-700">
                    Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                    <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                    <span className="font-bold text-blue-600">{totalCount}</span> requests
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                  <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="text-sm font-medium text-orange-700">No requests found</span>
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
