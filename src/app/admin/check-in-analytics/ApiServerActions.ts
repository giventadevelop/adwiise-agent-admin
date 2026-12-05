"use server";
import { getApiBaseUrl } from '@/lib/env';

import {
  headersForAdminTenantScope,
  resolveAdminTenantFilterForRequest,
} from '@/app/admin/adminAccessServer';
import { fetchEventDetailsServer } from '@/app/admin/ApiServerActions';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type { EventTicketTransactionDTO } from '@/types';

function requireApiBaseUrl(): string {
  return getApiBaseUrl();
}

/**
 * Resolve tenant query + X-Tenant-ID for check-in analytics.
 * When workspace is "all tenants" and eventId is known, scope to the event's tenantId
 * so hub door staff get fast, correct results without picking a workspace first.
 */
async function resolveCheckInScope(eventId?: string): Promise<{
  applyTenantFilter: (params: URLSearchParams) => void;
  headers: Record<string, string>;
}> {
  const resolved = await resolveAdminTenantFilterForRequest();

  if (resolved.kind === 'equals') {
    return {
      applyTenantFilter: (params) => {
        params.set('tenantId.equals', resolved.tenantId);
      },
      headers: { 'X-Tenant-ID': resolved.tenantId },
    };
  }

  if (resolved.kind === 'in') {
    return {
      applyTenantFilter: (params) => {
        if (resolved.tenantIds.length > 0) {
          params.set('tenantId.in', resolved.tenantIds.join(','));
        } else {
          params.set('tenantId.equals', '__unauthorized__');
        }
      },
      headers: await headersForAdminTenantScope(),
    };
  }

  // kind === 'all' — prefer event tenant when eventId is present
  let eventTenant: string | undefined;
  if (eventId) {
    const eventIdNum = parseInt(eventId, 10);
    if (!Number.isNaN(eventIdNum)) {
      try {
        const event = await fetchEventDetailsServer(eventIdNum);
        eventTenant = event?.tenantId?.trim() || undefined;
      } catch (err) {
        console.warn('[check-in-analytics] Could not resolve event tenantId', {
          eventId,
          err,
        });
      }
    }
  }

  if (eventTenant) {
    return {
      applyTenantFilter: (params) => {
        params.set('tenantId.equals', eventTenant!);
      },
      headers: { 'X-Tenant-ID': eventTenant },
    };
  }

  return {
    applyTenantFilter: () => {
      /* unscoped all-tenants fallback */
    },
    headers: await headersForAdminTenantScope(),
  };
}

export interface CheckInHistoryOptions {
  eventId?: string;
  startDate?: string;
  endDate?: string;
  checkInStatus?: 'CHECKED_IN' | 'NOT_CHECKED_IN';
  page?: number;
  pageSize?: number;
  sort?: string; // e.g., "checkInTime,desc"
}

export interface CheckInHistoryResponse {
  transactions: EventTicketTransactionDTO[];
  totalCount: number;
}

/**
 * Fetch check-in history with pagination and filtering
 */
