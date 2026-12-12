"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import DateRangeSelector, { DateRange } from '@/components/admin/DateRangeSelector';
import EventSearchSelector from '@/components/admin/EventSearchSelector';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import {
  fetchCheckInHistoryServer,
  fetchCheckInAnalyticsServer,
  type CheckInAnalytics,
} from './ApiServerActions';
import type { EventTicketTransactionDTO } from '@/types';
import { FaCheckCircle, FaUsers, FaChartLine, FaSpinner, FaDownload, FaSearch } from 'react-icons/fa';

const FETCH_TIMEOUT_MS = 120000;

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${label} timed out. Please try again or select a workspace tenant.`));
    }, FETCH_TIMEOUT_MS);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  }) as Promise<T>;
}

interface CheckInAnalyticsClientProps {
  initialEventId?: string;
  initialStartDate?: string;
  initialEndDate?: string;
  initialAnalytics?: CheckInAnalytics | null;
  initialError?: string | null;
}

export default function CheckInAnalyticsClient({
  initialEventId = '',
  initialStartDate = '',
  initialEndDate = '',
  initialAnalytics = null,
  initialError = null,
}: CheckInAnalyticsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlEventId = searchParams.get('eventId') || '';
  const urlStartDate = searchParams.get('startDate') || '';
  const urlEndDate = searchParams.get('endDate') || '';

  const [eventId, setEventId] = useState(initialEventId || urlEventId);
  const [dateRange, setDateRange] = useState<DateRange>({
    startDate: initialStartDate || urlStartDate || null,
    endDate: initialEndDate || urlEndDate || null,
  });
  const [analytics, setAnalytics] = useState<CheckInAnalytics | null>(initialAnalytics);
  const [history, setHistory] = useState<EventTicketTransactionDTO[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [page, setPage] = useState(0);
  const [pageSize] = useState(20);
  const [searchQuery, setSearchQuery] = useState('');

  const startDateStr = dateRange.startDate || '';
  const endDateStr = dateRange.endDate || '';
  const skipAnalyticsRefetchRef = useRef(
    Boolean(initialAnalytics || initialError) && Boolean(initialEventId || urlEventId)
  );

  useEffect(() => {
    if (urlEventId && urlEventId !== eventId) {
      setEventId(urlEventId);
      setAnalytics(initialAnalytics);
      setError(initialError);
      skipAnalyticsRefetchRef.current = Boolean(initialAnalytics || initialError);
    }
  }, [urlEventId, initialAnalytics, initialError, eventId]);

  useEffect(() => {
    if (!eventId) return;

    const shouldSkipAnalytics =
      skipAnalyticsRefetchRef.current &&
      analytics != null &&
      String(analytics.eventId) === String(eventId);

    if (shouldSkipAnalytics) {
      skipAnalyticsRefetchRef.current = false;
    } else {
      void loadAnalytics();
    }

    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- string deps stabilize dateRange object churn
  }, [eventId, startDateStr, endDateStr, page]);

  const loadAnalytics = async () => {
    if (!eventId) return;
    setAnalyticsLoading(true);
    setError(null);
    try {
      const data = await withTimeout(
        fetchCheckInAnalyticsServer(eventId),
        'Check-in analytics'
      );
      setAnalytics(data);
    } catch (err: any) {
      console.error('[CheckInAnalytics] loadAnalytics failed', err);
      setError(err.message || 'Failed to load analytics');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const loadHistory = async () => {
    if (!eventId) return;
    setHistoryLoading(true);
    setError(null);
    try {
      const result = await withTimeout(
        fetchCheckInHistoryServer({
          eventId,
          startDate: dateRange.startDate || undefined,
          endDate: dateRange.endDate || undefined,
          checkInStatus: 'CHECKED_IN',
          page,
          pageSize,
          sort: 'checkInTime,desc',
        }),
        'Check-in history'
      );
      setHistory(result.transactions);
      setTotalCount(result.totalCount);
    } catch (err: any) {
      console.error('[CheckInAnalytics] loadHistory failed', err);
      setError(err.message || 'Failed to load check-in history');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDateRangeChange = (range: DateRange) => {
    const nextStart = range.startDate || '';
    const nextEnd = range.endDate || '';
    if (nextStart === startDateStr && nextEnd === endDateStr) {
      return;
    }
    setDateRange(range);
    setPage(0);
    const params = new URLSearchParams(searchParams.toString());
    if (range.startDate) {
      params.set('startDate', range.startDate);
    } else {
      params.delete('startDate');
    }
    if (range.endDate) {
      params.set('endDate', range.endDate);
    } else {
      params.delete('endDate');
    }
    router.push(`/admin/check-in-analytics?${params.toString()}`);
  };

  const handleEventSelect = (selectedEventId: string) => {
    setEventId(selectedEventId);
    setPage(0);
    setAnalytics(null);
    skipAnalyticsRefetchRef.current = false;
    const params = new URLSearchParams(searchParams.toString());
    if (selectedEventId) {
      params.set('eventId', selectedEventId);
    } else {
      params.delete('eventId');
    }
    router.push(`/admin/check-in-analytics?${params.toString()}`);
  };

  const handleExportCSV = () => {
    if (!history.length) return;

    const headers = [
      'Transaction ID',
      'Name',
      'Email',
      'Quantity',
      'Check-In Time',
      'Guests Checked In',
    ];
    const rows = history.map((t) => [
      t.id?.toString() || '',
      `${t.firstName || ''} ${t.lastName || ''}`.trim(),
      t.email || '',
      t.quantity?.toString() || '0',
      t.checkInTime ? new Date(t.checkInTime).toLocaleString() : '',
      t.numberOfGuestsCheckedIn?.toString() || '0',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `check-in-history-${eventId || 'all'}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredHistory = searchQuery
    ? history.filter((t) => {
        const searchLower = searchQuery.toLowerCase();
        return (
          t.email?.toLowerCase().includes(searchLower) ||
          t.firstName?.toLowerCase().includes(searchLower) ||
          t.lastName?.toLowerCase().includes(searchLower) ||
          t.id?.toString().includes(searchQuery)
        );
      })
    : history;

  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const displayPage = page + 1;
  const startItem = totalCount > 0 ? page * pageSize + 1 : 0;
  const endItem = Math.min((page + 1) * pageSize, totalCount);
  const isPrevDisabled = page === 0 || historyLoading;
  const isNextDisabled = page >= totalPages - 1 || historyLoading || totalCount === 0;

  const thClass =
    'px-4 sm:px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300 last:border-r-0 whitespace-nowrap';
  const tdClass =
    'px-4 sm:px-6 py-4 text-sm text-gray-900 border-r border-gray-200 last:border-r-0 align-middle';

  return (
    <div className="space-y-6">
      <EventSearchSelector onEventSelect={handleEventSelect} selectedEventId={eventId} />

      {eventId && (
        <DateRangeSelector onRangeChange={handleDateRangeChange} defaultRange={dateRange} />
      )}

      {analyticsLoading && !analytics && (
        <div className="flex items-center justify-center py-8">
          <FaSpinner className="w-8 h-8 text-blue-500 animate-spin" />
          <span className="ml-3 text-gray-600">Loading analytics...</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
          <p className="text-red-700 font-semibold">Error: {error}</p>
        </div>
      )}

      {analytics && (
        <>
          {analyticsLoading && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <FaSpinner className="w-4 h-4 text-blue-500 animate-spin" />
              Refreshing analytics…
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-blue-600 text-sm font-medium">Total Tickets</p>
                  <p className="text-3xl font-bold text-blue-900 mt-2">{analytics.totalTickets}</p>
                </div>
                <FaUsers className="w-10 h-10 text-blue-500" />
              </div>
            </div>

            <div className="bg-green-50 border-2 border-green-200 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-green-600 text-sm font-medium">Checked In</p>
                  <p className="text-3xl font-bold text-green-900 mt-2">{analytics.checkedInCount}</p>
                </div>
                <FaCheckCircle className="w-10 h-10 text-green-500" />
              </div>
            </div>

            <div className="bg-purple-50 border-2 border-purple-200 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-purple-600 text-sm font-medium">Check-In Rate</p>
                  <p className="text-3xl font-bold text-purple-900 mt-2">
                    {analytics.checkInPercentage.toFixed(1)}%
                  </p>
                </div>
                <FaChartLine className="w-10 h-10 text-purple-500" />
              </div>
            </div>

            <div className="bg-teal-50 border-2 border-teal-200 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-teal-600 text-sm font-medium">Total Guests</p>
                  <p className="text-3xl font-bold text-teal-900 mt-2">
                    {analytics.totalGuestsCheckedIn}
                  </p>
                </div>
                <FaUsers className="w-10 h-10 text-teal-500" />
              </div>
            </div>
          </div>

          {analytics.checkInsByHour.length > 0 && (
            <div className="bg-white border-2 border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Check-Ins by Hour</h3>
              <div className="space-y-2">
                {analytics.checkInsByHour.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-4">
                    <div className="w-24 text-sm text-gray-600">{item.hour}</div>
                    <div className="flex-1 bg-gray-200 rounded-full h-6 relative overflow-hidden">
                      <div
                        className="bg-blue-500 h-full rounded-full flex items-center justify-end pr-2"
                        style={{
                          width: `${
                            (item.count /
                              Math.max(...analytics.checkInsByHour.map((i) => i.count))) *
                            100
                          }%`,
                        }}
                      >
                        <span className="text-xs font-semibold text-white">{item.count}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {eventId && (
        <div className="bg-white border-2 border-gray-200 rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Check-In History</h3>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-500 h-5 w-5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, email, or ID..."
                  className="pl-12 pr-10 py-3 border-2 border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 w-full sm:w-64 text-base transition-all"
                />
                {searchQuery ? (
                  <SearchFieldClearButton
                    label="Clear check-in search"
                    onClear={() => setSearchQuery('')}
                  />
                ) : null}
              </div>
              {history.length > 0 && (
                <button
                  onClick={handleExportCSV}
                  className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
                  title="Export to CSV"
                  aria-label="Export to CSV"
                  type="button"
                >
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                    <FaDownload className="w-6 h-6 text-green-600" />
                  </div>
                  <span className="font-semibold text-green-700">Export CSV</span>
                </button>
              )}
            </div>
          </div>

          {historyLoading && filteredHistory.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-gray-600 gap-2">
              <FaSpinner className="w-5 h-5 text-blue-500 animate-spin" />
              Loading check-in history...
            </div>
          ) : (
            <>
              {filteredHistory.length > 0 ? (
                <AdminMobileCardList>
                  {filteredHistory.map((transaction) => {
                    const fullName =
                      `${transaction.firstName || ''} ${transaction.lastName || ''}`.trim() || '—';
                    return (
                      <article
                        key={transaction.id}
                        className="rounded-xl border-2 border-teal-200 bg-white shadow-sm p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                          <div className="min-w-0 flex-1">
                            <h3 className="text-base font-bold text-gray-900 break-words">
                              {fullName}
                            </h3>
                            <p className="text-sm text-gray-500 break-all">
                              {transaction.email || '—'}
                            </p>
                          </div>
                          <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-teal-50 text-teal-800 shrink-0 font-mono">
                            #{transaction.id}
                          </span>
                        </div>
                        <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700">
                          <div>
                            <dt className="text-xs font-semibold text-teal-800 uppercase">
                              Quantity
                            </dt>
                            <dd>{transaction.quantity || 0}</dd>
                          </div>
                          <div>
                            <dt className="text-xs font-semibold text-teal-800 uppercase">
                              Guests in
                            </dt>
                            <dd>{transaction.numberOfGuestsCheckedIn || 0}</dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="text-xs font-semibold text-teal-800 uppercase">
                              Check-in time
                            </dt>
                            <dd>
                              {transaction.checkInTime
                                ? new Date(transaction.checkInTime).toLocaleString()
                                : '—'}
                            </dd>
                          </div>
                        </dl>
                      </article>
                    );
                  })}
                </AdminMobileCardList>
              ) : (
                <div className="md:hidden rounded-xl border-2 border-orange-200 bg-orange-50 p-6 text-center text-sm text-orange-800">
                  No check-ins found for this event.
                </div>
              )}

              <div className="hidden md:block w-full bg-white shadow-md rounded-lg overflow-hidden border border-gray-300">
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-full table-auto divide-y divide-gray-300">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className={thClass}>Transaction ID</th>
                        <th className={thClass}>Name</th>
                        <th className={thClass}>Email</th>
                        <th className={thClass}>Quantity</th>
                        <th className={thClass}>Check-In Time</th>
                        <th className={thClass}>Guests Checked In</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-300">
                      {filteredHistory.length > 0 ? (
                        filteredHistory.map((transaction, index) => (
                          <tr
                            key={transaction.id}
                            className={`${
                              index % 2 === 0 ? 'bg-white' : 'bg-blue-50'
                            } hover:bg-yellow-100 transition-colors border-b border-gray-300`}
                          >
                            <td className={`${tdClass} font-medium whitespace-nowrap`}>
                              {transaction.id}
                            </td>
                            <td className={tdClass}>
                              {`${transaction.firstName || ''} ${transaction.lastName || ''}`.trim() ||
                                '—'}
                            </td>
                            <td className={tdClass}>{transaction.email || '—'}</td>
                            <td className={tdClass}>{transaction.quantity || 0}</td>
                            <td className={`${tdClass} whitespace-nowrap`}>
                              {transaction.checkInTime
                                ? new Date(transaction.checkInTime).toLocaleString()
                                : '—'}
                            </td>
                            <td className={tdClass}>
                              {transaction.numberOfGuestsCheckedIn || 0}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr className="bg-blue-50 border-b border-gray-300">
                          <td colSpan={6} className="px-4 sm:px-6 py-8 text-center text-gray-500">
                            No check-ins found for this event.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pagination footer — always visible */}
              <div className="mt-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
                  <button
                    onClick={() => setPage(Math.max(0, page - 1))}
                    disabled={isPrevDisabled}
                    className="w-full sm:w-auto justify-center h-14 sm:h-16 px-6 sm:px-8 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-base sm:text-lg rounded-xl shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-3 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
                    title="Previous Page"
                    aria-label="Previous Page"
                    type="button"
                  >
                    <div className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-blue-200 flex items-center justify-center">
                      <svg
                        className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2.5}
                          d="M15 19l-7-7 7-7"
                        />
                      </svg>
                    </div>
                    <span>Previous</span>
                  </button>

                  <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
                    <span className="text-sm font-bold text-blue-700">
                      Page <span className="text-blue-600">{displayPage}</span> of{' '}
                      <span className="text-blue-600">{totalPages}</span>
                    </span>
                  </div>

                  <button
                    onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                    disabled={isNextDisabled}
                    className="w-full sm:w-auto justify-center h-14 sm:h-16 px-6 sm:px-8 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-base sm:text-lg rounded-xl shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-3 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
                    title="Next Page"
                    aria-label="Next Page"
                    type="button"
                  >
                    <span>Next</span>
                    <div className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-blue-200 flex items-center justify-center">
                      <svg
                        className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2.5}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </div>
                  </button>
                </div>

                <div className="text-center mt-3">
                  {totalCount > 0 ? (
                    <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                      <span className="text-sm text-gray-700">
                        Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                        <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                        <span className="font-bold text-blue-600">{totalCount}</span> check-ins
                      </span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                      <svg
                        className="w-5 h-5 text-orange-500"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span className="text-sm font-medium text-orange-700">No check-ins found</span>
                      <span className="text-sm text-orange-600">
                        [No check-ins match your criteria]
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {!eventId && (
        <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-2">Getting Started</h3>
          <p className="text-blue-700 text-sm">
            Enter an Event ID above to view check-in analytics and history. You can filter by date
            range and export the data to CSV.
          </p>
        </div>
      )}
    </div>
  );
}
