/**
 * Facility rental rules shared by every satellite: which spaces and rates are public, what a valid
 * request is, and how a request becomes the backend's REQUESTED booking. Pure functions.
 */
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { SIMPLE_EMAIL } from '../core/backend';
import type {
  FacilityRentalsOptions,
  SfFacilityBookingCreate,
  SfFacilityBookingField,
  SfFacilityBookingRequest,
  SfFacilityRatePlan,
  SfFacilitySpace,
} from './types';

export const DEFAULT_FACILITY_TIMEZONE = 'America/New_York';

export function normalizeFacilityTimezone(value: string | null | undefined): string {
  const t = (value || '').trim();
  return t || DEFAULT_FACILITY_TIMEZONE;
}

export const FACILITY_NAME_MAX = 120;
export const FACILITY_PURPOSE_MAX = 2000;

export const FACILITY_RENTALS_TEXT = {
  space: 'Please choose a space.',
  ratePlan: 'Please choose a rate.',
  name: 'Please enter your name (at least 2 characters).',
  email: 'Please enter a valid email address.',
  start: 'Please choose a start date and time.',
  end: 'Please choose an end date and time.',
  endBeforeStart: 'The end must be after the start.',
  startInPast: 'The start must be in the future.',
  unavailable: 'This space is no longer available. Please choose another one.',
  phone: 'Please enter a phone number (at least 7 digits).',
  manualPaymentMethod: 'Please choose how you will pay the deposit.',
  failed: "We couldn't send your request just now. Please try again in a few minutes.",
  success: 'Request #{id} sent. We will email you after we review it.',
  blackoutConflict:
    'That time overlaps a closed / blackout period. Please pick another date or time from the availability calendar.',
  bookingConflict:
    'That time overlaps an existing booking. Please pick another date or time from the availability calendar.',
} as const;

/** Map backend conflict/blackout errors to clear visitor-facing copy. */
export function mapFacilityBookingApiError(raw: unknown): string {
  const text =
    typeof raw === 'string'
      ? raw
      : raw instanceof Error
        ? raw.message
        : raw == null
          ? ''
          : String(raw);
  const lower = text.toLowerCase();
  if (/blackout|closed|maintenance|holiday/.test(lower)) {
    return FACILITY_RENTALS_TEXT.blackoutConflict;
  }
  if (/conflict|overlap|already.?book|not available|unavailable|busy|occupied|double.?book/.test(lower)) {
    return FACILITY_RENTALS_TEXT.bookingConflict;
  }
  if (text && text.length < 240 && !text.includes('{') && !/exception|stack|at\s+\w+\./i.test(text)) {
    return text.trim();
  }
  return FACILITY_RENTALS_TEXT.failed;
}

