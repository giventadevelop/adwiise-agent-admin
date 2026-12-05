import { getList, type SfBackend } from '../core/backend';
import type { SfAgendaItem, SfEventAgenda } from './types';

interface RawAgendaItem extends Omit<SfAgendaItem, 'imageUrl'> {
  imageUrl?: string | null;
  isPublished?: boolean | null;
  eventMedia?: { fileUrl?: string | null; preSignedUrl?: string | null } | null;
}

interface RawMedia {
  title?: string | null;
  fileUrl?: string | null;
  preSignedUrl?: string | null;
}

/** Published agenda items (by sortOrder) and the event's agenda flyer, for this tenant only. */
export async function loadEventAgenda(backend: SfBackend, eventId: number | string): Promise<SfEventAgenda> {
  const id = Number(eventId);
  if (!Number.isFinite(id) || id <= 0) return { items: [], flyer: null };
  const [itemsRes, flyerRes] = await Promise.all([
    getList<RawAgendaItem>(backend, '/api/event-agenda-items', {
      'eventId.equals': id,
      'isPublished.equals': true,
      sort: 'sortOrder,asc',
      size: 200,
    }),
    getList<RawMedia>(backend, '/api/event-medias', {
      'eventId.equals': id,
      'isAgendaFlyer.equals': true,
      sort: 'updatedAt,desc',
      size: 1,
    }),
  ]);
  const items: SfAgendaItem[] = itemsRes.items
    .filter((i) => i.isPublished !== false && i.title)
    .map((i) => ({
      id: i.id,
      scheduleDate: i.scheduleDate ?? null,
      startTime: i.startTime ?? null,
      endTime: i.endTime ?? null,
      title: i.title,
      description: i.description ?? null,
      sortOrder: i.sortOrder ?? null,
      imageUrl: i.imageUrl?.trim() || i.eventMedia?.fileUrl?.trim() || i.eventMedia?.preSignedUrl?.trim() || null,
    }));
  const f = flyerRes.items[0];
  const url = f?.fileUrl?.trim() || f?.preSignedUrl?.trim() || '';
  return { items, flyer: url ? { url, title: f?.title?.trim() || 'Agenda Flyer' } : null };
}

/** "9:00 AM – 10:00 AM", or the start time alone. */
export function agendaTimeLabel(item: SfAgendaItem): string {
  const start = item.startTime?.trim() || '';
  const end = item.endTime?.trim();
  return start && end ? `${start} – ${end}` : start;
}

/** Items grouped by scheduleDate (date part); items without one go under the event's start date. */
export function groupAgendaItems(items: SfAgendaItem[], eventStartDate?: string | null): Array<{ dateKey: string; items: SfAgendaItem[] }> {
  const fallback = eventStartDate ? eventStartDate.split('T')[0] : '__event-day__';
  const groups = new Map<string, SfAgendaItem[]>();
  for (const item of items) {
    const raw = item.scheduleDate ? String(item.scheduleDate).trim() : '';
    const key = raw ? raw.split('T')[0] : fallback;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, grouped]) => ({ dateKey, items: grouped }));
}

/** "Saturday, September 12, 2026" for a YYYY-MM-DD key. */
export function agendaDateLabel(dateKey: string): string {
  if (dateKey === '__event-day__') return 'Event day';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return dateKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
