/**
 * Public gallery data rules, shared by every satellite (reference: kcnj-prod). Every list is
 * limited to the site's tenant; albums are public only; events are active only; media is public
 * and never an event-management official document.
 */
import type { SfBackend } from '../core/backend';
import { asList } from '../core/backend';
import { normalizeSearchQuery } from '../core/search';

type WithId = { id?: number | string | null };

export const GALLERY_EVENT_SEARCH_FIELDS = ['searchText', 'title', 'caption', 'description', 'location'] as const;
export const GALLERY_ALBUM_SEARCH_FIELDS = ['searchText', 'title', 'description', 'eventLocation'] as const;

export interface GalleryAlbumExtraFilters { categoryId?: number; albumYear?: number; eventLocation?: string }
export interface GalleryEventExtraFilters { year?: number; location?: string; eventTypeId?: number }

export interface SfGalleryEventWithMedia<E, M> { event: E; media: M[]; totalMediaCount: number }
export interface SfGalleryAlbumWithMedia<A, M> { album: A; media: M[]; totalMediaCount: number }
export interface SfGalleryEventsPage<E, M> { eventsWithMedia: SfGalleryEventWithMedia<E, M>[]; totalEvents: number; currentPage: number; totalPages: number }
export interface SfGalleryAlbumsPage<A, M> { albumsWithMedia: SfGalleryAlbumWithMedia<A, M>[]; totalAlbums: number; currentPage: number; totalPages: number }

async function getPage<T>(backend: SfBackend, path: string, params: URLSearchParams): Promise<{ items: T[]; total: number; ok: boolean }> {
  try {
    const res = await backend.request(`${path}?${params.toString()}`);
    if (!res.ok) return { items: [], total: 0, ok: false };
    const items = asList<T>(res.data);
    return { items, total: res.total ?? items.length, ok: true };
  } catch (error) {
    console.error(`[site-features/gallery] GET ${path} failed`, error);
    return { items: [], total: 0, ok: false };
  }
}

function tenantParams(backend: SfBackend, entries: Array<[string, string]>): URLSearchParams {
  const p = new URLSearchParams();
  p.append('tenantId.equals', backend.tenantId());
  for (const [k, v] of entries) p.append(k, v);
  return p;
}

/** Same token rule as the sites' public search: one `.contains` per word (or the phrase). */
export function applyContainsTokens(params: URLSearchParams, field: string, query: string): void {
  const { phrase, tokens } = normalizeSearchQuery(query);
  if (!phrase) return;
  if (tokens.length <= 1) params.append(`${field}.contains`, phrase);
  else tokens.forEach((t) => params.append(`${field}.contains`, t));
}

/** Search: one request per field (plus id when numeric), merged by id. */
async function searchPage<T extends WithId>(backend: SfBackend, path: string, query: string, fields: readonly string[], base: URLSearchParams, page: number, size: number) {
  const raw = query.trim();
  const run = (apply: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(base.toString());
    p.set('page', String(page));
    p.set('size', String(size));
    apply(p);
    return getPage<T>(backend, path, p);
  };
  const jobs = fields.map((f) => run((p) => applyContainsTokens(p, f, raw)));
  if (/^\d+$/.test(raw)) jobs.push(run((p) => p.set('id.equals', raw)));
  const results = await Promise.all(jobs);
  const seen = new Map<string, T>();
  for (const r of results) for (const item of r.items) {
    if (item.id == null) continue;
    const key = String(item.id);
    if (!seen.has(key)) seen.set(key, item);
  }
  const items = Array.from(seen.values()).slice(0, size);
  return { items, totalCount: Math.max(items.length, ...results.map((r) => r.total)) };
}

function mediaParams(backend: SfBackend, key: 'eventId' | 'albumId', id: number | string, size: number, page?: number): URLSearchParams {
  const p = tenantParams(backend, [[`${key}.equals`, String(id)], ['isPublic.equals', 'true']]);
  if (key === 'eventId') p.append('isEventManagementOfficialDocument.equals', 'false');
  p.append('sort', 'displayOrder,asc');
  p.append('sort', 'updatedAt,desc');
  if (page != null) p.append('page', String(page));
  p.append('size', String(size));
  return p;
}

