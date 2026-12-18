import { getAppUrl } from '@/lib/env';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import { EventTicketTransactionDTO, EventTicketTransactionStatisticsDTO, EventDetailsDTO, EventTicketTypeDTO } from '@/types';
import { FaSearch, FaTicketAlt, FaEnvelope, FaUser, FaHashtag, FaCalendarAlt, FaChevronLeft, FaChevronRight, FaUsers, FaPhotoVideo, FaTags, FaPercent, FaHome, FaInfoCircle } from 'react-icons/fa';
import Link from 'next/link';
import TicketTableClient from './TicketTableClient';
import { ClearNativeFieldButton } from '@/components/admin/SearchFieldClearButton';
import { fetchEventDetailsServer } from '@/app/admin/ApiServerActions';
import { formatInTimeZone } from 'date-fns-tz';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

interface SearchParams {
  page?: string;
  pageSize?: string;
  email?: string;
  transactionId?: string;
  name?: string;
  q?: string;
  search?: string;
  status?: string;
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

async function fetchTicketsPage(
  eventId: string,
  page: number,
  pageSize: number,
  extra: Record<string, any>
) {
  const baseUrl = getAppUrl();
  const query: Record<string, any> = {
    'eventId.equals': eventId,
    sort: 'createdAt,desc',
    page,
    size: pageSize,
    ...extra,
  };
  const qs = buildQueryString(query);
  const res = await fetch(`${baseUrl}/api/proxy/event-ticket-transactions?${qs}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch tickets');
  const rows = await res.json();
  const totalCount = parseInt(res.headers.get('x-total-count') || '0', 10);
  const sortedRows = Array.isArray(rows)
    ? rows.sort((a: any, b: any) => {
        const dateA = new Date(a.createdAt || 0);
        const dateB = new Date(b.createdAt || 0);
        return dateB.getTime() - dateA.getTime();
      })
    : [];
  return { rows: sortedRows, totalCount };
}

async function fetchTickets(eventId: string, searchParams: SearchParams) {
  const page = Math.max(0, parseInt(searchParams.page || '0', 10));
  const pageSize = parseInt(searchParams.pageSize || PAGE_SIZE.toString(), 10);
  const extra: Record<string, any> = {};
  if (searchParams.email) extra['email.contains'] = searchParams.email;
  if (searchParams.transactionId) extra['id.equals'] = searchParams.transactionId;
  if (searchParams.status) extra['status.equals'] = searchParams.status;

  const allFieldsQuery = (searchParams.q || searchParams.search || '').trim();
  if (allFieldsQuery) {
    extra['search.contains'] = allFieldsQuery;
  }

  // Name without All-fields: merge firstName + lastName like main tickets list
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
    return {
      rows: merged,
      totalCount: Math.max(byFirst.totalCount, byLast.totalCount, merged.length),
    };
  }

  return fetchTicketsPage(eventId, page, pageSize, extra);
}

async function fetchStatistics(eventId: string): Promise<EventTicketTransactionStatisticsDTO | null> {
  const baseUrl = getAppUrl();
  const res = await fetch(`${baseUrl}/api/proxy/event-ticket-transactions/statistics/${eventId}`, { cache: 'no-store' });
  if (!res.ok) return null;
  return res.json();
}

async function fetchTicketTypes(eventId: string): Promise<EventTicketTypeDTO[]> {
  const baseUrl = getAppUrl();
  const res = await fetch(`${baseUrl}/api/proxy/event-ticket-types?eventId.equals=${eventId}`, { cache: 'no-store' });
  if (!res.ok) return [];
  return res.json();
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
  const q = (sp.q || sp.search || '').trim();
  const status = (sp.status || '').trim();

  let rows: EventTicketTransactionDTO[] = [];
  let totalCount = 0;
  let error: string | null = null;
  let statistics: EventTicketTransactionStatisticsDTO | null = null;
  let eventDetails: EventDetailsDTO | null = null;
  let ticketTypes: EventTicketTypeDTO[] = [];
  try {
    const result = await fetchTickets(eventId, {
      page: page.toString(),
      pageSize: pageSize.toString(),
      email,
      transactionId,
      name,
      q,
      status,
    });
    rows = Array.isArray(result.rows) ? result.rows : [];
    totalCount = result.totalCount;
    statistics = await fetchStatistics(eventId);
    eventDetails = await fetchEventDetailsServer(Number(eventId));
    ticketTypes = await fetchTicketTypes(eventId);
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
    <AdminPageShell maxWidth="6xl" className="space-y-6">
      <AdminRecordTenantLabel />
      <AdminBreadcrumb
        accent="indigo-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Event Analytics', href: '/admin/events-analytics', tone: 'sky' },
          { label: eventDetails?.title || `Event #${eventId}`, href: `/admin/events/${eventId}/edit`, tone: 'violet' },
          { label: 'Tickets Sold', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        badges={[
          { label: 'Ticket Sales', tone: 'teal', uppercase: true },
          { label: `${totalCount} Transaction${totalCount === 1 ? '' : 's'}`, tone: 'emerald' },
        ]}
        title="Tickets Sold"
        description={eventDetails?.title ? `Ticket sales statistics, inventory breakdown, and transactions for ${eventDetails.title}` : 'Ticket sales and transactions for this event'}
        actions={<AdminBackButton href={`/admin/events/${eventId}/edit`} label="Back to Event" />}
      />

      {/* Concise Event Summary */}
      {eventDetails && (
        <AdminViewSectionCard
          title="Event Summary"
          subtitle={`Event ID: ${eventDetails.id}`}
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm text-gray-700">
            <div><span className="font-semibold text-gray-600">Event ID:</span> {eventDetails.id}</div>
            <div className="sm:col-span-2"><span className="font-semibold text-gray-600">Title:</span> {eventDetails.title}</div>
            <div><span className="font-semibold text-gray-600">Start Date:</span> {formatInTimeZone(eventDetails.startDate, eventDetails.timezone, 'EEEE, MMMM d, yyyy')}</div>
            <div><span className="font-semibold text-gray-600">End Date:</span> {formatInTimeZone(eventDetails.endDate || eventDetails.startDate, eventDetails.timezone, 'EEEE, MMMM d, yyyy')}</div>
            <div><span className="font-semibold text-gray-600">Time:</span> {eventDetails.startTime} {eventDetails.endTime ? `- ${eventDetails.endTime}` : ''} ({formatInTimeZone(eventDetails.startDate, eventDetails.timezone, 'zzz')})</div>
          </div>
        </AdminViewSectionCard>
      )}
      <EventSectionTiles eventId={eventId} current="tickets" showTickets showDiscounts  />

      {/* Statistics Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminViewStatTile
          label="Total Tickets Sold"
          value={statistics ? String(statistics.totalTicketsSold) : '--'}
          tone="bg-teal-50 border-teal-300 text-teal-950"
        />
        <AdminViewStatTile
          label="Number of Purchases"
          value={statistics ? String(statistics.totalPurchases ?? 0) : '--'}
          tone="bg-orange-50 border-orange-300 text-orange-950"
        />
        <AdminViewStatTile
          label="Total Amount"
          value={statistics ? `$${statistics.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '--'}
          tone="bg-blue-50 border-blue-300 text-blue-950"
        />
        <AdminViewStatTile
          label="Net Amount"
          value={statistics ? `$${statistics.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '--'}
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
      </div>

      {statistics && Object.keys(statistics.ticketsByStatus).length > 0 && (
        <AdminViewSectionCard
          title="Sales By Status"
          subtitle="Breakdown of tickets and amounts by transaction status"
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          }
        >
          <div className="flex flex-wrap gap-3 text-sm">
            {Object.entries(statistics.ticketsByStatus).map(([status, count]) => (
              <span key={status} className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-teal-900">
                <span className="font-semibold">{status}:</span> {count} ({statistics.amountByStatus[status] !== undefined ? `$${statistics.amountByStatus[status].toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '--'})
              </span>
            ))}
          </div>
        </AdminViewSectionCard>
      )}

      {/* Ticket Type Breakdown */}
      {ticketTypes.length > 0 ? (
        <AdminViewSectionCard
          title="Ticket Type Breakdown"
          subtitle="Detailed breakdown of each ticket type with remaining quantities and sales status"
          tone={ADMIN_VIEW_TONES.violet}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
          }
        >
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

                      {ticketType.maxQuantityPerOrder && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Max per Order:</span>
                          <span className="font-medium text-gray-800">{ticketType.maxQuantityPerOrder}</span>
                        </div>
                      )}

                      {ticketType.serviceFee && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Service Fee:</span>
                          <span className="font-medium text-gray-800">
                            ${ticketType.serviceFee.toFixed(2)}
                            {ticketType.isServiceFeeIncluded && <span className="text-green-600 ml-1">(Included)</span>}
                          </span>
                        </div>
                      )}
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
        </AdminViewSectionCard>
      ) : null}

