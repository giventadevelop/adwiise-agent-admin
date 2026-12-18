import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import { EventTicketTransactionDTO, EventTicketTransactionStatisticsDTO, EventDetailsDTO, EventTicketTypeDTO } from '@/types';
import Link from 'next/link';
import TicketTableClient from './TicketTableClient';
import TicketsListToolbar from './TicketsListToolbar';
import { ClearNativeFieldButton } from '@/components/admin/SearchFieldClearButton';
import BatchRefundSection from './BatchRefundSection';
import BatchQrEmailSection from './BatchQrEmailSection';
import ManualPaymentsTicketsGuidance from '@/components/admin/ManualPaymentsTicketsGuidance';
import { fetchEventDetailsServer } from '@/app/admin/ApiServerActions';
import { fetchTenantPaymentReadinessServer } from '@/app/admin/payments/TenantPaymentReadinessActions';
import {
  eventRequiresStripeProvider,
  type TenantPaymentReadiness,
} from '@/lib/payments/tenantPaymentReadiness';
import { formatInTimeZone } from 'date-fns-tz';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';

interface SearchParams {
  page?: string;
  pageSize?: string;
  email?: string;
  transactionId?: string;
  name?: string;
  status?: string;
  q?: string;
  search?: string;
}

const PAGE_SIZE = 10;

function buildQueryString(query: Record<string, any>) {
  const params = new URLSearchParams();
  for (const key in query) {
    const value = query[key];
    if (Array.isArray(value)) {
      value.forEach(v => params.append(key, v));
    } else if (typeof value !== 'undefined' && value !== null && value !== '') {
      params.append(key, value);
    }
  }
  return params.toString();
}

function normalizeTicketRows(data: unknown): EventTicketTransactionDTO[] {
  if (Array.isArray(data)) return data as EventTicketTransactionDTO[];
  if (data && typeof data === 'object' && (data as any).id) return [data as EventTicketTransactionDTO];
  if (data && typeof data === 'object' && Array.isArray((data as any).content)) {
    return (data as { content: EventTicketTransactionDTO[] }).content;
  }
  return [];
}

async function fetchTicketsPage(
  eventId: string,
  page: number,
  pageSize: number,
  extra: Record<string, any>
): Promise<{ rows: EventTicketTransactionDTO[]; totalCount: number }> {
  const query: Record<string, any> = {
    'eventId.equals': eventId,
    sort: 'createdAt,desc',
    page,
    size: pageSize,
    ...extra,
  };
  const qs = buildQueryString(query);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/event-ticket-transactions?${qs}`,
    { cache: 'no-store' }
  );
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to fetch tickets: ${res.status} ${res.statusText} ${errorText}`);
  }
  const rows = normalizeTicketRows(await res.json());
  const totalCount = parseInt(res.headers.get('x-total-count') || String(rows.length), 10);
  return { rows, totalCount };
}

/**
 * Name search: backend criteria has no OR, so we fetch firstName.contains and
 * lastName.contains in parallel and merge unique by id.
 */
async function fetchTickets(eventId: string, searchParams: SearchParams) {
  const page = Math.max(0, parseInt(searchParams.page || '0', 10));
  const pageSize = parseInt(searchParams.pageSize || PAGE_SIZE.toString(), 10);
  const extra: Record<string, any> = {};
  if (searchParams.email) extra['email.contains'] = searchParams.email;
  if (searchParams.transactionId) extra['id.equals'] = searchParams.transactionId;
  if (searchParams.status) extra['status.equals'] = searchParams.status;

  const allFieldsQuery = (searchParams.q || searchParams.search || '').trim();
  if (allFieldsQuery) {
    // Prefer backend OR search across email/name/phone/refs/adminComments (+ id when digits)
    extra['search.contains'] = allFieldsQuery;
  }

  if (searchParams.name && !allFieldsQuery) {
    const name = searchParams.name;
    const [byFirst, byLast] = await Promise.all([
      fetchTicketsPage(eventId, page, pageSize, { ...extra, 'firstName.contains': name }),
      fetchTicketsPage(eventId, page, pageSize, { ...extra, 'lastName.contains': name }),
    ]);
    const byId = new Map<number, EventTicketTransactionDTO>();
    for (const row of [...byFirst.rows, ...byLast.rows]) {
      if (row.id != null) byId.set(row.id, row);
    }
    const merged = Array.from(byId.values()).sort((a, b) => {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return dateB - dateA;
    });
    // Approximate total: max of the two counts (not exact OR cardinality)
    const totalCount = Math.max(byFirst.totalCount, byLast.totalCount, merged.length);
    return { rows: merged.slice(0, pageSize), totalCount };
  }

  const result = await fetchTicketsPage(eventId, page, pageSize, extra);
  const sortedRows = result.rows.sort((a, b) => {
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();
    return dateB - dateA;
  });
  return { rows: sortedRows, totalCount: result.totalCount };
}

