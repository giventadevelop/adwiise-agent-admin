/** Shared period helpers for facility booking Excel export (max 365-day span). */

export type ExportPeriodMode = 'month' | 'year' | 'fy' | 'custom';

export const MAX_EXPORT_SPAN_DAYS = 365;

export type PeriodBounds = { fromIso: string; toIso: string; label: string };

export function daysBetweenInclusive(fromYmd: string, toYmd: string): number {
  const from = new Date(`${fromYmd}T00:00:00.000Z`);
  const to = new Date(`${toYmd}T00:00:00.000Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return Number.POSITIVE_INFINITY;
  return Math.floor((to.getTime() - from.getTime()) / 86_400_000) + 1;
}

export function assertExportRangeWithinOneYear(fromIso: string, toIso: string): void {
  const from = new Date(fromIso);
  const to = new Date(toIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    throw new Error('Invalid export date range.');
  }
  if (to.getTime() <= from.getTime()) {
    throw new Error('End date must be after start date.');
  }
  const spanMs = to.getTime() - from.getTime();
  const maxMs = MAX_EXPORT_SPAN_DAYS * 86_400_000;
  if (spanMs > maxMs) {
    throw new Error(`Export range cannot exceed ${MAX_EXPORT_SPAN_DAYS} days.`);
  }
}

export function periodBounds(
  mode: ExportPeriodMode,
  year: number,
  month: number,
  customFrom: string,
  customTo: string
): PeriodBounds {
  if (mode === 'custom') {
    if (!customFrom || !customTo) {
      throw new Error('Choose both From and To dates for a custom range.');
    }
    if (daysBetweenInclusive(customFrom, customTo) > MAX_EXPORT_SPAN_DAYS) {
      throw new Error(`Custom range cannot exceed ${MAX_EXPORT_SPAN_DAYS} days.`);
    }
    const from = new Date(`${customFrom}T00:00:00.000Z`);
    const to = new Date(`${customTo}T23:59:59.999Z`);
    const toExclusive = new Date(to.getTime() + 1);
    return {
      fromIso: from.toISOString(),
      toIso: toExclusive.toISOString(),
      label: `${customFrom}_to_${customTo}`,
    };
  }
  if (mode === 'month') {
    const from = new Date(Date.UTC(year, month, 1));
    const to = new Date(Date.UTC(year, month + 1, 1));
    const mm = String(month + 1).padStart(2, '0');
    return { fromIso: from.toISOString(), toIso: to.toISOString(), label: `${year}-${mm}` };
  }
  if (mode === 'fy') {
    const from = new Date(Date.UTC(year, 3, 1));
    const to = new Date(Date.UTC(year + 1, 3, 1));
    return { fromIso: from.toISOString(), toIso: to.toISOString(), label: `FY${year}-${year + 1}` };
  }
  const from = new Date(Date.UTC(year, 0, 1));
  const to = new Date(Date.UTC(year + 1, 0, 1));
  return { fromIso: from.toISOString(), toIso: to.toISOString(), label: String(year) };
}

export function ymdFromDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** First/last day of a calendar month as YYYY-MM-DD (UTC). */
export function monthYmdBounds(year: number, monthIndex0: number): { from: string; to: string } {
  const from = new Date(Date.UTC(year, monthIndex0, 1));
  const last = new Date(Date.UTC(year, monthIndex0 + 1, 0));
  return { from: ymdFromDate(from), to: ymdFromDate(last) };
}