      <AdminViewSectionCard
        title="Search & Filter Transactions"
        subtitle="Filter ticket transactions by email, name, transaction ID, or status"
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        }
      >
        <form className="flex flex-col sm:flex-row flex-wrap gap-4 items-end" method="get">
          <input type="hidden" name="page" value="0" />
          <div className="flex-1 min-w-[220px]">
            <label htmlFor="q" className="block text-sm font-medium text-gray-700 mb-1">All fields</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <FaSearch className="text-gray-400" />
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
            <label htmlFor="analytics-ticket-email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <FaEnvelope className="text-gray-400" />
              </div>
              <input
                id="analytics-ticket-email"
                name="email"
                type="text"
                placeholder="Search by email"
                defaultValue={email}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 pl-10 pr-10 py-3 text-base"
              />
              <ClearNativeFieldButton inputId="analytics-ticket-email" label="Clear email search" />
            </div>
          </div>
          <div className="flex-1 min-w-[160px]">
            <label htmlFor="transactionId" className="block text-sm font-medium text-gray-700 mb-1">Transaction ID</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <FaHashtag className="text-gray-400" />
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
            <label htmlFor="analytics-ticket-name" className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <FaUser className="text-gray-400" />
              </div>
              <input
                id="analytics-ticket-name"
                name="name"
                type="text"
                placeholder="Search by name"
                defaultValue={name}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 pl-10 pr-10 py-3 text-base"
              />
              <ClearNativeFieldButton inputId="analytics-ticket-name" label="Clear name search" />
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
              <FaSearch className="w-5 h-5 text-teal-600" />
            </div>
            <span className="font-semibold text-teal-700 hidden sm:inline">Search</span>
          </button>
          <AdminLabeledIconButton label="Clear" intent="clear" href="?" />
        </form>
      </AdminViewSectionCard>
      <AdminViewSectionCard
        title="Ticket Transactions"
        subtitle={`${totalCount} total ticket transaction${totalCount === 1 ? '' : 's'}`}
        tone={ADMIN_VIEW_TONES.emerald}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
          </svg>
        }
      >
        <div className="overflow-x-auto">
        {error && (
          <div className="text-red-500 font-semibold mb-4">
            {error}
            {!hasTickets && (
              <span className="inline-block bg-blue-100 text-blue-800 px-2 py-1 rounded-md text-sm font-medium ml-2">[No tickets sold yet]</span>
            )}
          </div>
        )}
        <div className="text-xs text-gray-500 mb-2 hidden md:block">Hover over the <b>ID</b> or <b>Name</b> columns to see full ticket details.</div>
        <TicketTableClient rows={rows} />
        {/* Pagination Controls */}
        <div className="mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
            <Link
              href={`?${buildQueryString({ ...sp, page: page - 1 })}`}
              className={`px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg shadow hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors w-full sm:w-auto min-h-11${!hasPrevPage ? ' pointer-events-none opacity-50' : ''}`}
              aria-disabled={!hasPrevPage}
              tabIndex={!hasPrevPage ? -1 : 0}
            >
              <FaChevronLeft /> Previous
            </Link>
            <div className="text-sm font-semibold text-gray-700 text-center">
              Page {currentPage} of {totalPages}
            </div>
            <Link
              href={`?${buildQueryString({ ...sp, page: page + 1 })}`}
              className={`px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg shadow hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors w-full sm:w-auto min-h-11${!hasNextPage ? ' pointer-events-none opacity-50' : ''}`}
              aria-disabled={!hasNextPage}
              tabIndex={!hasNextPage ? -1 : 0}
            >
              Next <FaChevronRight />
            </Link>
          </div>
          <div className="text-center text-sm text-gray-600 mt-2">
            {rows.length > 0 ? (
              <>Showing <span className="font-medium">{startItemControl}</span> to <span className="font-medium">{endItemControl}</span> of <span className="font-medium">{totalCount}</span> tickets</>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <span>No tickets found</span>
                <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-md text-sm font-medium">[No tickets sold yet]</span>
              </div>
            )}
          </div>
        </div>
        </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