async function fetchStatistics(eventId: string): Promise<EventTicketTransactionStatisticsDTO | null> {
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/event-ticket-transactions/statistics/${eventId}`,
    { cache: 'no-store' }
  );
  if (!res.ok) {
    console.error('Statistics fetch failed:', res.status, res.statusText);
    return null;
  }
  return res.json();
}

async function fetchTicketTypes(eventId: string): Promise<EventTicketTypeDTO[]> {
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/event-ticket-types?eventId.equals=${eventId}`,
    { cache: 'no-store' }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : normalizeTicketRows(data) as unknown as EventTicketTypeDTO[];
}

export default async function TicketListPage({ params, searchParams }: { params: Promise<{ id: string }>, searchParams: Promise<SearchParams> }) {
  const { id: eventId } = await params;
  const sp = await searchParams;
  // Use 0-based page for API, 1-based for display
  const page = Math.max(0, parseInt(sp.page || '0', 10));
  const pageSize = parseInt(sp.pageSize || PAGE_SIZE.toString(), 10);
  const email = (sp.email || '').trim();
  const transactionId = (sp.transactionId || '').trim();
  const name = (sp.name || '').trim();
  const status = (sp.status || '').trim();
  const q = (sp.q || sp.search || '').trim();
  const { isPlatformSuperAdmin } = await getCurrentAdminAccess();

  let rows: EventTicketTransactionDTO[] = [];
  let totalCount = 0;
  let error: string | null = null;
  let statistics: EventTicketTransactionStatisticsDTO | null = null;
  let eventDetails: EventDetailsDTO | null = null;
  let ticketTypes: EventTicketTypeDTO[] = [];
  let paymentReadiness: TenantPaymentReadiness | null = null;
  try {
    const result = await fetchTickets(eventId, {
      page: page.toString(),
      pageSize: pageSize.toString(),
      email,
      transactionId,
      name,
      status,
      q,
    });
    rows = Array.isArray(result.rows) ? result.rows : [];
    totalCount = result.totalCount;
    statistics = await fetchStatistics(eventId);
    eventDetails = await fetchEventDetailsServer(Number(eventId));
    ticketTypes = await fetchTicketTypes(eventId);
    if (eventDetails?.tenantId && eventRequiresStripeProvider(eventDetails.paymentFlowMode)) {
      paymentReadiness = await fetchTenantPaymentReadinessServer(eventDetails.tenantId).catch(() => null);
    }
  } catch (err: any) {
    error = err.message || 'Failed to load tickets';
  }

  // Fix: If there are rows but totalCount is 0, set totalCount as fallback
  if (rows.length > 0 && totalCount === 0) {
    totalCount = page * pageSize + rows.length;
  }

  // Pagination math
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = page + 1; // 1-based for display
  const hasTickets = rows.length > 0;
  const startItem = hasTickets ? page * pageSize + 1 : 0;
  const endItem = hasTickets ? page * pageSize + rows.length : 0;
  const prevPage = Math.max(0, page - 1);
  const nextPage = page + 1 < totalPages ? page + 1 : page;
  const isPrevDisabled = page === 0;
  const isNextDisabled = page >= totalPages - 1 || !hasTickets || endItem >= totalCount;

  // Debug output for pagination
  console.log('Pagination debug:', { totalCount, pageSize, currentPage, page, totalPages, rowsLength: rows.length });

  // Pagination math for controls
  const hasPrevPage = currentPage > 1;
  const hasNextPage = currentPage < totalPages;
  const startItemControl = totalCount > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const endItemControl = (currentPage - 1) * pageSize + rows.length;

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminRecordTenantLabel tenantId={eventDetails?.tenantId} />
      <AdminBreadcrumb
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: eventDetails?.title || `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Tickets Sold', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        title="Tickets Sold"
        description="Manage and review all ticket transactions, refunds, and QR check-in emails for this event."
        badges={[
          { label: 'Ticketing', tone: 'teal', uppercase: true },
          ...(eventDetails?.title ? [{ label: eventDetails.title, tone: 'indigo' as const }] : []),
          { label: `${totalCount} ${totalCount === 1 ? 'transaction' : 'transactions'}`, tone: 'emerald' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <ManualPaymentsTicketsGuidance
              className="flex justify-center sm:justify-end"
              title="Tickets list help"
              ariaLabel="Help: Tickets list vs manual payments"
            />
            <AdminBackButton href={`/admin/events/${eventId}`} label="Back to Event" />
          </div>
        }
      />

      {/* Concise Event Summary */}
      {eventDetails && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm text-gray-700">
            <div><span className="font-semibold text-gray-600">Event ID:</span> {eventDetails.id}</div>
            <div className="sm:col-span-2"><span className="font-semibold text-gray-600">Title:</span> {eventDetails.title}</div>
            <div><span className="font-semibold text-gray-600">Start Date:</span> {formatInTimeZone(eventDetails.startDate, eventDetails.timezone, 'EEEE, MMMM d, yyyy')}</div>
            <div><span className="font-semibold text-gray-600">End Date:</span> {formatInTimeZone(eventDetails.endDate || eventDetails.startDate, eventDetails.timezone, 'EEEE, MMMM d, yyyy')}</div>
            <div><span className="font-semibold text-gray-600">Time:</span> {eventDetails.startTime} {eventDetails.endTime ? `- ${eventDetails.endTime}` : ''} ({formatInTimeZone(eventDetails.startDate, eventDetails.timezone, 'zzz')})</div>
          </div>
        </div>
      )}
      <EventSectionTiles eventId={eventId} current="tickets" showTickets showDiscounts showCheckIn />

      {/* Day-of turnout — prominent entry to Check-In Analytics */}
      <div className="mb-6">
        <Link
          href={`/admin/check-in-analytics?eventId=${eventId}`}
          className="w-full flex-shrink-0 h-14 rounded-xl bg-cyan-100 hover:bg-cyan-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
          title="Day-of Check-In Turnout"
          aria-label="Day-of Check-In Turnout"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-cyan-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-cyan-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
              />
            </svg>
          </div>
          <span className="font-semibold text-cyan-700">Day-of Check-In Turnout</span>
        </Link>
      </div>

      {/* Statistics Dashboard - Stats Cards Pattern */}
      {statistics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 mb-8">
          {/* Total Tickets Sold */}
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-teal-100 flex items-center justify-center">
                  <svg className="w-10 h-10 text-teal-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                  </svg>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Total Tickets Sold</dt>
                    <dd className="text-lg font-medium text-gray-900">{statistics.totalTicketsSold}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          {/* Number of Purchases (orders / transactions) */}
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-orange-100 flex items-center justify-center">
                  <svg className="w-10 h-10 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Number of Purchases</dt>
                    <dd className="text-lg font-medium text-gray-900">{statistics.totalPurchases ?? 0}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          {/* Total Amount */}
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-blue-100 flex items-center justify-center">
                  <svg className="w-10 h-10 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Total Amount</dt>
                    <dd className="text-lg font-medium text-gray-900">${statistics.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          {/* Net Amount */}
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-green-100 flex items-center justify-center">
                  <svg className="w-10 h-10 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Net Amount</dt>
                    <dd className="text-lg font-medium text-gray-900">${statistics.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          {/* Tickets By Status */}
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-purple-100 flex items-center justify-center">
                  <svg className="w-10 h-10 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate mb-2">By Status</dt>
                    <dd className="text-sm text-gray-900 space-y-1">
                      {Object.entries(statistics.ticketsByStatus).map(([status, count]) => (
                        <div key={status} className="flex justify-between">
                          <span className="text-gray-600">{status}:</span>
                          <span className="font-semibold">{count}</span>
                        </div>
                      ))}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ticket Type Breakdown */}
      {ticketTypes.length > 0 ? (
        <div className="mb-6">
          <div className="bg-gradient-to-r from-purple-100 to-indigo-100 rounded-lg shadow p-4">
            <div className="flex items-center gap-2 mb-4">
              <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
              <h3 className="text-lg font-semibold text-purple-800">Ticket Type Breakdown</h3>
              <svg className="w-4 h-4 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Detailed breakdown of each ticket type with remaining quantities and sales status">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ticketTypes.map((ticketType) => {
                const soldQuantity = ticketType.soldQuantity ?? 0;
                const availableQuantity = ticketType.availableQuantity ?? 0;
                // availableQuantity is the total inventory. An empty remaining count means it was never
                // computed (or was wiped by an old update), not sold out: derive it from total - sold.
                const remainingQuantity =
                  ticketType.remainingQuantity ?? Math.max(0, availableQuantity - soldQuantity);
                const totalQuantity = availableQuantity > 0 ? availableQuantity : remainingQuantity + soldQuantity;
                const soldPercentage = totalQuantity > 0 ? (soldQuantity / totalQuantity) * 100 : 0;

                // Determine status color and text
                let statusColor = 'text-green-600';
                let statusText = 'Available';
                let bgColor = 'bg-green-50';
                let borderColor = 'border-green-200';

                if (remainingQuantity === 0) {
                  statusColor = 'text-red-600';
                  statusText = 'Sold Out';
                  bgColor = 'bg-red-50';
                  borderColor = 'border-red-200';
                } else if (remainingQuantity <= Math.ceil(totalQuantity * 0.1)) {
                  statusColor = 'text-orange-600';
                  statusText = 'Low Stock';
                  bgColor = 'bg-orange-50';
                  borderColor = 'border-orange-200';
                } else if (remainingQuantity <= Math.ceil(totalQuantity * 0.25)) {
                  statusColor = 'text-yellow-600';
                  statusText = 'Limited';
                  bgColor = 'bg-yellow-50';
                  borderColor = 'border-yellow-200';
                }

                return (
                  <div key={ticketType.id} className={`${bgColor} ${borderColor} border rounded-lg p-4 hover:shadow-md transition-shadow`}>
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-800 text-sm mb-1">{ticketType.name}</h4>
                        <p className="text-xs text-gray-600 mb-2">{ticketType.description || 'No description'}</p>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-lg font-bold text-purple-700">${ticketType.price.toFixed(2)}</span>
                          <span className={`text-xs font-medium px-2 py-1 rounded-full ${bgColor} ${statusColor} border ${borderColor}`}>
                            {statusText}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Code:</span>
                        <span className="font-mono font-medium text-gray-800">{ticketType.code}</span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-600">Total Quantity:</span>
                        <span className="font-semibold text-gray-800">
                          {totalQuantity > 0 ? totalQuantity : 'N/A'}
                        </span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-600">Sold:</span>
                        <span className="font-semibold text-green-700">{soldQuantity}</span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-600">Remaining:</span>
                        <span className={`font-semibold ${remainingQuantity === 0 ? 'text-red-600' : remainingQuantity <= Math.ceil(totalQuantity * 0.1) ? 'text-orange-600' : 'text-blue-600'}`}>
                          {remainingQuantity}
                        </span>
                      </div>

                      {ticketType.minQuantityPerOrder && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Min per Order:</span>
                          <span className="font-medium text-gray-800">{ticketType.minQuantityPerOrder}</span>
                        </div>
                      )}

                      <div className="flex justify-between">
                        <span className="text-gray-600">Max per Order:</span>
                        <span className="font-medium text-gray-800">{ticketType.maxQuantityPerOrder ?? 0}</span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-600">Service Fee:</span>
                        <span className="font-medium text-gray-800">
                          ${(ticketType.serviceFee ?? 0).toFixed(2)}
                          {ticketType.isServiceFeeIncluded && <span className="text-green-600 ml-1">(Included)</span>}
                        </span>
                      </div>
                    </div>

                    {/* Progress bar for sales */}
                    {totalQuantity > 0 ? (
                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-gray-600 mb-1">
                          <span>Sales Progress</span>
                          <span>{soldPercentage.toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-gradient-to-r from-green-500 to-blue-500 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(soldPercentage, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3">
                        <div className="text-xs text-gray-500 text-center py-2 bg-gray-100 rounded">
                          No inventory data available
                        </div>
                      </div>
                    )}

                    {/* Sale dates if available */}
                    {(ticketType.saleStartDate || ticketType.saleEndDate) && (
                      <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-600">
                        {ticketType.saleStartDate && (
                          <div className="mb-1">
                            <span className="font-medium">Sale Start:</span> {new Date(ticketType.saleStartDate).toLocaleDateString()}
                          </div>
                        )}
                        {ticketType.saleEndDate && (
                          <div>
                            <span className="font-medium">Sale End:</span> {new Date(ticketType.saleEndDate).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <BatchQrEmailSection eventId={Number(eventId)} />
      {eventRequiresStripeProvider(eventDetails?.paymentFlowMode) ? (
        <BatchRefundSection eventId={Number(eventId)} />
      ) : null}

      {/* Search Form */}
      <div className="bg-white shadow-md rounded-lg p-4 sm:p-6 mb-6">
        <form className="flex flex-col sm:flex-row flex-wrap gap-4 items-end" method="get">
          <input type="hidden" name="page" value="0" />
          <div className="flex-1 min-w-[220px]">
            <label htmlFor="q" className="block text-sm font-medium text-gray-700 mb-1">All fields</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                id="q"
                name="q"
                type="text"
                placeholder="Search email, name, phone, refs, comments, id…"
                defaultValue={q}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 pl-10 pr-10 py-3 text-base"
              />
              <ClearNativeFieldButton inputId="q" label="Clear all-fields search" />
            </div>
          </div>
          <div className="flex-1 min-w-[180px]">
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <input
                id="email"
                name="email"
                type="text"
                placeholder="Search by email"
                defaultValue={email}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 pl-10 pr-10 py-3 text-base"
              />
              <ClearNativeFieldButton inputId="email" label="Clear email search" />
            </div>
          </div>
          <div className="flex-1 min-w-[160px]">
            <label htmlFor="transactionId" className="block text-sm font-medium text-gray-700 mb-1">Transaction ID</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                </svg>
              </div>
              <input
                id="transactionId"
                name="transactionId"
                type="text"
                placeholder="Transaction ID"
                defaultValue={transactionId}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 pl-10 pr-4 py-3 text-base"
              />
            </div>
          </div>
          <div className="flex-1 min-w-[160px]">
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Search by name"
                defaultValue={name}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 pl-10 pr-10 py-3 text-base"
              />
              <ClearNativeFieldButton inputId="name" label="Clear name search" />
            </div>
          </div>
          <div className="flex-1 min-w-[140px]">
            <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              id="status"
              name="status"
              defaultValue={status}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base"
            >
              <option value="">All statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="REFUNDED">REFUNDED</option>
              <option value="TEST_DATA">TEST_DATA</option>
              <option value="DISPUTE">DISPUTE</option>
            </select>
          </div>
          <button
            type="submit"
            className="flex-shrink-0 h-14 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
            title="Search"
            aria-label="Search"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <span className="font-semibold text-teal-700 hidden sm:inline">Search</span>
          </button>
          <AdminLabeledIconButton label="Clear" intent="clear" href="?" />
        </form>
      </div>
      <div className="bg-white rounded-lg shadow p-4">
        <TicketsListToolbar
          eventId={Number(eventId)}
          tenantId={eventDetails?.tenantId}
          ticketTypes={ticketTypes}
          paymentReadiness={paymentReadiness}
          filters={{ email, transactionId, name, status, q }}
        />

        {error && (
          <div className="text-red-500 font-semibold mb-4">
            {error}
            {!hasTickets && (
              <span className="inline-block bg-blue-100 text-blue-800 px-2 py-1 rounded-md text-sm font-medium ml-2">[No tickets sold yet]</span>
            )}
          </div>
        )}
        {!error && statistics && statistics.totalTicketsSold > 0 && rows.length === 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
            <div className="flex items-start gap-2">
              <svg className="w-5 h-5 text-yellow-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <p className="text-yellow-800 font-semibold mb-1">Data Mismatch Detected</p>
                <p className="text-yellow-700 text-sm">
                  Statistics show <strong>{statistics.totalTicketsSold} ticket(s)</strong> sold, but the list query returned no results.
                  This may indicate a tenantId mismatch or the tickets may be associated with a different event/tenant.
                </p>
              </div>
            </div>
          </div>
        )}

        <TicketTableClient
          rows={rows}
          eventId={eventId}
          timezone={eventDetails?.timezone}
          paymentFlowMode={eventDetails?.paymentFlowMode}
          manualPaymentEnabled={eventDetails?.manualPaymentEnabled}
          isPlatformSuperAdmin={isPlatformSuperAdmin}
        />
        {/* Pagination Controls - Always visible, matching admin page style */}
        <div className="mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
            {/* Previous Button */}
            {hasPrevPage ? (
            <Link
                href={`?${buildQueryString({ ...sp, page: prevPage })}`}
                className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
                title="Previous Page"
                aria-label="Previous Page"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Previous</span>
            </Link>
            ) : (
              <button
                disabled
                className="px-5 py-2.5 bg-blue-100 border-2 border-blue-300 text-blue-500 font-semibold rounded-lg shadow-sm flex items-center justify-center gap-2 transition-all duration-300 disabled:cursor-not-allowed w-full sm:w-auto min-h-11"
                title="Previous Page"
                aria-label="Previous Page"
                type="button"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Previous</span>
              </button>
            )}

            {/* Page Info */}
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
              <span className="text-sm font-bold text-blue-700">
                Page <span className="text-blue-600">{currentPage}</span> of <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>

            {/* Next Button */}
            {hasNextPage ? (
            <Link
                href={`?${buildQueryString({ ...sp, page: nextPage })}`}
                className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
                title="Next Page"
                aria-label="Next Page"
              >
                <span>Next</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
            </Link>
            ) : (
              <button
                disabled
                className="px-5 py-2.5 bg-blue-100 border-2 border-blue-300 text-blue-500 font-semibold rounded-lg shadow-sm flex items-center justify-center gap-2 transition-all duration-300 disabled:cursor-not-allowed w-full sm:w-auto min-h-11"
                title="Next Page"
                aria-label="Next Page"
                type="button"
              >
                <span>Next</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}
          </div>

          {/* Item Count Text */}
          <div className="text-center mt-3">
            {totalCount > 0 ? (
              <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                <span className="text-sm text-gray-700">
                  Showing <span className="font-bold text-blue-600">{startItemControl}</span> to <span className="font-bold text-blue-600">{endItemControl}</span> of <span className="font-bold text-blue-600">{totalCount}</span> tickets
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-sm font-medium text-orange-700">No tickets found</span>
                <span className="text-sm text-orange-600">[No tickets match your criteria]</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminPageShell>
  );
}