/** Events tab: active events (newest first) with up to 50 public media each. */
export async function loadGalleryEvents<E extends WithId = WithId, M = unknown>(
  backend: SfBackend,
  page = 0,
  size = 12,
  searchTerm = '',
  startDate?: string,
  endDate?: string,
  extra?: GalleryEventExtraFilters,
): Promise<SfGalleryEventsPage<E, M>> {
  const base = tenantParams(backend, [['isActive.equals', 'true'], ['sort', 'startDate,desc']]);
  if (extra?.year && !startDate && !endDate) {
    base.append('startDate.greaterThanOrEqual', `${extra.year}-01-01`);
    base.append('startDate.lessThanOrEqual', `${extra.year}-12-31`);
  } else {
    if (startDate) base.append('startDate.greaterThanOrEqual', startDate);
    if (endDate) base.append('startDate.lessThanOrEqual', endDate);
  }
  if (extra?.location) base.append('location.contains', extra.location);
  if (extra?.eventTypeId) base.append('eventTypeId.equals', String(extra.eventTypeId));

  let events: E[] = [];
  let totalEvents = 0;
  if (searchTerm.trim()) {
    const r = await searchPage<E>(backend, '/api/event-details', searchTerm, GALLERY_EVENT_SEARCH_FIELDS, base, page, size);
    events = r.items;
    totalEvents = r.totalCount;
  } else {
    base.append('page', String(page));
    base.append('size', String(size));
    const r = await getPage<E>(backend, '/api/event-details', base);
    events = r.items;
    totalEvents = r.total;
  }
  const eventsWithMedia = await Promise.all(
    events.filter((e) => e.id != null).map(async (event) => {
      const r = await getPage<M>(backend, '/api/event-medias', mediaParams(backend, 'eventId', event.id as number, 50));
      return { event, media: r.items, totalMediaCount: r.total };
    }),
  );
  return { eventsWithMedia, totalEvents, currentPage: page, totalPages: Math.ceil(totalEvents / size) };
}

/** One event's public media, paged. */
export async function loadGalleryEventMedia<M = unknown>(backend: SfBackend, eventId: number, page = 0, size = 20): Promise<{ media: M[]; totalCount: number }> {
  const r = await getPage<M>(backend, '/api/event-medias', mediaParams(backend, 'eventId', eventId, size, page));
  return { media: r.items, totalCount: r.total };
}

/** Event search for the gallery (up to 50). */
export async function searchGalleryEvents<E extends WithId = WithId>(backend: SfBackend, searchTerm: string, startDate?: string, endDate?: string): Promise<E[]> {
  const base = tenantParams(backend, [['isActive.equals', 'true'], ['sort', 'startDate,desc']]);
  if (startDate) base.append('startDate.greaterThanOrEqual', startDate);
  if (endDate) base.append('startDate.lessThanOrEqual', endDate);
  return (await searchPage<E>(backend, '/api/event-details', searchTerm, GALLERY_EVENT_SEARCH_FIELDS, base, 0, 50)).items;
}

/** Album typeahead: public albums matching title, description, location or id (up to 20). */
export async function searchGalleryAlbums<A extends WithId = WithId>(backend: SfBackend, query: string): Promise<A[]> {
  if (!query.trim()) return [];
  const base = tenantParams(backend, [['isPublic.equals', 'true'], ['sort', 'eventDateStart,desc']]);
  return (await searchPage<A>(backend, '/api/gallery-albums', query, GALLERY_ALBUM_SEARCH_FIELDS, base, 0, 20)).items;
}

