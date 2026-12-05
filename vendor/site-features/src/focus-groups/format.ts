import type { SfFocusGroupEvent } from './types';

/** "Sat, Dec 6, 2025 · 6:00 PM" from the backend's yyyy-MM-dd date and time text. */
export function formatEventWhen(e: Pick<SfFocusGroupEvent, 'startDate' | 'startTime'>): string {
  let date = e.startDate || '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (m) {
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
    date = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }
  return [date, e.startTime].filter(Boolean).join(' · ');
}
