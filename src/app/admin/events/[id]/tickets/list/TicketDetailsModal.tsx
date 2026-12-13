'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/Modal';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import type { EventTicketTransactionDTO } from '@/types';

interface TicketDetailsModalProps {
  open: boolean;
  onClose: () => void;
  transaction: EventTicketTransactionDTO | null;
}

interface TransactionItem {
  id: number;
  ticketTypeId: number;
  ticketTypeName?: string;
  quantity: number;
  pricePerUnit: number;
  totalAmount: number;
}

interface LinkedManualPayment {
  id?: number;
  status?: string;
  paymentHandle?: string;
  paymentInstructions?: string;
  buyerNotes?: string;
  manualPaymentMethodType?: string;
  paymentMethodType?: string;
  requesterName?: string;
  requesterEmail?: string;
  requesterPhone?: string;
}

function formatCurrency(amount?: number | null) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatPaymentMethod(value?: string | null) {
  if (!value) return null;
  const methodMap: Record<string, string> = {
    ZELLE_MANUAL: 'Zelle',
    VENMO_MANUAL: 'Venmo',
    CASH_APP_MANUAL: 'Cash App',
    PAYPAL_MANUAL: 'PayPal',
    CASH: 'Cash',
    CHECK: 'Check',
    OTHER_MANUAL: 'Other',
    STRIPE: 'Stripe',
    card: 'Card',
  };
  return methodMap[value] || value.replace(/_/g, ' ');
}

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as any).content)) {
    return (data as { content: T[] }).content;
  }
  if (data && typeof data === 'object' && Array.isArray((data as any).payments)) {
    return (data as { payments: T[] }).payments;
  }
  if (data && typeof data === 'object' && (data as any).id != null) return [data as T];
  return [];
}

function ticketTypeLabel(item: TransactionItem): string {
  const idLabel = item.ticketTypeId != null ? `#${item.ticketTypeId}` : null;
  const name = item.ticketTypeName?.trim();
  if (name && idLabel) return `${name} (${idLabel})`;
  if (name) return name;
  return idLabel ? `Ticket Type ${idLabel}` : 'Unknown ticket type';
}

/** Resolve display names for line items (API often returns ticketTypeId only). */
async function enrichWithTicketTypeNames(
  items: TransactionItem[],
  eventId?: number | null
): Promise<TransactionItem[]> {
  if (items.length === 0) return items;

  const nameById: Record<number, string> = {};
  for (const item of items) {
    const nestedName = (item as TransactionItem & { ticketType?: { name?: string } }).ticketType
      ?.name;
    if (item.ticketTypeName?.trim()) {
      nameById[item.ticketTypeId] = item.ticketTypeName.trim();
    } else if (nestedName?.trim()) {
      nameById[item.ticketTypeId] = nestedName.trim();
    }
  }

  const missingIds = [
    ...new Set(
      items
        .map((i) => i.ticketTypeId)
        .filter((id): id is number => id != null && !nameById[id])
    ),
  ];

  if (missingIds.length > 0 && eventId != null) {
    try {
      const res = await fetch(
        `/api/proxy/event-ticket-types?eventId.equals=${eventId}&size=200`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = await res.json();
        const types = normalizeList<{ id?: number; name?: string }>(data);
        for (const t of types) {
          if (t.id != null && t.name?.trim()) nameById[t.id] = t.name.trim();
        }
      }
    } catch {
      // fall through to per-id lookup
    }
  }

  const stillMissing = missingIds.filter((id) => !nameById[id]);
  if (stillMissing.length > 0) {
    await Promise.all(
      stillMissing.map(async (id) => {
        try {
          const res = await fetch(`/api/proxy/event-ticket-types/${id}`, {
            cache: 'no-store',
          });
          if (!res.ok) return;
          const t = await res.json();
          if (t?.name?.trim()) nameById[id] = t.name.trim();
        } catch {
          // keep fallback label
        }
      })
    );
  }

  return items.map((item) => ({
    ...item,
    ticketTypeName:
      item.ticketTypeName?.trim() ||
      (item as TransactionItem & { ticketType?: { name?: string } }).ticketType?.name?.trim() ||
      nameById[item.ticketTypeId],
  }));
}

function statusBadgeClass(status?: string | null) {
  const s = (status || '').toUpperCase();
  if (s === 'COMPLETED') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (s === 'REFUNDED') return 'bg-red-100 text-red-800 border-red-300';
  if (s === 'CANCELLED') return 'bg-orange-100 text-orange-800 border-orange-300';
  if (s === 'TEST_DATA') return 'bg-amber-100 text-amber-900 border-amber-400';
  if (s === 'DISPUTE') return 'bg-orange-200 text-orange-950 border-orange-500';
  if (s.includes('PENDING')) return 'bg-amber-100 text-amber-800 border-amber-300';
  return 'bg-blue-100 text-blue-800 border-blue-300';
}