/** Month bounds as ISO for the availability API, interpreted in the space timezone. */
export function facilityMonthRangeIso(
  year: number,
  monthIndex0: number,
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
): { from: string; to: string } {
  const tz = normalizeFacilityTimezone(timeZone);
  const mm = String(monthIndex0 + 1).padStart(2, '0');
  const lastDay = new Date(year, monthIndex0 + 1, 0).getDate();
  const dd = String(lastDay).padStart(2, '0');
  const from = fromZonedTime(`${year}-${mm}-01T00:00:00`, tz);
  const to = fromZonedTime(`${year}-${mm}-${dd}T23:59:59.999`, tz);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function facilityDayKey(d: Date, timeZone: string = DEFAULT_FACILITY_TIMEZONE): string {
  try {
    return formatInTimeZone(d, normalizeFacilityTimezone(timeZone), 'yyyy-MM-dd');
  } catch {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}

function dayBoundsMs(ymd: string, timeZone: string): { start: number; end: number } | null {
  const tz = normalizeFacilityTimezone(timeZone);
  try {
    const start = fromZonedTime(`${ymd}T00:00:00`, tz).getTime();
    const end = fromZonedTime(`${ymd}T23:59:59.999`, tz).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return { start, end };
  } catch {
    return null;
  }
}

function intervalOverlapsDay(startAt: string, endAt: string, ymd: string, timeZone: string): boolean {
  const bounds = dayBoundsMs(ymd, timeZone);
  if (!bounds) return false;
  const start = new Date(startAt).getTime();
  const end = new Date(endAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  // End is exclusive: a blackout ending at 12:00 AM on the 18th must not paint the 18th Closed.
  return start <= bounds.end && end > bounds.start;
}

/** Month-grid cell kind: only blackouts paint Closed; bookings stay Open (partial day). */
export type FacilityDayGridKind = 'free' | 'blackout';

/** @deprecated Prefer facilityDayGridKind for month cells; kept for callers. */
export type FacilityDayBusyKind = 'free' | 'blackout' | 'booked' | 'both';

export function facilityDayGridKind(
  intervals: Array<{ type?: string; startAt: string; endAt: string }>,
  ymd: string,
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
): FacilityDayGridKind {
  for (const iv of intervals) {
    if (!intervalOverlapsDay(iv.startAt, iv.endAt, ymd, timeZone)) continue;
    if (String(iv.type || '').toUpperCase() === 'BLACKOUT') return 'blackout';
  }
  return 'free';
}

export function facilityDayBusyKind(
  intervals: Array<{ type?: string; startAt: string; endAt: string }>,
  ymd: string,
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
): FacilityDayBusyKind {
  return facilityDayGridKind(intervals, ymd, timeZone);
}

export type FacilityDaySlotKind = 'blackout' | 'booked' | 'available' | 'buffer';

export interface FacilityDaySlot {
  kind: FacilityDaySlotKind;
  startAt: string;
  endAt: string;
  label?: string | null;
  /** BOOKING / BLACKOUT when from availability API. */
  type?: string | null;
  /** Backend booking or blackout id when known. */
  refId?: number | null;
  status?: string | null;
  /** Unclipped interval bounds from the API (full booking window). */
  sourceStartAt?: string | null;
  sourceEndAt?: string | null;
}

function clipToDay(
  startMs: number,
  endMs: number,
  dayStart: number,
  dayEnd: number,
): { start: number; end: number } | null {
  const start = Math.max(startMs, dayStart);
  const end = Math.min(endMs, dayEnd);
  if (end <= start) return null;
  return { start, end };
}

/** Closed / booked blocks plus complementary Available gaps for one local day in the space TZ. */
function mergeMsRanges(ranges: Array<{ start: number; end: number }>): Array<{ start: number; end: number }> {
  const sorted = [...ranges].filter((r) => r.end > r.start).sort((a, b) => a.start - b.start);
  const out: Array<{ start: number; end: number }> = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
    } else {
      out.push({ ...r });
    }
  }
  return out;
}

/** Subtract `blocked` ranges from [start, end]; returns remaining free pieces. */
function subtractMsRanges(
  start: number,
  end: number,
  blocked: Array<{ start: number; end: number }>,
): Array<{ start: number; end: number }> {
  if (end <= start) return [];
  let pieces: Array<{ start: number; end: number }> = [{ start, end }];
  for (const b of blocked) {
    const next: Array<{ start: number; end: number }> = [];
    for (const p of pieces) {
      if (b.end <= p.start || b.start >= p.end) {
        next.push(p);
        continue;
      }
      if (b.start > p.start) next.push({ start: p.start, end: Math.min(b.start, p.end) });
      if (b.end < p.end) next.push({ start: Math.max(b.end, p.start), end: p.end });
    }
    pieces = next.filter((x) => x.end > x.start);
  }
  return pieces;
}

export function buildFacilityDaySlots(
  intervals: Array<{
    type?: string;
    startAt: string;
    endAt: string;
    label?: string | null;
    status?: string | null;
    refId?: number | null;
  }>,
  ymd: string,
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
  options?: { privacyMode?: boolean; bufferHours?: number },
): FacilityDaySlot[] {
  const bounds = dayBoundsMs(ymd, timeZone);
  if (!bounds) return [];
  const bufferMs = Math.max(0, options?.bufferHours ?? 0) * 3_600_000;

  const busy: FacilityDaySlot[] = [];
  const bookingClipMs: Array<{ start: number; end: number }> = [];
  for (const iv of intervals) {
    const startMs = new Date(iv.startAt).getTime();
    const endMs = new Date(iv.endAt).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    const clipped = clipToDay(startMs, endMs, bounds.start, bounds.end);
    if (!clipped) continue;
    const isBlackout = String(iv.type || '').toUpperCase() === 'BLACKOUT';
    const label = isBlackout
      ? iv.label?.trim() || 'Closed (blackout)'
      : options?.privacyMode
        ? 'Booked'
        : iv.label?.trim() || iv.status || 'Booking';
    busy.push({
      kind: isBlackout ? 'blackout' : 'booked',
      startAt: new Date(clipped.start).toISOString(),
      endAt: new Date(clipped.end).toISOString(),
      label,
      type: iv.type || (isBlackout ? 'BLACKOUT' : 'BOOKING'),
      refId: iv.refId ?? null,
      status: iv.status ?? null,
      sourceStartAt: iv.startAt,
      sourceEndAt: iv.endAt,
    });
    if (!isBlackout) bookingClipMs.push({ start: clipped.start, end: clipped.end });
  }

  busy.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

  // Merge only adjacent same-kind blocks that share the same ref (or both lack ref).
  const merged: FacilityDaySlot[] = [];
  for (const slot of busy) {
    const last = merged[merged.length - 1];
    const sameRef =
      last &&
      (last.refId == null && slot.refId == null
        ? last.label === slot.label
        : last.refId === slot.refId);
    if (
      last &&
      last.kind === slot.kind &&
      sameRef &&
      new Date(last.endAt).getTime() >= new Date(slot.startAt).getTime()
    ) {
      if (new Date(slot.endAt).getTime() > new Date(last.endAt).getTime()) {
        last.endAt = slot.endAt;
      }
      if (slot.sourceEndAt && last.sourceEndAt) {
        if (new Date(slot.sourceEndAt).getTime() > new Date(last.sourceEndAt).getTime()) {
          last.sourceEndAt = slot.sourceEndAt;
        }
      }
      continue;
    }
    merged.push({ ...slot });
  }

  const trueBusyMs = mergeMsRanges(
    merged.map((s) => ({ start: new Date(s.startAt).getTime(), end: new Date(s.endAt).getTime() })),
  );

  // Cleanup buffer strips around bookings (not blackouts), excluding true busy overlap.
  const bufferRanges: Array<{ start: number; end: number }> = [];
  if (bufferMs > 0) {
    for (const b of bookingClipMs) {
      const before = subtractMsRanges(
        Math.max(bounds.start, b.start - bufferMs),
        b.start,
        trueBusyMs,
      );
      const after = subtractMsRanges(b.end, Math.min(bounds.end, b.end + bufferMs), trueBusyMs);
      bufferRanges.push(...before, ...after);
    }
  }
  const bufferMerged = mergeMsRanges(bufferRanges);

  // Available = day minus (true busy ∪ buffer)
  const blockedForAvailable = mergeMsRanges([...trueBusyMs, ...bufferMerged]);
  const availableRanges: Array<{ start: number; end: number }> = [];
  {
    let cursor = bounds.start;
    for (const block of blockedForAvailable) {
      if (block.start > cursor) availableRanges.push({ start: cursor, end: block.start });
      cursor = Math.max(cursor, block.end);
    }
    if (cursor < bounds.end) availableRanges.push({ start: cursor, end: bounds.end });
  }

  type Seg = { start: number; end: number; kind: FacilityDaySlotKind; slot?: FacilityDaySlot };
  const segs: Seg[] = [];
  for (const s of merged) {
    segs.push({
      start: new Date(s.startAt).getTime(),
      end: new Date(s.endAt).getTime(),
      kind: s.kind,
      slot: s,
    });
  }
  for (const b of bufferMerged) {
    segs.push({ start: b.start, end: b.end, kind: 'buffer' });
  }
  for (const a of availableRanges) {
    segs.push({ start: a.start, end: a.end, kind: 'available' });
  }
  segs.sort((a, b) => a.start - b.start || a.end - b.end);

  const slots: FacilityDaySlot[] = [];
  for (const seg of segs) {
    if (seg.end <= seg.start) continue;
    if (seg.slot) {
      slots.push(seg.slot);
      continue;
    }
    if (seg.kind === 'buffer') {
      slots.push({
        kind: 'buffer',
        startAt: new Date(seg.start).toISOString(),
        endAt: new Date(seg.end).toISOString(),
        label: 'Cleanup buffer',
      });
      continue;
    }
    slots.push({
      kind: 'available',
      startAt: new Date(seg.start).toISOString(),
      endAt: new Date(seg.end).toISOString(),
      label: 'Available',
    });
  }
  return slots;
}

export function rangesOverlap(
  aStart: string | number,
  aEnd: string | number,
  bStart: string | number,
  bEnd: string | number,
): boolean {
  const as = typeof aStart === 'number' ? aStart : new Date(aStart).getTime();
  const ae = typeof aEnd === 'number' ? aEnd : new Date(aEnd).getTime();
  const bs = typeof bStart === 'number' ? bStart : new Date(bStart).getTime();
  const be = typeof bEnd === 'number' ? bEnd : new Date(bEnd).getTime();
  if (![as, ae, bs, be].every(Number.isFinite)) return false;
  return as < be && ae > bs;
}

export type FacilityTimeConflictKind = 'booking' | 'blackout';

export interface FacilityTimeConflict {
  kind: FacilityTimeConflictKind;
  label?: string | null;
  startAt: string;
  endAt: string;
}

/** First overlapping blackout or booking for a proposed range (null when free).
 * When bufferHours > 0, booking intervals are expanded by ±buffer for conflict checks
 * (cleanup / turnover). Blackouts stay hard edges.
 */
export function findFacilityTimeConflict(
  intervals: Array<{
    type?: string;
    startAt: string;
    endAt: string;
    label?: string | null;
    status?: string | null;
  }>,
  startIso: string,
  endIso: string,
  options?: { bufferHours?: number },
): FacilityTimeConflict | null {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  const bufferMs = Math.max(0, options?.bufferHours ?? 0) * 3_600_000;

  let bookingHit: FacilityTimeConflict | null = null;
  for (const iv of intervals) {
    const ivStart = new Date(iv.startAt).getTime();
    const ivEnd = new Date(iv.endAt).getTime();
    if (!Number.isFinite(ivStart) || !Number.isFinite(ivEnd)) continue;
    const isBlackout = String(iv.type || '').toUpperCase() === 'BLACKOUT';
    const checkStart = isBlackout ? ivStart : ivStart - bufferMs;
    const checkEnd = isBlackout ? ivEnd : ivEnd + bufferMs;
    if (!rangesOverlap(start, end, checkStart, checkEnd)) continue;
    if (isBlackout) {
      return {
        kind: 'blackout',
        label: iv.label?.trim() || 'Closed (blackout)',
        startAt: iv.startAt,
        endAt: iv.endAt,
      };
    }
    if (!bookingHit) {
      bookingHit = {
        kind: 'booking',
        label: iv.label?.trim() || iv.status || 'Booking',
        startAt: iv.startAt,
        endAt: iv.endAt,
      };
    }
  }
  return bookingHit;
}

export function facilityConflictMessage(conflict: FacilityTimeConflict | null): string | null {
  if (!conflict) return null;
  return conflict.kind === 'blackout'
    ? FACILITY_RENTALS_TEXT.blackoutConflict
    : FACILITY_RENTALS_TEXT.bookingConflict;
}

export interface FacilitySuggestedWindow {
  startAt: string;
  endAt: string;
  label: string;
}

/**
 * Discrete free windows for a local day. Bookings are expanded by ±bufferHours when carving
 * free time; blackouts stay hard closed. Caps suggestions per day.
 */
export function suggestFacilityBookingWindows(
  intervals: Array<{
    type?: string;
    startAt: string;
    endAt: string;
    label?: string | null;
    status?: string | null;
  }>,
  ymd: string,
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
  options: { durationHours?: number; bufferHours?: number; maxSuggestions?: number } = {},
): FacilitySuggestedWindow[] {
  const durationHours = Math.max(0.5, options.durationHours ?? 1);
  const bufferHours = Math.max(0, options.bufferHours ?? 1);
  const maxSuggestions = Math.max(1, options.maxSuggestions ?? 6);
  const durationMs = durationHours * 3_600_000;
  const bufferMs = bufferHours * 3_600_000;

  const bounds = dayBoundsMs(ymd, timeZone);
  if (!bounds) return [];

  type Block = { start: number; end: number; kind: 'blackout' | 'booking' };
  const blocks: Block[] = [];
  for (const iv of intervals) {
    const startMs = new Date(iv.startAt).getTime();
    const endMs = new Date(iv.endAt).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    const clipped = clipToDay(startMs, endMs, bounds.start, bounds.end);
    if (!clipped) continue;
    const isBlackout = String(iv.type || '').toUpperCase() === 'BLACKOUT';
    const start = isBlackout ? clipped.start : Math.max(bounds.start, clipped.start - bufferMs);
    const end = isBlackout ? clipped.end : Math.min(bounds.end, clipped.end + bufferMs);
    if (end > start) blocks.push({ start, end, kind: isBlackout ? 'blackout' : 'booking' });
  }
  blocks.sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const block of blocks) {
    const last = merged[merged.length - 1];
    if (last && block.start <= last.end) {
      last.end = Math.max(last.end, block.end);
    } else {
      merged.push({ start: block.start, end: block.end });
    }
  }

  const freeGaps: Array<{ start: number; end: number }> = [];
  let cursor = bounds.start;
  for (const block of merged) {
    if (block.start > cursor) freeGaps.push({ start: cursor, end: block.start });
    cursor = Math.max(cursor, block.end);
  }
  if (cursor < bounds.end) freeGaps.push({ start: cursor, end: bounds.end });

  const suggestions: FacilitySuggestedWindow[] = [];
  const now = Date.now();
  for (const gap of freeGaps) {
    let slotStart = gap.start;
    if (slotStart < now) slotStart = now;
    // Align to next 30-minute mark in UTC ms (good enough for suggestions)
    const stepMs = 30 * 60_000;
    slotStart = Math.ceil(slotStart / stepMs) * stepMs;
    while (slotStart + durationMs <= gap.end && suggestions.length < maxSuggestions) {
      const slotEnd = slotStart + durationMs;
      suggestions.push({
        startAt: new Date(slotStart).toISOString(),
        endAt: new Date(slotEnd).toISOString(),
        label: `${durationHours === 1 ? '1 hour' : `${durationHours} hours`} · buffered`,
      });
      slotStart += durationMs;
    }
    if (suggestions.length >= maxSuggestions) break;
  }
  return suggestions;
}

