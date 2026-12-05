import { getList, type SfBackend } from '../core/backend';
import { loadFocusGroupBySlug, loadLinkedEvents } from '../focus-groups/data';
import type { CalendarEventDTO } from './types';

/**
 * Active events that overlap [start, end] (inclusive, YYYY-MM-DD): startDate <= end AND endDate >= start,
 * so a multi-month event (Aug 29 to Sep 27) shows in both months. With a focus group slug, only that
 * group's events (linked through event_focus_groups).
 */
export async function loadCalendarEvents(
  backend: SfBackend,
  start: string,
  end: string,
  opts: { focusGroupSlug?: string } = {},
): Promise<CalendarEventDTO[]> {
  let ids: number[] | undefined;
  if (opts.focusGroupSlug) {
    const group = await loadFocusGroupBySlug(backend, opts.focusGroupSlug);
    if (!group?.id) return [];
    ids = Array.from(new Set((await loadLinkedEvents(backend, group.id)).map((l) => Number(l.eventId ?? l.event_id ?? l.event?.id) || 0).filter(Boolean)));
    if (ids.length === 0) return [];
  }
  const { items } = await getList<CalendarEventDTO>(backend, '/api/event-details', {
    'startDate.lessThanOrEqual': end,
    'endDate.greaterThanOrEqual': start,
    'isActive.equals': true,
    'id.in': ids ? ids.join(',') : undefined,
    sort: 'startDate,asc',
    page: 0,
    size: 200,
  });
  return items;
}

/** First and last day of a month as YYYY-MM-DD (month is 1-12). */
export function monthRange(year: number, month: number): { start: string; end: string } {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10),
    end: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
  };
}

export async function loadCalendarMonth(backend: SfBackend, year: number, month: number, focusGroupSlug?: string) {
  const { start, end } = monthRange(year, month);
  return loadCalendarEvents(backend, start, end, { focusGroupSlug });
}