export async function fetchCheckInHistoryServer(
  options: CheckInHistoryOptions = {}
): Promise<CheckInHistoryResponse> {
  const params = new URLSearchParams();

  if (options.eventId) {
    params.append('eventId.equals', options.eventId);
  }

  if (options.checkInStatus) {
    params.append('checkInStatus.equals', options.checkInStatus);
  }

  if (options.startDate) {
    params.append('checkInTime.greaterThanOrEqual', options.startDate);
  }

  if (options.endDate) {
    params.append('checkInTime.lessThanOrEqual', options.endDate);
  }

  const page = options.page ?? 0;
  const pageSize = options.pageSize ?? 20;
  params.append('page', page.toString());
  params.append('size', pageSize.toString());

  if (options.sort) {
    params.append('sort', options.sort);
  } else {
    params.append('sort', 'checkInTime,desc');
  }

  const scope = await resolveCheckInScope(options.eventId);
  scope.applyTenantFilter(params);

  const url = `${requireApiBaseUrl()}/api/event-ticket-transactions?${params.toString()}`;
  const response = await fetchWithJwtRetry(url, {
    cache: 'no-store',
    headers: scope.headers,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch check-in history: ${response.status} ${response.statusText}`);
  }

  const transactions = await response.json();
  const totalCount = parseInt(response.headers.get('x-total-count') || '0', 10);

  return {
    transactions: Array.isArray(transactions) ? transactions : [],
    totalCount,
  };
}

export interface CheckInAnalytics {
  eventId?: number;
  totalTickets: number;
  checkedInCount: number;
  totalGuestsCheckedIn: number;
  checkInPercentage: number;
  checkInsByHour: Array<{ hour: string; count: number }>;
  checkInsByTicketType: Array<{ ticketTypeName: string; checkedIn: number; total: number }>;
}

/**
 * Fetch check-in analytics for an event
 */
export async function fetchCheckInAnalyticsServer(
  eventId: string
): Promise<CheckInAnalytics> {
  const scope = await resolveCheckInScope(eventId);

  const allParams = new URLSearchParams({
    'eventId.equals': eventId,
    size: '1000',
  });
  scope.applyTenantFilter(allParams);

  const allUrl = `${requireApiBaseUrl()}/api/event-ticket-transactions?${allParams.toString()}`;
  const allResponse = await fetchWithJwtRetry(allUrl, {
    cache: 'no-store',
    headers: scope.headers,
  });

  if (!allResponse.ok) {
    throw new Error(`Failed to fetch check-in analytics: ${allResponse.status} ${allResponse.statusText}`);
  }

  const allTransactions: EventTicketTransactionDTO[] = await allResponse.json();
  const transactions = Array.isArray(allTransactions) ? allTransactions : [];

  const checkedInParams = new URLSearchParams({
    'eventId.equals': eventId,
    'checkInStatus.equals': 'CHECKED_IN',
    size: '1000',
  });
  scope.applyTenantFilter(checkedInParams);

  const checkedInUrl = `${requireApiBaseUrl()}/api/event-ticket-transactions?${checkedInParams.toString()}`;
  const checkedInResponse = await fetchWithJwtRetry(checkedInUrl, {
    cache: 'no-store',
    headers: scope.headers,
  });

  if (!checkedInResponse.ok) {
    throw new Error(`Failed to fetch checked-in transactions: ${checkedInResponse.status}`);
  }

  const checkedInTransactions: EventTicketTransactionDTO[] = await checkedInResponse.json();
  const checkedIn = Array.isArray(checkedInTransactions) ? checkedInTransactions : [];

  const totalTickets = transactions.reduce((sum, t) => sum + (t.quantity || 0), 0);
  const checkedInCount = checkedIn.length;
  const totalGuestsCheckedIn = checkedIn.reduce(
    (sum, t) => sum + (t.numberOfGuestsCheckedIn || 0),
    0
  );

  const checkInsByHourMap: Record<string, number> = {};
  checkedIn.forEach((t) => {
    if (t.checkInTime) {
      const date = new Date(t.checkInTime);
      const hour = date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      checkInsByHourMap[hour] = (checkInsByHourMap[hour] || 0) + 1;
    }
  });

  const checkInsByHour = Object.entries(checkInsByHourMap)
    .map(([hour, count]) => ({ hour, count }))
    .sort((a, b) => a.hour.localeCompare(b.hour));

  const checkInsByTicketType: Array<{
    ticketTypeName: string;
    checkedIn: number;
    total: number;
  }> = [];

  return {
    eventId: parseInt(eventId, 10),
    totalTickets,
    checkedInCount,
    totalGuestsCheckedIn,
    checkInPercentage: totalTickets > 0 ? (checkedInCount / totalTickets) * 100 : 0,
    checkInsByHour,
    checkInsByTicketType,
  };
}