function Field({
  label,
  value,
  accent = 'slate',
}: {
  label: string;
  value: React.ReactNode;
  accent?: 'slate' | 'teal' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'violet';
}) {
  const accents: Record<string, string> = {
    slate: 'border-slate-200 bg-white',
    teal: 'border-teal-200 bg-teal-50/60',
    indigo: 'border-indigo-200 bg-indigo-50/60',
    emerald: 'border-emerald-200 bg-emerald-50/60',
    amber: 'border-amber-200 bg-amber-50/60',
    rose: 'border-rose-200 bg-rose-50/60',
    violet: 'border-violet-200 bg-violet-50/60',
  };
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${accents[accent]}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-gray-900 break-words">{value}</div>
    </div>
  );
}

export default function TicketDetailsModal({ open, onClose, transaction }: TicketDetailsModalProps) {
  const [transactionItems, setTransactionItems] = useState<TransactionItem[]>([]);
  const [manualPayment, setManualPayment] = useState<LinkedManualPayment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && transaction?.id) {
      void loadDetails();
    } else {
      setTransactionItems([]);
      setManualPayment(null);
    }
  }, [open, transaction?.id]);

  const loadDetails = async () => {
    if (!transaction?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [itemsRes, mpRes] = await Promise.all([
        fetch(
          `/api/proxy/event-ticket-transaction-items?transactionId.equals=${transaction.id}`,
          { cache: 'no-store' }
        ),
        fetch(
          `/api/proxy/manual-payments?ticketTransactionId.equals=${transaction.id}&size=5`,
          { cache: 'no-store' }
        ),
      ]);

      if (!itemsRes.ok) throw new Error('Failed to fetch transaction items');
      const items = await itemsRes.json();
      const normalized = normalizeList<TransactionItem>(items);
      setTransactionItems(
        await enrichWithTicketTypeNames(normalized, transaction.eventId)
      );

      if (mpRes.ok) {
        const payments = normalizeList<LinkedManualPayment>(await mpRes.json());
        setManualPayment(payments[0] || null);
      } else {
        setManualPayment(null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load ticket details');
    } finally {
      setLoading(false);
    }
  };

  const isStripe = Boolean(transaction?.stripePaymentIntentId);

  const displayName = useMemo(() => {
    if (!transaction) return '—';
    const fromTxn = `${transaction.firstName || ''} ${transaction.lastName || ''}`.trim();
    if (fromTxn) return fromTxn;
    if (manualPayment?.requesterName?.trim()) return manualPayment.requesterName.trim();
    return '—';
  }, [transaction, manualPayment]);

  const displayPhone = transaction?.phone?.trim() || manualPayment?.requesterPhone?.trim() || '—';
  const displayEmail = transaction?.email?.trim() || manualPayment?.requesterEmail?.trim() || '—';

  const paymentMethodRaw =
    transaction?.paymentMethod ||
    manualPayment?.manualPaymentMethodType ||
    manualPayment?.paymentMethodType ||
    (isStripe ? 'STRIPE' : null);
  const paymentMethodLabel = formatPaymentMethod(paymentMethodRaw) || '—';

  const paymentReference =
    transaction?.paymentReference ||
    manualPayment?.paymentHandle ||
    (manualPayment?.id != null ? `MP-${manualPayment.id}` : null) ||
    '—';

  if (!open || !transaction) return null;

  return (
    <Modal open={open} onClose={onClose} title="Ticket Details">
      <div className="-mx-1 space-y-4">
        <div className="rounded-2xl bg-gradient-to-r from-teal-500 via-cyan-500 to-indigo-500 p-[1px] shadow-md">
          <div className="rounded-2xl bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-600">Transaction</p>
              <h2 className="text-xl font-bold text-gray-900">#{transaction.id}</h2>
            </div>
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${statusBadgeClass(transaction.status)}`}
            >
              {transaction.status || 'UNKNOWN'}
            </span>
          </div>
        </div>

        <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-indigo-800">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </span>
            Buyer
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Name" value={displayName} accent="indigo" />
            <Field label="Email" value={displayEmail} accent="indigo" />
            <Field label="Phone" value={displayPhone} accent="violet" />
            <Field
              label="Purchase Date"
              value={transaction.purchaseDate ? new Date(transaction.purchaseDate).toLocaleString() : '—'}
              accent="violet"
            />
          </div>
        </section>

        {manualPayment?.buyerNotes?.trim() && (
          <section className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-cyan-50 p-4">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-sky-800">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                  />
                </svg>
              </span>
              Buyer Notes
            </h3>
            <p className="mb-2 text-xs text-sky-700">
              Provided by the buyer at manual-payment checkout — separate from admin comments.
            </p>
            <div className="rounded-xl border border-sky-200 bg-white px-4 py-3 text-sm text-gray-900 whitespace-pre-wrap break-words min-h-[4.5rem] max-h-48 overflow-y-auto">
              {manualPayment.buyerNotes.trim()}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-800">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 8h10M7 12h6m-6 4h10M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z"
                />
              </svg>
            </span>
            Admin Comments
          </h3>
          <p className="mb-2 text-xs text-amber-700">Internal only — not shown to the ticket buyer.</p>
          <div className="rounded-xl border border-amber-200 bg-white px-4 py-3 text-sm text-gray-900 whitespace-pre-wrap break-words min-h-[6rem] max-h-48 overflow-y-auto">
            {transaction.adminComments?.trim() ? (
              transaction.adminComments
            ) : (
              <span className="font-normal text-gray-500">None</span>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-800">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </span>
            Payment
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field
              label="Payment Method"
              value={
                <span className="inline-flex items-center rounded-lg bg-emerald-100 px-2 py-1 text-emerald-800 border border-emerald-200">
                  {paymentMethodLabel}
                </span>
              }
              accent="emerald"
            />
            <Field
              label="Payment Reference"
              value={
                paymentReference !== '—' ? (
                  paymentReference
                ) : (
                  <span className="font-normal text-gray-500">
                    Not set — optional external proof (Zelle/Venmo confirmation or handle)
                  </span>
                )
              }
              accent="teal"
            />
            <Field label="Transaction Reference" value={transaction.transactionReference || '—'} accent="teal" />
            <Field
              label="Stripe Payment Status"
              value={transaction.stripePaymentStatus || (isStripe ? '—' : 'N/A (manual)')}
              accent="emerald"
            />
            {manualPayment && (
              <>
                <Field
                  label="Manual Payment Status"
                  value={manualPayment.status || '—'}
                  accent="violet"
                />
                <Field
                  label="Manual Payment ID"
                  value={manualPayment.id != null ? String(manualPayment.id) : '—'}
                  accent="violet"
                />
              </>
            )}
            {isStripe && (
              <>
                <Field label="Stripe Payment Intent" value={transaction.stripePaymentIntentId || '—'} accent="indigo" />
                <Field label="Stripe Checkout Session" value={transaction.stripeCheckoutSessionId || '—'} accent="indigo" />
              </>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-800">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
            Amounts
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Field label="Quantity" value={transaction.quantity} accent="amber" />
            <Field label="Price / Unit" value={formatCurrency(transaction.pricePerUnit)} accent="amber" />
            <Field label="Subtotal" value={formatCurrency(transaction.totalAmount)} accent="amber" />
            <Field label="Tax" value={formatCurrency(transaction.taxAmount)} accent="amber" />
            <Field label="Discount" value={formatCurrency(transaction.discountAmount)} accent="rose" />
            <Field label="Final Amount" value={formatCurrency(transaction.finalAmount)} accent="emerald" />
          </div>
          {(transaction.discountAmount || 0) > 0 && (
            <div className="mt-3 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
              Discount applied{transaction.discountCodeId ? ` (code id ${transaction.discountCodeId})` : ''}: −
              {formatCurrency(transaction.discountAmount)}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50 via-white to-sky-50 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-cyan-800">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-100 text-cyan-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
            </span>
            Ticket Line Items
          </h3>

          {loading && (
            <div className="flex items-center justify-center py-6 text-cyan-700">
              <svg className="mr-2 h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Loading ticket details...
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}
          {!loading && !error && transactionItems.length === 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              No ticket line items found for this transaction.
            </div>
          )}
          {!loading && !error && transactionItems.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-cyan-200">
              <table className="min-w-full divide-y divide-cyan-100">
                <thead className="bg-cyan-100/70">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-bold text-cyan-900">Ticket Type</th>
                    <th className="px-3 py-2 text-left text-xs font-bold text-cyan-900">Qty</th>
                    <th className="px-3 py-2 text-left text-xs font-bold text-cyan-900">Unit</th>
                    <th className="px-3 py-2 text-left text-xs font-bold text-cyan-900">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-50 bg-white">
                  {transactionItems.map((item) => (
                    <tr key={item.id} className="hover:bg-cyan-50/50">
                      <td className="px-3 py-2 text-sm text-gray-800">
                        {ticketTypeLabel(item)}
                      </td>
                      <td className="px-3 py-2 text-sm text-gray-800">{item.quantity}</td>
                      <td className="px-3 py-2 text-sm text-gray-800">{formatCurrency(item.pricePerUnit)}</td>
                      <td className="px-3 py-2 text-sm font-semibold text-gray-900">
                        {formatCurrency(item.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {(transaction.status || '').toUpperCase() === 'REFUNDED' && (
          <section className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 to-red-50 p-4">
            <h3 className="mb-2 text-sm font-bold text-rose-800">Refund</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Refund Amount" value={formatCurrency(transaction.refundAmount)} accent="rose" />
              <Field
                label="Refund Date"
                value={transaction.refundDate ? new Date(transaction.refundDate).toLocaleString() : '—'}
                accent="rose"
              />
              <Field label="Refund Reason" value={transaction.refundReason || '—'} accent="rose" />
            </div>
          </section>
        )}

        <div className="flex justify-end pt-1">
          <AdminLabeledIconButton label="Close" intent="cancel" onClick={onClose} />
        </div>
      </div>
    </Modal>
  );
}
