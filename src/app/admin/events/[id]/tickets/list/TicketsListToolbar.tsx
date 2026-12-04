'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { EventTicketTypeDTO } from '@/types';
import ManualSoldTicketModal from './ManualSoldTicketModal';
import { exportTicketsForEventServer } from './ApiServerActions';
import TenantPaymentReadinessBanner from '@/components/admin/TenantPaymentReadinessBanner';
import type { TenantPaymentReadiness } from '@/lib/payments/tenantPaymentReadiness';

interface TicketsListToolbarProps {
  eventId: number;
  tenantId?: string;
  ticketTypes: EventTicketTypeDTO[];
  paymentReadiness?: TenantPaymentReadiness | null;
  filters: {
    email?: string;
    transactionId?: string;
    name?: string;
    status?: string;
    q?: string;
  };
}

export default function TicketsListToolbar({
  eventId,
  tenantId,
  ticketTypes,
  paymentReadiness,
  filters,
}: TicketsListToolbarProps) {
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const salesBlocked = Boolean(paymentReadiness && !paymentReadiness.ready);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const rows = await exportTicketsForEventServer({
        eventId: String(eventId),
        email: filters.email,
        transactionId: filters.transactionId,
        name: filters.name,
        status: filters.status,
        q: filters.q,
      });
      const XLSX = await import('xlsx');
      const sheetData = rows.map((t) => ({
        ID: t.id,
        FirstName: t.firstName,
        LastName: t.lastName,
        Email: t.email,
        Phone: t.phone,
        Quantity: t.quantity,
        Total: t.finalAmount,
        Date: t.purchaseDate,
        Status: t.status,
        AdminComments: t.adminComments,
        TransactionReference: t.transactionReference,
        PaymentMethod: t.paymentMethod,
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Tickets');
      const date = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `event-${eventId}-tickets-${date}.xlsx`);
    } catch (err: any) {
      setExportError(err?.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mb-4 space-y-3">
      {salesBlocked ? <TenantPaymentReadinessBanner readiness={paymentReadiness} hardBlock /> : null}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              if (salesBlocked) return;
              setAddOpen(true);
            }}
            disabled={salesBlocked}
            className="flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed"
            title={
              salesBlocked
                ? 'Configure Stripe payment provider before adding sold tickets'
                : 'Add Sold Ticket'
            }
            aria-label="Add Sold Ticket"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <span className="font-semibold text-emerald-700">Add Sold Ticket</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="flex-shrink-0 h-14 rounded-xl bg-amber-100 hover:bg-amber-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50"
            title="Export Excel"
            aria-label="Export Excel"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-amber-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <span className="font-semibold text-amber-700">{exporting ? 'Exporting...' : 'Export Excel'}</span>
          </button>
        </div>
        {exportError && <p className="text-sm text-red-600">{exportError}</p>}
      </div>
      <ManualSoldTicketModal
        open={addOpen && !salesBlocked}
        eventId={eventId}
        tenantId={tenantId}
        ticketTypes={ticketTypes}
        onClose={() => setAddOpen(false)}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}
