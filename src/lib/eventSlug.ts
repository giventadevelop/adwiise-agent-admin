/**
 * Readable share-link slugs, e.g. "New Year's Eve 2026" -> "new-years-eve-2026".
 *
 * Used for events (/events/{slug}), polls (/polls/{slug}), and gallery albums
 * (/gallery?album={slug}). Mirrors the backend (adwiise-agent-service EventSlugs.java)
 * and the SQL backfills. The backend is the source of truth: it normalizes again on
 * save and makes blank slugs unique.
 */
export const EVENT_SLUG_MAX_LENGTH = 80;

export function slugifyEventTitle(input: string | null | undefined): string {
  if (!input) return '';
  let s = input
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/['’`]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (s.length > EVENT_SLUG_MAX_LENGTH) s = s.slice(0, EVENT_SLUG_MAX_LENGTH).replace(/-+$/, '');
  // A purely numeric slug would be read as an id by the public sites.
  if (/^\d+$/.test(s)) s = `event-${s}`;
  return s;
}

/** Same rules as {@link slugifyEventTitle}; alias for poll share-link fields. */
export const slugifyPollTitle = slugifyEventTitle;

/** Same rules as {@link slugifyEventTitle}; alias for album share-link fields. */
export const slugifyAlbumTitle = slugifyEventTitle;
