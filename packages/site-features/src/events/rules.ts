/**
 * Public events list rules, shared by every satellite so "upcoming" and "past" mean the same thing
 * everywhere. Pure functions: safe in client and server code.
 */

export const DEFAULT_EVENTS_TIMEZONE = 'America/New_York';

/** Today's date (YYYY-MM-DD) in the site's time zone, not UTC, so the lists do not switch days early in the evening. */
export function todayInTimezone(timeZone: string = DEFAULT_EVENTS_TIMEZONE, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export type EventListView = 'upcoming' | 'past';

export interface EventListFilterInput {
  view: EventListView;
  /** YYYY-MM-DD; defaults to todayInTimezone(). */
  today?: string;
  /** Optional search range (YYYY-MM-DD). When set, events overlapping the range are listed and `view` only sets the sort. */
  dateFrom?: string | null;
  dateTo?: string | null;
}

/**
 * Backend filters for /api/event-details lists.
 * - upcoming: active events that have not ended yet (endDate >= today), soonest first. Includes events already in progress.
 * - past: active events that ended before today (endDate < today), newest first.
 * - with a date range: events that overlap it (startDate <= to, endDate >= from).
 * The site still adds tenantId (its proxy or SfBackend does).
 */
export function eventListFilters({ view, today, dateFrom, dateTo }: EventListFilterInput): Record<string, string> {
  const day = today || todayInTimezone();
  const params: Record<string, string> = {
    'isActive.equals': 'true',
    sort: view === 'past' ? 'startDate,desc' : 'startDate,asc',
  };
  if (dateFrom || dateTo) {
    if (dateFrom) params['endDate.greaterThanOrEqual'] = dateFrom;
    if (dateTo) params['startDate.lessThanOrEqual'] = dateTo;
  } else if (view === 'past') {
    params['endDate.lessThan'] = day;
  } else {
    params['endDate.greaterThanOrEqual'] = day;
  }
  return params;
}

/** True while the event has not ended (same rule as the upcoming list). */
export function isUpcomingEvent(event: { startDate?: string | null; endDate?: string | null }, today: string = todayInTimezone()): boolean {
  const end = (event.endDate || event.startDate || '').slice(0, 10);
  return Boolean(end) && end >= today;
}