/** Albums tab: public albums (newest event date first) with up to 50 public media each. */
export async function loadGalleryAlbums<A extends WithId = WithId, M = unknown>(
  backend: SfBackend,
  page = 0,
  size = 12,
  searchTerm = '',
  startDate?: string,
  endDate?: string,
  extra?: GalleryAlbumExtraFilters,
): Promise<SfGalleryAlbumsPage<A, M>> {
  const base = tenantParams(backend, [['isPublic.equals', 'true'], ['sort', 'eventDateStart,desc'], ['sort', 'albumYear,desc'], ['sort', 'createdAt,desc']]);
  if (extra?.categoryId) base.append('galleryCategoryId.equals', String(extra.categoryId));
  if (extra?.albumYear) base.append('albumYear.equals', String(extra.albumYear));
  if (extra?.eventLocation) base.append('eventLocation.contains', extra.eventLocation);
  if (startDate) base.append('eventDateStart.greaterThanOrEqual', startDate);
  if (endDate) base.append('eventDateStart.lessThanOrEqual', endDate);

  let albums: A[] = [];
  let totalAlbums = 0;
  if (searchTerm.trim()) {
    const r = await searchPage<A>(backend, '/api/gallery-albums', searchTerm, GALLERY_ALBUM_SEARCH_FIELDS, base, page, size);
    albums = r.items;
    totalAlbums = r.totalCount;
  } else {
    base.append('page', String(page));
    base.append('size', String(size));
    const r = await getPage<A>(backend, '/api/gallery-albums', base);
    albums = r.items;
    totalAlbums = r.total;
  }
  const albumsWithMedia = await Promise.all(
    albums.filter((a) => a.id != null).map(async (album) => {
      const r = await getPage<M>(backend, '/api/event-medias', mediaParams(backend, 'albumId', album.id as number, 50));
      return { album, media: r.items, totalMediaCount: r.total };
    }),
  );
  return { albumsWithMedia, totalAlbums, currentPage: page, totalPages: Math.ceil(totalAlbums / size) };
}

/** One album of this tenant (by direct link) with up to 100 public media; null for another tenant's album. */
export async function loadGalleryAlbum<A extends WithId & { tenantId?: string | null } = WithId, M = unknown>(
  backend: SfBackend,
  albumId: number,
): Promise<SfGalleryAlbumWithMedia<A, M> | null> {
  try {
    const res = await backend.request<A>(`/api/gallery-albums/${Number(albumId)}`);
    const album = res.ok ? res.data : null;
    if (!album || album.tenantId !== backend.tenantId()) return null;
    const r = await getPage<M>(backend, '/api/event-medias', mediaParams(backend, 'albumId', albumId, 100));
    return { album, media: r.items, totalMediaCount: r.total };
  } catch {
    return null;
  }
}

const uniqNumbers = (v: Array<number | null | undefined>) => [...new Set(v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)))].sort((a, b) => b - a);
const uniqStrings = (v: Array<string | null | undefined>) => [...new Set(v.map((x) => x?.trim()).filter((x): x is string => Boolean(x)))].sort((a, b) => a.localeCompare(b));

/** Active gallery categories, by sortOrder. */
export async function loadGalleryCategories<C = unknown>(backend: SfBackend): Promise<C[]> {
  return (await getPage<C>(backend, '/api/gallery-categories', tenantParams(backend, [['isActive.equals', 'true'], ['sort', 'sortOrder,asc']]))).items;
}

/** Album filter dropdowns (categories, years, locations) from up to 200 public albums. */
export async function loadGalleryAlbumFilterOptions<C = unknown>(backend: SfBackend): Promise<{ categories: C[]; years: number[]; locations: string[] }> {
  const [categories, albums] = await Promise.all([
    loadGalleryCategories<C>(backend),
    getPage<{ albumYear?: number | null; eventLocation?: string | null }>(backend, '/api/gallery-albums', tenantParams(backend, [['isPublic.equals', 'true'], ['page', '0'], ['size', '200'], ['sort', 'albumYear,desc']])),
  ]);
  return { categories, years: uniqNumbers(albums.items.map((a) => a.albumYear)), locations: uniqStrings(albums.items.map((a) => a.eventLocation)) };
}

/** Event filter dropdowns (years, locations, event types) from up to 200 active events. */
export async function loadGalleryEventFilterOptions(backend: SfBackend): Promise<{ years: number[]; locations: string[]; eventTypes: { id: number; name: string }[] }> {
  const r = await getPage<{ startDate?: string | null; location?: string | null; eventType?: { id?: number; name?: string } | null }>(
    backend, '/api/event-details', tenantParams(backend, [['isActive.equals', 'true'], ['page', '0'], ['size', '200'], ['sort', 'startDate,desc']]),
  );
  const types = new Map<number, string>();
  for (const e of r.items) if (e.eventType?.id && e.eventType.name?.trim()) types.set(e.eventType.id, e.eventType.name.trim());
  return {
    years: uniqNumbers(r.items.map((e) => (e.startDate ? parseInt(e.startDate.slice(0, 4), 10) : null))),
    locations: uniqStrings(r.items.map((e) => e.location)),
    eventTypes: [...types.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}
