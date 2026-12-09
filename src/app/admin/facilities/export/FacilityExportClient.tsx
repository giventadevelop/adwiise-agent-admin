'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import { exportFacilityBookingsServer } from '../ApiServerActions';
import {
  MAX_EXPORT_SPAN_DAYS,
  periodBounds,
  type ExportPeriodMode,
} from '../exportUtils';
import type { FacilityBookingStatus, FacilitySpaceDTO } from '@/types/facility';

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

const MONTH_NAMES = [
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

function tenantQuerySuffix(searchParams: URLSearchParams | null): string {
  const tenant = searchParams?.get('tenant');
  return tenant ? `?tenant=${encodeURIComponent(tenant)}` : '';
}

export default function FacilityExportClient({
  initialSpaces,
}: {
  initialSpaces: FacilitySpaceDTO[];
}) {
  const searchParams = useSearchParams();
  const adminTenantId = useAdminTenantId();
  const now = useMemo(() => new Date(), []);
  const initialFrom = searchParams?.get('from') || '';
  const initialTo = searchParams?.get('to') || '';
  const initialSpace = searchParams?.get('spaceId') || '';
  const initialStatus = searchParams?.get('status') || '';
  const hasPrefillRange = Boolean(initialFrom && initialTo);

  const [exportMode, setExportMode] = useState<ExportPeriodMode>(
    hasPrefillRange ? 'custom' : 'month'
  );
  const [exportYear, setExportYear] = useState(now.getFullYear());
  const [exportMonth, setExportMonth] = useState(now.getMonth());
  const [exportFrom, setExportFrom] = useState(initialFrom);
  const [exportTo, setExportTo] = useState(initialTo);
  const [exportStatus, setExportStatus] = useState(initialStatus);
  const [exportSpaceId, setExportSpaceId] = useState(initialSpace);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportOk, setExportOk] = useState<string | null>(null);

  const spaces = initialSpaces.filter((s) => s.id != null);
  const spaceLabel = (id: number) => spaces.find((s) => Number(s.id) === id)?.name || `Space #${id}`;

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    setExportOk(null);
    try {
      const { fromIso, toIso, label } = periodBounds(
        exportMode,
        exportYear,
        exportMonth,
        exportFrom,
        exportTo
      );
      const spaceIdNum = exportSpaceId ? Number(exportSpaceId) : null;
      const rows = await exportFacilityBookingsServer({
        fromIso,
        toIso,
        status: exportStatus || undefined,
        spaceId: spaceIdNum && Number.isFinite(spaceIdNum) ? spaceIdNum : null,
        tenantId: adminTenantId,
      });
      const XLSX = await import('xlsx');
      const sheetData = rows.map((b) => ({
        ID: b.id,
        Status: b.status,
        Space: spaceLabel(b.facilitySpaceId),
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
        DepositDueAt: b.depositDueAt || '',
        StripePaymentIntentId: b.stripePaymentIntentId || '',
        StripeChargeId: b.stripeChargeId || '',
        AdminNotes: b.adminNotes || '',
        CreatedAt: b.createdAt || '',
        UpdatedAt: b.updatedAt || '',
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Bookings');
      XLSX.writeFile(wb, `facility-bookings-${label}.xlsx`);
      setExportOk(`Exported ${rows.length} booking${rows.length === 1 ? '' : 's'} for ${label}.`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  }

  const backHref = `/admin/facilities${tenantQuerySuffix(searchParams)}`;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <AdminBackButton href={backHref} label="Back to Facility Rentals" />
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Export facility bookings</h1>
        <p className="text-gray-600 mt-1">
          Download Excel for a month, calendar year, financial year (Apr–Mar), or custom dates.
          Custom ranges cannot exceed {MAX_EXPORT_SPAN_DAYS} days.
        </p>
      </div>

      <div className="bg-white border border-amber-200 shadow-sm rounded-xl p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="export-mode" className="block text-sm font-semibold text-gray-800 mb-1">
              Period
            </label>
            <select
              id="export-mode"
              value={exportMode}
              onChange={(e) => setExportMode(e.target.value as ExportPeriodMode)}
              className="block w-full border border-gray-400 rounded-xl px-4 py-3 text-base"
            >
              <option value="month">Month</option>
              <option value="year">Calendar year</option>
              <option value="fy">Financial year (Apr–Mar)</option>
              <option value="custom">Custom range</option>
            </select>
          </div>

          {(exportMode === 'month' || exportMode === 'year' || exportMode === 'fy') && (
            <div>
              <label htmlFor="export-year" className="block text-sm font-semibold text-gray-800 mb-1">
                {exportMode === 'fy' ? 'FY start year' : 'Year'}
              </label>
              <select
                id="export-year"
                value={exportYear}
                onChange={(e) => setExportYear(Number(e.target.value))}
                className="block w-full border border-gray-400 rounded-xl px-4 py-3 text-base"
              >
                {[exportYear - 2, exportYear - 1, exportYear, exportYear + 1].map((y) => (
                  <option key={y} value={y}>
                    {exportMode === 'fy' ? `FY ${y}–${y + 1}` : y}
                  </option>
                ))}
              </select>
            </div>
          )}

          {exportMode === 'month' ? (
            <div>
              <label htmlFor="export-month" className="block text-sm font-semibold text-gray-800 mb-1">
                Month
              </label>
              <select
                id="export-month"
                value={exportMonth}
                onChange={(e) => setExportMonth(Number(e.target.value))}
                className="block w-full border border-gray-400 rounded-xl px-4 py-3 text-base"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {exportMode === 'custom' ? (
            <>
              <div>
                <label htmlFor="export-from" className="block text-sm font-semibold text-gray-800 mb-1">
                  From date
                </label>
                <input
                  id="export-from"
                  type="date"
                  value={exportFrom}
                  onChange={(e) => setExportFrom(e.target.value)}
                  className="block w-full border border-gray-400 rounded-xl px-4 py-3 text-base"
                />
              </div>
              <div>
                <label htmlFor="export-to" className="block text-sm font-semibold text-gray-800 mb-1">
                  To date
                </label>
                <input
                  id="export-to"
                  type="date"
                  value={exportTo}
                  onChange={(e) => setExportTo(e.target.value)}
                  className="block w-full border border-gray-400 rounded-xl px-4 py-3 text-base"
                />
              </div>
            </>
          ) : null}

          <div>
            <label htmlFor="export-space" className="block text-sm font-semibold text-gray-800 mb-1">
              Space (optional)
            </label>
            <select
              id="export-space"
              value={exportSpaceId}
              onChange={(e) => setExportSpaceId(e.target.value)}
              className="block w-full border border-gray-400 rounded-xl px-4 py-3 text-base"
            >
              <option value="">All spaces</option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id ?? ''}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="export-status" className="block text-sm font-semibold text-gray-800 mb-1">
              Status (optional)
            </label>
            <select
              id="export-status"
              value={exportStatus}
              onChange={(e) => setExportStatus(e.target.value)}
              className="block w-full border border-gray-400 rounded-xl px-4 py-3 text-base"
            >
              <option value="">All statuses</option>
              {BOOKING_STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {BOOKING_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {exportError ? <p className="text-sm text-red-600">{exportError}</p> : null}
        {exportOk ? <p className="text-sm text-green-700">{exportOk}</p> : null}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="flex-shrink-0 h-14 px-6 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-800 font-semibold transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
          >
            {exporting ? 'Exporting…' : 'Download Excel'}
          </button>
          <Link
            href={`/admin/facilities${tenantQuerySuffix(searchParams)}`}
            className="flex-shrink-0 h-14 px-6 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-semibold flex items-center transition-all hover:scale-105"
          >
            Open booking inbox
          </Link>
        </div>
      </div>
    </div>
  );
}
