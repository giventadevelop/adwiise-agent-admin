'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import {
  FacilityAvailabilityCalendar,
  formatFacilityIntervalTime,
  type FacilityDaySlot,
  type FacilitySlotDetailRow,
  type SfFacilityAvailabilityInterval,
} from '@adwiise/site-features/facility-rentals';
import '@adwiise/site-features/styles.css';
import {
  exportFacilityBookingsServer,
  fetchFacilityAvailabilityServer,
  fetchFacilityBookingByIdServer,
  patchFacilityBookingServer,
} from './ApiServerActions';
import {
  MAX_EXPORT_SPAN_DAYS,
  daysBetweenInclusive,
  monthYmdBounds,
  periodBounds,
} from './exportUtils';
import type { FacilityBookingStatus, FacilitySpaceDTO } from '@/types/facility';

function money(amount: number | null | undefined, currency = 'USD'): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

const BOOKING_STATUS_OPTIONS: FacilityBookingStatus[] = [
  'REQUESTED',
  'APPROVED',
  'DENIED',
  'DEPOSIT_PENDING',
  'CONFIRMED',
  'CANCELLED',
  'COMPLETED',
];

const BOOKING_STATUS_LABELS: Record<FacilityBookingStatus, string> = {
  REQUESTED: 'Requested',
  APPROVED: 'Approved',
  DENIED: 'Denied',
  DEPOSIT_PENDING: 'Deposit pending',
  CONFIRMED: 'Deposit received',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Payment received / Completed',
};

/**
 * Admin month calendar for one space (blackouts + bookings). Uses the shared package UI
 * with privacyMode off so staff can see booking labels when the API returns them.
 */
