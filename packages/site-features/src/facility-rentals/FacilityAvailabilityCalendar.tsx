'use client';

import { useEffect, useMemo, useState } from 'react';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import {
  buildFacilityDaySlots,
  DEFAULT_FACILITY_TIMEZONE,
  facilityDayGridKind,
  facilityDayKey,
  facilityMonthRangeIso,
  facilityTimezoneLabel,
  formatFacilityIntervalTime,
  normalizeFacilityTimezone,
  suggestFacilityBookingWindows,
  type FacilityDayGridKind,
  type FacilityDaySlot,
} from './rules';
import type { SfFacilityAvailabilityInterval, SfFacilityLoadAvailability } from './types';

export interface FacilitySlotDetailRow {
  label: string;
  value: string;
}

/** Optional host resolver for richer booking/blackout rows in the detail modal. */
export type SfFacilityResolveSlotDetails = (
  slot: FacilityDaySlot,
) => Promise<FacilitySlotDetailRow[] | null> | FacilitySlotDetailRow[] | null;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_OPTIONS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface FacilityAvailabilityCalendarProps {
  spaceId: number;
  spaceName?: string;
  /** IANA timezone for this space (falls back to America/New_York). */
  timeZone?: string | null;
  loadAvailability: SfFacilityLoadAvailability;
  /** When true, booking titles stay generic (public visitors). */
  privacyMode?: boolean;
  /** Called with YYYY-MM-DD (in space TZ) when the visitor picks a day. */
  onSelectDay?: (ymd: string, kind: FacilityDayGridKind) => void;
  /** Apply a concrete ISO range into the booking form (available gap or suggestion). */
  onApplyRange?: (startIso: string, endIso: string) => void;
  /** Notify parent when month intervals load (for live overlap checks). */
  onIntervalsChange?: (intervals: SfFacilityAvailabilityInterval[]) => void;
  /** Length of each suggested window (hours). Default 1. */
  suggestionDurationHours?: number;
  /** Buffer hours around bookings when suggesting / carving Available. Default 1. */
  bufferHours?: number;
  /** Current form Start/End as ISO (highlight matching Available / Suggested tiles). */
  selectedRangeStartIso?: string | null;
  selectedRangeEndIso?: string | null;
  /**
   * When set (typical admin), booked/blackout cards open a detail modal.
   * Defaults to true when privacyMode is false.
   */
  allowInspectBusySlots?: boolean;
  /** Optional async enrichment for the detail modal (e.g. load full booking by refId). */
  resolveSlotDetails?: SfFacilityResolveSlotDetails;
  /** Admin: update booking status from the inspect modal (deposit → confirmed, etc.). */
  onUpdateBookingStatus?: (bookingId: number, status: string) => Promise<void>;
  /** Status choices for the inspect modal editor. */
  bookingStatusOptions?: string[];
  /** Friendly labels for status option values (e.g. CONFIRMED → Deposit received). */
  bookingStatusLabels?: Record<string, string>;
}

