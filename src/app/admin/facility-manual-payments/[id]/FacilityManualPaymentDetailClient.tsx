'use client';

import { useState } from 'react';
import Link from 'next/link';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { updateFacilityManualPaymentStatusServer } from '../../facilities/ApiServerActions';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import type { FacilityManualPaymentRequestDTO } from '@/types/facility';

function money(amount: number | null | undefined): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export default function FacilityManualPaymentDetailClient({
  initial,
}: {
  initial: FacilityManualPaymentRequestDTO;
}) {
  const adminTenantId = useAdminTenantId();
  const [row, setRow] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const backHref = adminTenantId
    ? `/admin/facility-manual-payments?tenant=${encodeURIComponent(adminTenantId)}`
    : '/admin/facility-manual-payments';

  async function mark(status: 'RECEIVED' | 'VOIDED' | 'CANCELLED') {
    if (row.id == null) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await updateFacilityManualPaymentStatusServer(row.id, status, {
        bookingId: row.facilityBookingId,
        voidReason: status === 'VOIDED' ? 'Voided by admin' : undefined,
        tenantId: adminTenantId,
      });
      setRow(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const rows: Array<{ label: string; value: string }> = [
    { label: 'ID', value: String(row.id ?? '—') },
    { label: 'Status', value: row.status },
    { label: 'Amount', value: money(row.amountDue) },
    { label: 'Method', value: row.manualPaymentMethodType },
    { label: 'Space ID', value: String(row.facilitySpaceId) },
    { label: 'Booking ID', value: row.facilityBookingId != null ? String(row.facilityBookingId) : '—' },
    { label: 'Requester', value: row.requesterName || '—' },
    { label: 'Email', value: row.requesterEmail || '—' },
    { label: 'Phone', value: row.requesterPhone || '—' },
    { label: 'Handle', value: row.paymentHandle || '—' },
    { label: 'Instructions', value: row.paymentInstructions || '—' },
    { label: 'Buyer notes', value: row.buyerNotes || '—' },
    { label: 'Received at', value: row.receivedAt || '—' },
    { label: 'Created', value: row.createdAt || '—' },
    { label: 'Updated', value: row.updatedAt || '—' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <AdminBackButton href={backHref} label="Back to facility payments" />
      <h1 className="text-2xl font-bold text-gray-900">Payment #{row.id}</h1>
      {error ? (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</div>
      ) : null}
      <table className="w-full border border-gray-300 rounded-lg overflow-hidden">
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.label} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
              <th className="text-left px-4 py-2 text-sm font-semibold text-gray-700 w-40">{r.label}</th>
              <td className="px-4 py-2 text-sm text-gray-900 whitespace-pre-wrap">{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-3">
        {row.status === 'REQUESTED' ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void mark('RECEIVED')}
              className="h-12 px-5 rounded-xl bg-green-100 hover:bg-green-200 text-green-800 font-semibold disabled:opacity-50"
            >
              Mark received
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void mark('VOIDED')}
              className="h-12 px-5 rounded-xl bg-red-100 hover:bg-red-200 text-red-800 font-semibold disabled:opacity-50"
            >
              Void
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void mark('CANCELLED')}
              className="h-12 px-5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold disabled:opacity-50"
            >
              Cancel
            </button>
          </>
        ) : null}
        {row.facilityBookingId != null ? (
          <Link
            href={`/admin/facilities?tab=bookings`}
            className="h-12 px-5 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-semibold flex items-center"
          >
            Open booking inbox
          </Link>
        ) : null}
      </div>
    </div>
  );
}