export default function AdminFacilityAvailabilityPanel({
  spaces,
  spaceId: controlledSpaceId,
  onSpaceChange,
}: {
  spaces: FacilitySpaceDTO[];
  /** Optional controlled space (e.g. deep-link from Booking inbox). */
  spaceId?: number | null;
  onSpaceChange?: (spaceId: number | null) => void;
}) {
  const searchParams = useSearchParams();
  const adminTenantId = useAdminTenantId();
  const activeSpaces = spaces.filter((s) => s.id != null);
  const [internalSpaceId, setInternalSpaceId] = useState<number | null>(
    activeSpaces.length === 1 ? Number(activeSpaces[0].id) : null,
  );

  const isControlled = controlledSpaceId !== undefined;
  const spaceId = isControlled ? controlledSpaceId ?? null : internalSpaceId;

  useEffect(() => {
    if (isControlled && controlledSpaceId != null) {
      setInternalSpaceId(controlledSpaceId);
    }
  }, [isControlled, controlledSpaceId]);

  const setSpaceId = (next: number | null) => {
    if (!isControlled) setInternalSpaceId(next);
    onSpaceChange?.(next);
  };

  const loadAvailability = useCallback(async (id: number, from: string, to: string) => {
    const rows = await fetchFacilityAvailabilityServer(id, from, to, adminTenantId);
    return rows as SfFacilityAvailabilityInterval[];
  }, [adminTenantId]);

  const selected = activeSpaces.find((s) => Number(s.id) === spaceId) || null;

  const now = useMemo(() => new Date(), []);
  const defaultMonth = monthYmdBounds(now.getFullYear(), now.getMonth());
  const [exportFrom, setExportFrom] = useState(defaultMonth.from);
  const [exportTo, setExportTo] = useState(defaultMonth.to);
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportOk, setExportOk] = useState<string | null>(null);

  const exportPageHref = useMemo(() => {
    const params = new URLSearchParams();
    const tenant = searchParams?.get('tenant');
    if (tenant) params.set('tenant', tenant);
    if (spaceId != null) params.set('spaceId', String(spaceId));
    if (exportFrom) params.set('from', exportFrom);
    if (exportTo) params.set('to', exportTo);
    if (exportStatus) params.set('status', exportStatus);
    const qs = params.toString();
    return qs ? `/admin/facilities/export?${qs}` : '/admin/facilities/export';
  }, [searchParams, spaceId, exportFrom, exportTo, exportStatus]);

  const resolveSlotDetails = useCallback(
    async (slot: FacilityDaySlot): Promise<FacilitySlotDetailRow[] | null> => {
      const tz = selected?.timezone || 'America/New_York';
      if (slot.kind !== 'booked' || slot.refId == null) return null;
      const booking = await fetchFacilityBookingByIdServer(Number(slot.refId), adminTenantId);
      if (!booking) return null;
      return [
        { label: 'Booking ID', value: String(booking.id ?? slot.refId) },
        { label: 'Status', value: booking.status || '—' },
        { label: 'Requester', value: booking.requesterName || slot.label || '—' },
        { label: 'Email', value: booking.requesterEmail || '—' },
        { label: 'Phone', value: booking.requesterPhone || '—' },
        { label: 'Organization', value: booking.organizationName || '—' },
        { label: 'Purpose', value: booking.purpose || '—' },
        {
          label: 'Start',
          value: formatFacilityIntervalTime(booking.startAt, tz),
        },
        {
          label: 'End',
          value: formatFacilityIntervalTime(booking.endAt, tz),
        },
        { label: 'Quoted', value: money(booking.quotedAmount, booking.currency || 'USD') },
        { label: 'Deposit', value: money(booking.depositAmount, booking.currency || 'USD') },
        { label: 'Space', value: selected?.name || String(booking.facilitySpaceId) },
      ];
    },
    [selected?.name, selected?.timezone, adminTenantId],
  );

  const onUpdateBookingStatus = useCallback(async (bookingId: number, status: string) => {
    await patchFacilityBookingServer(
      bookingId,
      { status: status as FacilityBookingStatus },
      adminTenantId
    );
  }, [adminTenantId]);

  async function handleDownload() {
    if (spaceId == null) {
      setExportError('Choose a space first.');
      return;
    }
    setExporting(true);
    setExportError(null);
    setExportOk(null);
    try {
      if (!exportFrom || !exportTo) {
        throw new Error('Choose both start and end dates.');
      }
      if (daysBetweenInclusive(exportFrom, exportTo) > MAX_EXPORT_SPAN_DAYS) {
        throw new Error(`Date range cannot exceed ${MAX_EXPORT_SPAN_DAYS} days.`);
      }
      const { fromIso, toIso, label } = periodBounds('custom', 0, 0, exportFrom, exportTo);
      const rows = await exportFacilityBookingsServer({
        fromIso,
        toIso,
        status: exportStatus || undefined,
        spaceId,
        tenantId: adminTenantId,
      });
      const XLSX = await import('xlsx');
      const sheetData = rows.map((b) => ({
        ID: b.id,
        Status: b.status,
        Space: selected?.name || b.facilitySpaceId,
        SpaceId: b.facilitySpaceId,
        RequesterName: b.requesterName,
        RequesterEmail: b.requesterEmail,
        RequesterPhone: b.requesterPhone || '',
        Organization: b.organizationName || '',
        Purpose: b.purpose || '',
        Start: b.startAt,
        End: b.endAt,
        QuotedAmount: b.quotedAmount,
        DepositAmount: b.depositAmount,
        Currency: b.currency || 'USD',
        CreatedAt: b.createdAt || '',
        UpdatedAt: b.updatedAt || '',
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Bookings');
      XLSX.writeFile(wb, `facility-bookings-${selected?.slug || spaceId}-${label}.xlsx`);
      setExportOk(`Exported ${rows.length} booking${rows.length === 1 ? '' : 's'}.`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="sf-root sf-facility-rentals rounded-xl p-1 space-y-4">
      <div className="sf-card sf-fr-form space-y-4">
        <div>
          <h2 className="sf-section-heading">Availability calendar</h2>
          <p className="sf-muted sf-small mt-1">
            Month view in the space timezone. Amber = closed (blackout). Green = open. Click a day for
            intervals; click a booked card (eye icon) to open booking details and edit status. Pick a
            tenant on Admin Home if you manage more than one.
          </p>
        </div>
        <div className="sf-fr-field-group sf-fr-field-group--schedule">
          <h3 className="sf-fr-field-group-title">Space</h3>
          <div className="sf-fr-field">
            <label htmlFor="admin-avail-space" className="sf-label">
              Choose a space
            </label>
            <select
              id="admin-avail-space"
              className="sf-input"
              value={spaceId ?? ''}
              onChange={(e) => setSpaceId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">Select a space…</option>
              {activeSpaces.map((s) => (
                <option key={s.id} value={s.id ?? ''}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {spaceId != null && selected ? (
          <FacilityAvailabilityCalendar
            spaceId={spaceId}
            spaceName={selected.name}
            timeZone={selected.timezone}
            loadAvailability={loadAvailability}
            privacyMode={false}
            allowInspectBusySlots
            resolveSlotDetails={resolveSlotDetails}
            onUpdateBookingStatus={onUpdateBookingStatus}
          />
        ) : (
          <p className="sf-muted sf-small">Choose a space to load its calendar.</p>
        )}
      </div>

      {spaceId != null ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="font-semibold text-lg text-amber-950">Export this calendar</h3>
            <p className="text-sm text-amber-900 mt-0.5">
              Downloads bookings for <strong>{selected?.name || `space #${spaceId}`}</strong> only.
              Max range {MAX_EXPORT_SPAN_DAYS} days. Use the link to open the full export page (right-click
              → new tab).
            </p>
          </div>
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-end">
            <div className="min-w-[10rem]">
              <label htmlFor="cal-export-from" className="block text-sm font-semibold text-amber-950 mb-1">
                Start date
              </label>
              <input
                id="cal-export-from"
                type="date"
                value={exportFrom}
                onChange={(e) => setExportFrom(e.target.value)}
                className="block w-full border border-amber-300 rounded-xl px-3 py-2 bg-white"
              />
            </div>
            <div className="min-w-[10rem]">
              <label htmlFor="cal-export-to" className="block text-sm font-semibold text-amber-950 mb-1">
                End date
              </label>
              <input
                id="cal-export-to"
                type="date"
                value={exportTo}
                onChange={(e) => setExportTo(e.target.value)}
                className="block w-full border border-amber-300 rounded-xl px-3 py-2 bg-white"
              />
            </div>
            <div className="min-w-[12rem]">
              <label htmlFor="cal-export-status" className="block text-sm font-semibold text-amber-950 mb-1">
                Status (optional)
              </label>
              <select
                id="cal-export-status"
                value={exportStatus}
                onChange={(e) => setExportStatus(e.target.value)}
                className="block w-full border border-amber-300 rounded-xl px-3 py-2 bg-white"
              >
                <option value="">All statuses</option>
                {BOOKING_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {BOOKING_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={exporting}
              className="h-12 px-5 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 font-semibold transition-all hover:scale-105 disabled:opacity-50"
            >
              {exporting ? 'Downloading…' : 'Download'}
            </button>
            <Link
              href={exportPageHref}
              className="h-12 px-5 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-semibold flex items-center transition-all hover:scale-105"
              title="Open full export page (right-click for new tab)"
            >
              Open export page
            </Link>
          </div>
          {exportError ? <p className="text-sm text-red-600">{exportError}</p> : null}
          {exportOk ? <p className="text-sm text-green-700">{exportOk}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
