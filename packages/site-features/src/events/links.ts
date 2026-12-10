/**
 * Readable event links: /events/<slug> (e.g. /events/new-years-eve-2026) instead of /events/<id>.
 *
 * event_details.slug is unique per tenant and filled by the backend from the title when an admin
 * leaves it blank. Numeric params are still event ids, so old /events/86 links keep working.
 * Safe to import from server and client components (no hooks here).
 */
export interface EventLinkTarget {
  id?: number | string | null;
  slug?: string | null;
}

/** True when an /events/[id] route param is a numeric event id rather than a slug. */
export function isEventIdParam(value: string | null | undefined): boolean {
  return !!value && /^\d+$/.test(value);
}

/** Public path of an event's detail page, preferring the readable slug. Use it for share buttons and links. */
export function eventPath(event: EventLinkTarget | null | undefined): string {
  if (!event) return '/events';
  const slug = typeof event.slug === 'string' ? event.slug.trim() : '';
  if (slug) return `/events/${encodeURIComponent(slug)}`;
  if (event.id != null && String(event.id) !== '') return `/events/${event.id}`;
  return '/events';
}
