'use client';

import { useState } from 'react';
import Link from 'next/link';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import { updateFacilityManualPaymentStatusServer } from '../../facilities/ApiServerActions';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import type { FacilityManualPaymentRequestDTO } from '@/types/facility';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';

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
    <div className="space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Facility Rentals', href: '/admin/facilities', tone: 'sky' },
          { label: 'Facility Manual Payments', href: backHref, tone: 'teal' },
          { label: `Payment #${row.id}`, tone: 'emerald' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        className=""
        title={`Payment #${row.id}`}
        description="Inspect offline facility deposit details and record status updates."
        badges={[
          { label: 'Facility payment', tone: 'emerald', uppercase: true },
          {
            label: row.status,
            tone: row.status === 'RECEIVED' ? 'emerald' : row.status === 'VOIDED' || row.status === 'CANCELLED' ? 'rose' : 'amber',
          },
          { label: money(row.amountDue), tone: 'teal' },
          ...(row.manualPaymentMethodType ? [{ label: row.manualPaymentMethodType, tone: 'indigo' as const }] : []),
        ]}
        actions={
          <>
            <AdminBackButton href={backHref} label="Back to facility payments" />
            {row.facilityBookingId != null ? (
              <Link
                href={`/admin/facilities?tab=bookings`}
                className="flex-shrink-0 h-14 px-5 rounded-xl bg-teal-100 hover:bg-teal-200 text-teal-800 font-semibold flex items-center gap-3 transition-all duration-300 hover:scale-105"
              >
                <span className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                  <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </span>
                Open booking inbox
              </Link>
            ) : null}
          </>
        }
      />
      {error ? (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800">{error}</div>
      ) : null}
      <AdminViewSectionCard
        title="Payment details"
        subtitle="Submitted amounts, method, requester contact, and timestamps."
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        }
      >
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full overflow-hidden">
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.label} className={i % 2 === 0 ? 'bg-white' : 'bg-teal-50/40'}>
                  <th className="text-left px-4 py-2.5 text-sm font-semibold text-gray-700 w-44">{r.label}</th>
                  <td className="px-4 py-2.5 text-sm text-gray-900 whitespace-pre-wrap">{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminViewSectionCard>
      {row.status === 'REQUESTED' ? (
        <AdminViewSectionCard
          title="Status actions"
          subtitle="Mark this offline deposit as received, voided, or cancelled."
          tone={ADMIN_VIEW_TONES.amber}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        >
          <div className="flex flex-wrap gap-3">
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
            <AdminLabeledIconButton
              label="Cancel"
              intent="cancel"
              size="sm"
              disabled={busy}
              onClick={() => void mark('CANCELLED')}
            />
          </div>
        </AdminViewSectionCard>
      ) : null}
    </div>
  );
}
