'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import {
  fetchFacilityListServer,
  fetchFacilityManualPaymentsServer,
  updateFacilityManualPaymentStatusServer,
} from '../facilities/ApiServerActions';
import type {
  FacilityManualPaymentRequestDTO,
  FacilitySpaceDTO,
} from '@/types/facility';
import { facilityManualPaymentApiError } from '@/lib/facilityManualPaymentApiError';

function money(amount: number | null | undefined): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export default function FacilityManualPaymentsClient({
  initialSpaceId = '',
}: {
  initialSpaceId?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const adminTenantId = useAdminTenantId();
  const urlSpaceId = searchParams?.get('spaceId') || initialSpaceId || '';

  const [spaces, setSpaces] = useState<FacilitySpaceDTO[]>([]);
  const [spaceId, setSpaceId] = useState(urlSpaceId);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [payments, setPayments] = useState<FacilityManualPaymentRequestDTO[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const result = await fetchFacilityListServer<FacilitySpaceDTO>(
          'facility-spaces',
          0,
          200,
          'sortOrder,asc',
          undefined,
          adminTenantId
        );
        setSpaces(result.rows);
      } catch {
        /* ignore */
      }
    })();
  }, [adminTenantId]);

  useEffect(() => {
    setSpaceId(urlSpaceId);
  }, [urlSpaceId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFacilityManualPaymentsServer({
        spaceId: spaceId || undefined,
        status: statusFilter || undefined,
        q: q || undefined,
        page,
        pageSize: 20,
        tenantId: adminTenantId,
      });
      setPayments(result.payments);
      setTotalCount(result.totalCount);
    } catch (err) {
      setError(facilityManualPaymentApiError(err instanceof Error ? err.message : String(err)));
      setPayments([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [spaceId, statusFilter, q, page, adminTenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const spaceName = useCallback(
    (id: number) => spaces.find((s) => Number(s.id) === id)?.name || `Space #${id}`,
    [spaces]
  );

  const inboxHref = useMemo(() => {
    const params = new URLSearchParams();
    const tenant = searchParams?.get('tenant');
    if (tenant) params.set('tenant', tenant);
    if (spaceId) params.set('spaceId', spaceId);
    const qs = params.toString();
    return qs ? `/admin/facility-manual-payments?${qs}` : '/admin/facility-manual-payments';
  }, [searchParams, spaceId]);

  function applySpaceFilter(next: string) {
    setSpaceId(next);
    setPage(0);
    const params = new URLSearchParams(searchParams?.toString() || '');
    if (next) params.set('spaceId', next);
    else params.delete('spaceId');
    const qs = params.toString();
    router.replace(qs ? `/admin/facility-manual-payments?${qs}` : '/admin/facility-manual-payments');
  }

  async function markStatus(
    row: FacilityManualPaymentRequestDTO,
    status: 'RECEIVED' | 'VOIDED' | 'CANCELLED'
  ) {
    if (row.id == null) return;
    setUpdatingId(row.id);
    setError(null);
    try {
      await updateFacilityManualPaymentStatusServer(row.id, status, {
        bookingId: row.facilityBookingId,
        voidReason: status === 'VOIDED' ? 'Voided by admin' : undefined,
        tenantId: adminTenantId,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUpdatingId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  return (
    <div className="space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Facility Rentals', href: '/admin/facilities', tone: 'sky' },
          { label: 'Facility Manual Payments', tone: 'emerald' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        className=""
        title="Facility manual payments"
        description="Offline deposit requests for facility bookings. Marking Received confirms the linked booking when possible."
        badges={[
          { label: 'Facility rentals', tone: 'emerald', uppercase: true },
          { label: `${totalCount} request${totalCount === 1 ? '' : 's'}`, tone: 'teal' },
        ]}
        actions={
          <>
            <AdminBackButton href="/admin/facilities" label="Back to Facility Rentals" />
            <Link
              href={inboxHref}
              className="flex-shrink-0 h-14 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="Deep link to this filter (right-click → new tab)"
              aria-label="Permalink to current filters"
            >
              <span className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
              </span>
              <span className="font-semibold text-teal-700">Permalink</span>
            </Link>
          </>
        }
      />

      <AdminViewSectionCard
        title="Filter deposit requests"
        subtitle="Filter by facility space, payment status, or search term."
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
        }
      >
      <div className="flex flex-col sm:flex-row flex-wrap gap-4 items-end">
        <div className="min-w-[12rem]">
          <label htmlFor="fmp-space" className="block text-sm font-semibold text-gray-800 mb-1">
            Space
          </label>
          <select
            id="fmp-space"
            value={spaceId}
            onChange={(e) => applySpaceFilter(e.target.value)}
            className="block w-full border border-gray-400 rounded-xl px-4 py-3"
          >
            <option value="">All spaces</option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id ?? ''}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[12rem]">
          <label htmlFor="fmp-status" className="block text-sm font-semibold text-gray-800 mb-1">
            Status
          </label>
          <select
            id="fmp-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="block w-full border border-gray-400 rounded-xl px-4 py-3"
          >
            <option value="">All</option>
            <option value="REQUESTED">Requested</option>
            <option value="RECEIVED">Received</option>
            <option value="VOIDED">Voided</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
        <div className="flex-1 min-w-[14rem]">
          <label htmlFor="fmp-q" className="block text-sm font-semibold text-gray-800 mb-1">
            Search
          </label>
          <input
            id="fmp-q"
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setPage(0);
                void load();
              }
            }}
            placeholder="Name, email, handle…"
            className="block w-full border border-gray-400 rounded-xl px-4 py-3"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setPage(0);
            void load();
          }}
          className="h-12 px-5 rounded-xl bg-teal-100 hover:bg-teal-200 text-teal-800 font-semibold"
        >
          Search
        </button>
      </div>
      </AdminViewSectionCard>

      {error ? (
        <div
          className={`rounded-lg border p-4 text-sm ${
            error.includes('not available yet')
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <AdminViewSectionCard
        title="Payment requests"
        subtitle={`${totalCount} matching request${totalCount === 1 ? '' : 's'}`}
        tone={ADMIN_VIEW_TONES.emerald}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        }
      >
      {loading ? (
        <p className="text-gray-500">Loading…</p>
      ) : error && error.includes('not available yet') ? (
        <p className="text-gray-600">
          The list stays empty until the facility manual-payments API is deployed on the backend.
        </p>
      ) : payments.length === 0 ? (
        <p className="text-gray-600">No facility manual payment requests match these filters.</p>
      ) : (
        <ul className="space-y-3">
          {payments.map((p) => (
            <li
              key={p.id}
              className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between"
            >
              <div>
                <Link
                  href={`/admin/facility-manual-payments/${p.id}${adminTenantId ? `?tenant=${encodeURIComponent(adminTenantId)}` : ''}`}
                  className="font-semibold text-indigo-700 hover:underline"
                >
                  #{p.id} — {p.requesterName || 'Requester'} · {money(p.amountDue)}
                </Link>
                <p className="text-sm text-gray-600 mt-1">
                  {spaceName(p.facilitySpaceId)} · {p.manualPaymentMethodType} · {p.status}
                  {p.facilityBookingId != null ? ` · Booking #${p.facilityBookingId}` : ''}
                </p>
                <p className="text-sm text-gray-500">{p.requesterEmail}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.status === 'REQUESTED' ? (
                  <>
                    <button
                      type="button"
                      disabled={updatingId === p.id}
                      onClick={() => void markStatus(p, 'RECEIVED')}
                      className="h-11 px-4 rounded-xl bg-green-100 hover:bg-green-200 text-green-800 font-semibold disabled:opacity-50"
                    >
                      Mark received
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === p.id}
                      onClick={() => void markStatus(p, 'VOIDED')}
                      className="h-11 px-4 rounded-xl bg-red-100 hover:bg-red-200 text-red-800 font-semibold disabled:opacity-50"
                    >
                      Void
                    </button>
                  </>
                ) : null}
                <Link
                  href={`/admin/facility-manual-payments/${p.id}${adminTenantId ? `?tenant=${encodeURIComponent(adminTenantId)}` : ''}`}
                  className="h-11 px-4 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-800 font-semibold flex items-center"
                >
                  Open
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalCount > 20 ? (
        <div className="mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
              title="Previous Page"
              aria-label="Previous Page"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </button>
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
              <span className="text-sm font-bold text-blue-700">
                Page <span className="text-blue-600">{page + 1}</span> of{' '}
                <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>
            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
              className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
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
      ) : null}
      </AdminViewSectionCard>
    </div>
  );
}