function monthCells(year: number, monthIndex0: number): Array<{ day: number | null; ymd: string | null }> {
  const first = new Date(year, monthIndex0, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const cells: Array<{ day: number | null; ymd: string | null }> = [];
  for (let i = 0; i < startPad; i++) cells.push({ day: null, ymd: null });
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(monthIndex0 + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push({ day: d, ymd: `${year}-${mm}-${dd}` });
  }
  while (cells.length % 7 !== 0) cells.push({ day: null, ymd: null });
  return cells;
}

function yearOptions(centerYear: number): number[] {
  const years: number[] = [];
  for (let y = centerYear - 1; y <= centerYear + 3; y++) years.push(y);
  return years;
}

/**
 * Month grid + day detail for one facility space.
 * Month cells highlight Closed (blackout) only; booked hours appear in the day panel with Available gaps.
 */
export default function FacilityAvailabilityCalendar({
  spaceId,
  spaceName,
  timeZone,
  loadAvailability,
  privacyMode = true,
  onSelectDay,
  onApplyRange,
  onIntervalsChange,
  suggestionDurationHours = 1,
  bufferHours = 1,
  selectedRangeStartIso = null,
  selectedRangeEndIso = null,
  allowInspectBusySlots,
  resolveSlotDetails,
  onUpdateBookingStatus,
  bookingStatusOptions = [
    'REQUESTED',
    'APPROVED',
    'DENIED',
    'DEPOSIT_PENDING',
    'CONFIRMED',
    'CANCELLED',
    'COMPLETED',
  ],
  bookingStatusLabels = {
    REQUESTED: 'Requested',
    APPROVED: 'Approved',
    DENIED: 'Denied',
    DEPOSIT_PENDING: 'Deposit pending',
    CONFIRMED: 'Deposit received',
    CANCELLED: 'Cancelled',
    COMPLETED: 'Payment received / Completed',
  },
}: FacilityAvailabilityCalendarProps) {
  const tz = normalizeFacilityTimezone(timeZone);
  const canInspect = allowInspectBusySlots ?? !privacyMode;
  const now = new Date();
  const todayYmd = facilityDayKey(now, tz);
  const initialYear = Number(todayYmd.slice(0, 4)) || now.getFullYear();
  const initialMonth = Number(todayYmd.slice(5, 7)) - 1;

  const [cursor, setCursor] = useState({
    year: Number.isFinite(initialMonth) ? initialYear : now.getFullYear(),
    month: Number.isFinite(initialMonth) && initialMonth >= 0 ? initialMonth : now.getMonth(),
  });
  const [intervals, setIntervals] = useState<SfFacilityAvailabilityInterval[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedYmd, setSelectedYmd] = useState<string | null>(todayYmd);
  const [inspectSlot, setInspectSlot] = useState<FacilityDaySlot | null>(null);
  const [inspectRows, setInspectRows] = useState<FacilitySlotDetailRow[]>([]);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [statusDraft, setStatusDraft] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const { from, to } = facilityMonthRangeIso(cursor.year, cursor.month, tz);
        const rows = await loadAvailability(spaceId, from, to);
        if (!cancelled) {
          const next = Array.isArray(rows) ? rows : [];
          setIntervals(next);
          onIntervalsChange?.(next);
        }
      } catch (e) {
        if (!cancelled) {
          setIntervals([]);
          onIntervalsChange?.([]);
          setError(e instanceof Error ? e.message : 'Could not load availability.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [spaceId, cursor.year, cursor.month, loadAvailability, tz, onIntervalsChange]);

  const cells = useMemo(() => monthCells(cursor.year, cursor.month), [cursor.year, cursor.month]);
  const years = useMemo(() => {
    const base = yearOptions(initialYear);
    if (!base.includes(cursor.year)) {
      return [...base, cursor.year].sort((a, b) => a - b);
    }
    return base;
  }, [initialYear, cursor.year]);

  const daySlots = useMemo(() => {
    if (!selectedYmd) return [];
    return buildFacilityDaySlots(intervals, selectedYmd, tz, {
      privacyMode,
      bufferHours: onApplyRange ? bufferHours : 0,
    });
  }, [intervals, selectedYmd, tz, privacyMode, bufferHours, onApplyRange]);

  const rangeSelected = (startIso: string, endIso: string) => {
    if (!selectedRangeStartIso || !selectedRangeEndIso) return false;
    return (
      new Date(selectedRangeStartIso).getTime() === new Date(startIso).getTime() &&
      new Date(selectedRangeEndIso).getTime() === new Date(endIso).getTime()
    );
  };

  const suggestions = useMemo(() => {
    if (!selectedYmd || !onApplyRange) return [];
    return suggestFacilityBookingWindows(intervals, selectedYmd, tz, {
      durationHours: suggestionDurationHours,
      bufferHours,
    });
  }, [intervals, selectedYmd, tz, suggestionDurationHours, bufferHours, onApplyRange]);

  const tzLabel = facilityTimezoneLabel(tz, now);

  const shiftMonth = (delta: number) => {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const pickDay = (ymd: string | null) => {
    if (!ymd) return;
    setSelectedYmd(ymd);
    const kind = facilityDayGridKind(intervals, ymd, tz);
    onSelectDay?.(ymd, kind);
  };

  const applyRange = (startIso: string, endIso: string) => {
    onApplyRange?.(startIso, endIso);
  };

  const defaultInspectRows = (slot: FacilityDaySlot): FacilitySlotDetailRow[] => {
    const rows: FacilitySlotDetailRow[] = [
      { label: 'Type', value: slot.kind === 'blackout' ? 'Closed (blackout)' : 'Booking' },
      { label: 'Title', value: slot.label || (slot.kind === 'blackout' ? 'Closed' : 'Booked') },
      {
        label: 'When (this day)',
        value: `${formatFacilityIntervalTime(slot.startAt, tz)} – ${formatFacilityIntervalTime(slot.endAt, tz)}`,
      },
    ];
    if (slot.sourceStartAt && slot.sourceEndAt) {
      rows.push({
        label: 'Full window',
        value: `${formatFacilityIntervalTime(slot.sourceStartAt, tz)} – ${formatFacilityIntervalTime(slot.sourceEndAt, tz)}`,
      });
    }
    if (slot.status) rows.push({ label: 'Status', value: String(slot.status) });
    if (slot.refId != null) rows.push({ label: 'Reference ID', value: String(slot.refId) });
    if (spaceName) rows.push({ label: 'Space', value: spaceName });
    rows.push({ label: 'Timezone', value: tzLabel });
    return rows;
  };

  const openInspect = async (slot: FacilityDaySlot) => {
    if (!canInspect) return;
    setInspectSlot(slot);
    setInspectRows(defaultInspectRows(slot));
    setStatusDraft(slot.status ? String(slot.status) : 'CONFIRMED');
    setStatusError(null);
    if (!resolveSlotDetails) return;
    setInspectLoading(true);
    try {
      const extra = await resolveSlotDetails(slot);
      if (extra && extra.length) {
        setInspectRows(extra);
        const statusRow = extra.find((r) => r.label.toLowerCase() === 'status');
        if (statusRow?.value) setStatusDraft(statusRow.value);
      }
    } catch {
      // keep default rows
    } finally {
      setInspectLoading(false);
    }
  };

  const closeInspect = () => {
    setInspectSlot(null);
    setInspectRows([]);
    setInspectLoading(false);
    setStatusError(null);
    setStatusSaving(false);
  };

  const saveInspectStatus = async () => {
    if (!inspectSlot || inspectSlot.refId == null || !onUpdateBookingStatus || !statusDraft) return;
    setStatusSaving(true);
    setStatusError(null);
    try {
      await onUpdateBookingStatus(Number(inspectSlot.refId), statusDraft);
      setInspectRows((prev) =>
        prev.map((row) => (row.label.toLowerCase() === 'status' ? { ...row, value: statusDraft } : row)),
      );
      setInspectSlot((prev) => (prev ? { ...prev, status: statusDraft } : prev));
    } catch (e) {
      setStatusError(e instanceof Error ? e.message : 'Could not update status.');
    } finally {
      setStatusSaving(false);
    }
  };

  useEffect(() => {
    if (!inspectSlot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeInspect();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [inspectSlot]);

  return (
    <div className="sf-fr-cal" data-sf-part="availability-calendar">
      <div className="sf-fr-cal-head sf-fr-summary-card sf-fr-summary-card--availability">
        <div className="sf-fr-summary-card-body">
          <h3 className="sf-fr-cal-title">Availability{spaceName ? ` · ${spaceName}` : ''}</h3>
          <p className="sf-fr-cal-tz sf-small" data-sf-part="calendar-timezone">
            Timezone: <span className="sf-strong">{tzLabel}</span>
          </p>
          <p className="sf-muted sf-small">
            Closed days are blackouts. Other days stay open on the grid even if some hours are booked — click a
            day to see booked and available times
            {onApplyRange
              ? `, then pick a free slot or suggestion. Available times keep a ${bufferHours}-hour cleanup buffer around bookings.`
              : '.'}
          </p>
        </div>
        <div className="sf-fr-cal-nav">
          <button type="button" className="sf-button sf-button--quiet sf-button--inline" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            ‹
          </button>
          <label className="sf-fr-cal-select-wrap sf-small">
            <span className="sf-sr-only">Month</span>
            <select
              className="sf-fr-cal-select"
              value={cursor.month}
              aria-label="Month"
              onChange={(e) => setCursor((c) => ({ ...c, month: Number(e.target.value) }))}
            >
              {MONTH_OPTIONS.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="sf-fr-cal-select-wrap sf-small">
            <span className="sf-sr-only">Year</span>
            <select
              className="sf-fr-cal-select"
              value={cursor.year}
              aria-label="Year"
              onChange={(e) => setCursor((c) => ({ ...c, year: Number(e.target.value) }))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="sf-button sf-button--quiet sf-button--inline" onClick={() => shiftMonth(1)} aria-label="Next month">
            ›
          </button>
        </div>
      </div>

      {error ? (
        <div className="sf-notice" role="status">
          {error}
        </div>
      ) : null}

      <div
        className={`sf-fr-cal-grid${loading ? ' is-loading' : ''}`}
        role="grid"
        aria-label={`Availability for ${MONTH_OPTIONS[cursor.month]} ${cursor.year}`}
      >
        {WEEKDAYS.map((d) => (
          <div key={d} className="sf-fr-cal-dow" role="columnheader">
            {d}
          </div>
        ))}
        {cells.map((cell, idx) => {
          if (!cell.ymd || cell.day == null) {
            return <div key={`e-${idx}`} className="sf-fr-cal-cell is-empty" />;
          }
          const kind = facilityDayGridKind(intervals, cell.ymd, tz);
          const selected = selectedYmd === cell.ymd;
          return (
            <button
              key={cell.ymd}
              type="button"
              role="gridcell"
              className={`sf-fr-cal-cell kind-${kind}${selected ? ' is-selected' : ''}`}
              aria-label={`${cell.ymd}, ${kind === 'blackout' ? 'Closed' : 'Open'}`}
              aria-pressed={selected}
              onClick={() => pickDay(cell.ymd)}
            >
              <span className="sf-fr-cal-daynum">{cell.day}</span>
              {kind === 'blackout' ? <span className="sf-fr-cal-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      <div className="sf-fr-cal-legend sf-small" aria-hidden="true">
        <span>
          <i className="sf-fr-cal-swatch kind-free" /> Open
        </span>
        <span>
          <i className="sf-fr-cal-swatch kind-blackout" /> Closed
        </span>
      </div>

      <div className="sf-fr-cal-detail" aria-live="polite">
        <h4 className="sf-fr-cal-detail-title">
          {selectedYmd
            ? (() => {
                try {
                  return formatInTimeZone(
                    fromZonedTime(`${selectedYmd}T12:00:00`, tz),
                    tz,
                    'EEEE, MMMM d, yyyy',
                  );
                } catch {
                  return selectedYmd;
                }
              })()
            : 'Select a day'}
        </h4>
        {selectedYmd ? (
          <p className="sf-muted sf-small sf-fr-cal-detail-sub">
            Times shown in {tzLabel}. Available = open for a request; Booked / Closed = already taken
            {onApplyRange
              ? `; gray Cleanup buffer = ${bufferHours}-hour turnover around bookings (not bookable).`
              : '.'}
          </p>
        ) : null}
        {loading ? (
          <p className="sf-muted sf-small">Loading…</p>
        ) : daySlots.length === 0 ? (
          <p className="sf-muted sf-small">No schedule for this day.</p>
        ) : (
          <ul className="sf-fr-cal-intervals">
            {daySlots.map((slot, i) => {
              const timeLabel = `${formatFacilityIntervalTime(slot.startAt, tz)} – ${formatFacilityIntervalTime(slot.endAt, tz)}`;
              if (slot.kind === 'buffer') {
                return (
                  <li key={`${slot.kind}-${slot.startAt}-${i}`} className="is-buffer">
                    <span className="sf-fr-cal-iv-label">{slot.label || 'Cleanup buffer'}</span>
                    <span className="sf-muted sf-small">{timeLabel}</span>
                    <span className="sf-fr-cal-slot-note sf-small">
                      Not bookable — cleanup time before/after a booking
                    </span>
                  </li>
                );
              }
              if (slot.kind === 'available' && onApplyRange) {
                const selected = rangeSelected(slot.startAt, slot.endAt);
                return (
                  <li
                    key={`${slot.kind}-${slot.startAt}-${i}`}
                    className={`is-available is-clickable${selected ? ' is-selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="sf-fr-cal-slot-btn"
                      aria-pressed={selected}
                      onClick={() => applyRange(slot.startAt, slot.endAt)}
                    >
                      <span className="sf-fr-cal-iv-label">{slot.label || 'Available'}</span>
                      <span className="sf-muted sf-small">{timeLabel}</span>
                      <span className="sf-fr-cal-slot-action">{selected ? 'Selected' : 'Use this time'}</span>
                    </button>
                  </li>
                );
              }
              if ((slot.kind === 'booked' || slot.kind === 'blackout') && canInspect) {
                const isBooking = slot.kind === 'booked';
                return (
                  <li
                    key={`${slot.kind}-${slot.startAt}-${i}`}
                    className={`${isBooking ? 'is-booking' : 'is-blackout'} is-clickable sf-fr-cal-busy-card`}
                  >
                    <button
                      type="button"
                      className={`sf-fr-cal-slot-btn ${isBooking ? 'sf-fr-cal-slot-btn--booking' : 'sf-fr-cal-slot-btn--blackout'}`}
                      onClick={() => void openInspect(slot)}
                      aria-label={`${slot.label || (isBooking ? 'Booking' : 'Closed')}, ${timeLabel}. View details`}
                    >
                      <span className="sf-fr-cal-slot-action" aria-hidden="true">
                        <svg
                          className="sf-fr-cal-slot-eye"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                          />
                        </svg>
                        <span className="sf-fr-cal-slot-action-label">View</span>
                      </span>
                      <span className="sf-fr-cal-busy-badge">
                        {isBooking ? 'Booked' : 'Closed'}
                      </span>
                      <span className="sf-fr-cal-iv-label">{slot.label || (isBooking ? 'Booked' : 'Closed')}</span>
                      <span className="sf-fr-cal-busy-time">{timeLabel}</span>
                      {slot.status && !privacyMode ? (
                        <span className="sf-fr-cal-busy-status">{slot.status}</span>
                      ) : null}
                      <span className="sf-fr-cal-slot-note sf-small">
                        {isBooking ? 'Cannot book during this time' : 'Closed — not bookable'}
                      </span>
                    </button>
                  </li>
                );
              }
              return (
                <li
                  key={`${slot.kind}-${slot.startAt}-${i}`}
                  className={
                    slot.kind === 'blackout'
                      ? 'is-blackout'
                      : slot.kind === 'booked'
                        ? 'is-booking'
                        : slot.kind === 'buffer'
                          ? 'is-buffer'
                          : 'is-available'
                  }
                >
                  <span className="sf-fr-cal-iv-label">{slot.label || slot.kind}</span>
                  <span className="sf-muted sf-small">{timeLabel}</span>
                  {slot.kind === 'booked' ? (
                    <span className="sf-fr-cal-slot-note sf-small">Cannot book during this time</span>
                  ) : null}
                  {slot.kind === 'blackout' ? (
                    <span className="sf-fr-cal-slot-note sf-small">Closed — not bookable</span>
                  ) : null}
                  {slot.kind === 'buffer' ? (
                    <span className="sf-fr-cal-slot-note sf-small">
                      Not bookable — cleanup time before/after a booking
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {suggestions.length > 0 ? (
          <div className="sf-fr-cal-suggestions" data-sf-part="suggested-slots">
            <h5 className="sf-fr-cal-suggestions-title">Suggested times</h5>
            <p className="sf-muted sf-small sf-fr-cal-suggestions-sub">
              Free windows with a {bufferHours}-hour buffer from existing bookings. Click one to fill Start and End.
            </p>
            <div className="sf-fr-cal-suggestion-list">
              {suggestions.map((s) => {
                const selected = rangeSelected(s.startAt, s.endAt);
                return (
                  <button
                    key={`${s.startAt}-${s.endAt}`}
                    type="button"
                    className={`sf-fr-cal-suggestion${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => applyRange(s.startAt, s.endAt)}
                  >
                    <span className="sf-fr-cal-suggestion-time">
                      {formatFacilityIntervalTime(s.startAt, tz)} – {formatFacilityIntervalTime(s.endAt, tz)}
                    </span>
                    <span className="sf-fr-cal-suggestion-meta">
                      {selected ? 'Selected · ' : ''}
                      {s.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {inspectSlot ? (
        <div
          className="sf-fr-cal-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sf-fr-cal-modal-title"
          data-sf-part="busy-slot-modal"
        >
          <button type="button" className="sf-fr-cal-modal-backdrop" aria-label="Close details" onClick={closeInspect} />
          <div className="sf-fr-cal-modal-panel">
            <header
              className={`sf-fr-cal-modal-head ${
                inspectSlot.kind === 'blackout' ? 'sf-fr-cal-modal-head--blackout' : 'sf-fr-cal-modal-head--booking'
              }`}
            >
              <div>
                <p className="sf-fr-cal-modal-kicker">
                  {inspectSlot.kind === 'blackout' ? 'Closed period' : 'Booking details'}
                </p>
                <h3 id="sf-fr-cal-modal-title" className="sf-fr-cal-modal-title">
                  {inspectSlot.label || (inspectSlot.kind === 'blackout' ? 'Closed' : 'Booked')}
                </h3>
              </div>
              <button type="button" className="sf-fr-cal-modal-close" onClick={closeInspect} aria-label="Close">
                &times;
              </button>
            </header>
            <div className="sf-fr-cal-modal-body">
              {inspectLoading ? <p className="sf-muted sf-small">Loading details…</p> : null}
              <dl className="sf-fr-cal-modal-dl">
                {inspectRows.map((row) => (
                  <div key={row.label} className="sf-fr-cal-modal-row">
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
              {inspectSlot.kind === 'booked' && onUpdateBookingStatus && inspectSlot.refId != null ? (
                <div className="sf-fr-cal-modal-edit">
                  <h4 className="sf-fr-cal-modal-edit-title">Edit status</h4>
                  <p className="sf-muted sf-small">
                    Change status manually (e.g. DEPOSIT_PENDING → CONFIRMED when deposit was received).
                  </p>
                  <div className="sf-fr-cal-modal-edit-row">
                    <label htmlFor="sf-fr-cal-status" className="sf-sr-only">
                      Booking status
                    </label>
                    <select
                      id="sf-fr-cal-status"
                      className="sf-input"
                      value={statusDraft}
                      onChange={(e) => setStatusDraft(e.target.value)}
                    >
                      {bookingStatusOptions.map((s) => (
                        <option key={s} value={s}>
                          {bookingStatusLabels[s] ?? s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="sf-button sf-button--primary"
                      disabled={statusSaving || !statusDraft}
                      onClick={() => void saveInspectStatus()}
                    >
                      {statusSaving ? 'Saving…' : 'Save status'}
                    </button>
                  </div>
                  {statusError ? <p className="sf-fr-cal-modal-edit-error">{statusError}</p> : null}
                </div>
              ) : null}
              {inspectSlot.kind === 'booked' ? (
                <p className="sf-fr-cal-modal-footnote">
                  This time is already reserved. Choose an Available slot or a suggested time instead.
                </p>
              ) : (
                <p className="sf-fr-cal-modal-footnote">
                  This period is closed for bookings (blackout / maintenance / holiday).
                </p>
              )}
            </div>
            <footer className="sf-fr-cal-modal-foot">
              <button type="button" className="sf-button sf-button--primary" onClick={closeInspect}>
                Close
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export { DEFAULT_FACILITY_TIMEZONE };