/** Convert an ISO instant to a `datetime-local` value in the visitor's local timezone. */
export function isoToDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** Dense slot/suggestion label — short weekday + AM/PM (e.g. Sun, Dec 6, 8:30 AM). */
export function formatFacilityIntervalTime(
  iso: string,
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return formatInTimeZone(d, normalizeFacilityTimezone(timeZone), 'EEE, MMM d, h:mm a');
  } catch {
    return d.toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
}

/** Full display for confirm / request helpers — weekday name + date + AM/PM. */
export function formatFacilityDateTimeDisplay(
  iso: string,
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return formatInTimeZone(d, normalizeFacilityTimezone(timeZone), "EEEE, MMM d, yyyy · h:mm a");
  } catch {
    return d.toLocaleString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
}

export function facilityTimezoneLabel(
  timeZone: string = DEFAULT_FACILITY_TIMEZONE,
  at: Date = new Date(),
): string {
  const tz = normalizeFacilityTimezone(timeZone);
  try {
    const abbr = formatInTimeZone(at, tz, 'zzz');
    return `${tz} (${abbr})`;
  } catch {
    return tz;
  }
}

/** Only active, public spaces of the tenant, by sort order then name. */
export function publicSpaces(spaces: SfFacilitySpace[]): SfFacilitySpace[] {
  return spaces
    .filter((s) => s.id != null && s.isActive !== false && s.isPublic !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
}

/** Active rate plans of one space, cheapest first. */
export function ratePlansForSpace(rates: SfFacilityRatePlan[], spaceId: number | null | undefined): SfFacilityRatePlan[] {
  if (spaceId == null) return [];
  return rates
    .filter((r) => r.id != null && r.isActive !== false && Number(r.facilitySpaceId) === Number(spaceId))
    .sort((a, b) => Number(a.amount) - Number(b.amount));
}

/** Image URLs from facility_spaces.imageUrlsJson (a JSON array, or one URL). */
export function spaceImages(space: Pick<SfFacilitySpace, 'imageUrlsJson'>): string[] {
  const raw = space.imageUrlsJson?.trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .map((item) => (typeof item === 'string' ? item : item && typeof item === 'object' ? String((item as { url?: unknown }).url || '') : ''))
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/'));
  } catch {
    return /^https?:\/\//i.test(raw) ? [raw] : [];
  }
}

/**
 * Page/hero branding URL: prefer space email header image, else first gallery URL.
 */
export function spaceBrandingImageUrl(
  space: Pick<SfFacilitySpace, 'emailHeaderImageUrl' | 'imageUrlsJson'> | null | undefined
): string | null {
  if (!space) return null;
  const header = space.emailHeaderImageUrl?.trim();
  if (header && (/^https?:\/\//i.test(header) || header.startsWith('/'))) return header;
  return spaceImages(space)[0] || null;
}

const RATE_TYPE_LABELS: Record<string, string> = {
  HOURLY: 'per hour',
  HALF_DAY: 'half day',
  FULL_DAY: 'full day',
  CUSTOM: 'flat rate',
};

export function formatMoney(amount: number, currency = 'USD'): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
}

/** "Main hall: $75.00 per hour (deposit $100.00, 2 hours minimum)". */
export function ratePlanLabel(rate: SfFacilityRatePlan, fallbackCurrency = 'USD'): string {
  const currency = rate.currency || fallbackCurrency;
  const name = rate.label?.trim();
  const price = `${formatMoney(rate.amount, currency)} ${RATE_TYPE_LABELS[String(rate.rateType)] ?? String(rate.rateType || '').toLowerCase()}`.trim();
  const extras = [
    Number(rate.depositAmount) > 0 ? `deposit ${formatMoney(rate.depositAmount, currency)}` : '',
    rate.minHours ? `${rate.minHours} hour${rate.minHours === 1 ? '' : 's'} minimum` : '',
  ].filter(Boolean);
  return `${name ? `${name}: ` : ''}${price}${extras.length ? ` (${extras.join(', ')})` : ''}`;
}

/** Hours between two ISO times (0 when invalid). */
export function bookingHours(startAt: string, endAt: string): number {
  const ms = new Date(endAt).getTime() - new Date(startAt).getTime();
  return Number.isFinite(ms) && ms > 0 ? ms / 3_600_000 : 0;
}

/** The quote saved on the request: hourly rates times the hours (at least minHours), other rates flat. */
export function quoteAmount(rate: SfFacilityRatePlan | null | undefined, startAt: string, endAt: string): number {
  if (!rate) return 0;
  const amount = Number(rate.amount) || 0;
  if (String(rate.rateType) !== 'HOURLY') return Math.round(amount * 100) / 100;
  const hours = Math.max(bookingHours(startAt, endAt), Number(rate.minHours) || 0);
  return Math.round(amount * hours * 100) / 100;
}

/** Field errors for a request; empty when it can be sent. Run in the form and again on the server. */
export function validateFacilityBookingRequest(
  input: SfFacilityBookingRequest,
  context: { ratePlanCount?: number; options?: FacilityRentalsOptions; now?: Date } = {},
): Partial<Record<SfFacilityBookingField, string>> {
  const errors: Partial<Record<SfFacilityBookingField, string>> = {};
  if (!input.facilitySpaceId) errors.facilitySpaceId = FACILITY_RENTALS_TEXT.space;
  if (context.options?.requireRatePlan && (context.ratePlanCount ?? 0) > 0 && !input.ratePlanId) {
    errors.ratePlanId = FACILITY_RENTALS_TEXT.ratePlan;
  }
  if ((input.requesterName || '').trim().length < 2) errors.requesterName = FACILITY_RENTALS_TEXT.name;
  if (!SIMPLE_EMAIL.test((input.requesterEmail || '').trim())) errors.requesterEmail = FACILITY_RENTALS_TEXT.email;
  const phoneShown = context.options?.showPhoneField !== false;
  const phoneRequired = phoneShown && context.options?.requirePhoneField !== false;
  if (phoneRequired) {
    const digits = (input.requesterPhone || '').replace(/\D/g, '');
    if (digits.length < 7) errors.requesterPhone = FACILITY_RENTALS_TEXT.phone;
  }
  const start = new Date(input.startAt || '').getTime();
  const end = new Date(input.endAt || '').getTime();
  if (!Number.isFinite(start)) errors.startAt = FACILITY_RENTALS_TEXT.start;
  else if (start < (context.now ?? new Date()).getTime()) errors.startAt = FACILITY_RENTALS_TEXT.startInPast;
  if (!Number.isFinite(end)) errors.endAt = FACILITY_RENTALS_TEXT.end;
  else if (Number.isFinite(start) && end <= start) errors.endAt = FACILITY_RENTALS_TEXT.endBeforeStart;
  return errors;
}

const clip = (value: string | null | undefined, max: number) => {
  const t = (value || '').trim();
  return t ? t.slice(0, max) : null;
};

/** The REQUESTED booking for the backend. Amounts and currency come from the server's rate plan. */
export function buildFacilityBooking(
  tenantId: string,
  input: SfFacilityBookingRequest,
  rate: SfFacilityRatePlan | null,
  options: FacilityRentalsOptions = {},
): SfFacilityBookingCreate {
  const method = (input.manualPaymentMethodType || '').trim();
  return {
    tenantId,
    facilitySpaceId: Number(input.facilitySpaceId),
    ratePlanId: rate?.id ?? null,
    requesterName: (input.requesterName || '').trim().slice(0, FACILITY_NAME_MAX),
    requesterEmail: (input.requesterEmail || '').trim(),
    requesterPhone: options.showPhoneField === false ? null : clip(input.requesterPhone, 40),
    organizationName: options.showOrganizationField === false ? null : clip(input.organizationName, FACILITY_NAME_MAX),
    purpose: clip(input.purpose, FACILITY_PURPOSE_MAX),
    startAt: new Date(input.startAt).toISOString(),
    endAt: new Date(input.endAt).toISOString(),
    status: 'REQUESTED',
    quotedAmount: quoteAmount(rate, input.startAt, input.endAt),
    depositAmount: rate ? Number(rate.depositAmount) || 0 : 0,
    currency: rate?.currency || options.currency || 'USD',
    ...(method ? { manualPaymentMethodType: method } : {}),
  };
}

export function successText(options: FacilityRentalsOptions | undefined, bookingId: number | null): string {
  const template = options?.successMessage || FACILITY_RENTALS_TEXT.success;
  return template.replace('{id}', bookingId != null ? String(bookingId) : '').replace('#.', '.').replace(/\s{2,}/g, ' ');
}
