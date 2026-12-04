'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Modal } from '@/components/Modal';
import type { EventTicketTransactionDTO } from '@/types';
import { updateTicketTransactionServer } from './ApiServerActions';

const STATUS_OPTIONS = ['PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED', 'TEST_DATA', 'DISPUTE'] as const;
const MANUAL_PAYMENT_METHODS = [
  'CASH',
  'ZELLE_MANUAL',
  'VENMO_MANUAL',
  'CASH_APP_MANUAL',
  'CHECK',
  'OTHER_MANUAL',
] as const;

interface TicketEditModalProps {
  open: boolean;
  ticket: EventTicketTransactionDTO | null;
  onClose: () => void;
  onSaved: () => void;
}

function formatCurrency(amount?: number | null) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

export default function TicketEditModal({ open, ticket, onClose, onSaved }: TicketEditModalProps) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    status: 'PENDING',
    paymentMethod: 'CASH',
    paymentReference: '',
    adminComments: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Buyer notes from linked manual payment (read-only; not on the ticket PATCH payload). */
  const [buyerNotes, setBuyerNotes] = useState('');
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>>({});

  useEffect(() => {
    if (!open) {
      setBuyerNotes('');
      return;
    }
    if (!ticket) return;

    let cancelled = false;

    const hydrate = async () => {
      let paymentMethod =
        ticket.paymentMethod || (ticket.stripePaymentIntentId ? 'STRIPE' : '');
      let paymentReference = ticket.paymentReference || '';
      let firstName = ticket.firstName || '';
      let lastName = ticket.lastName || '';
      let phone = ticket.phone || '';
      let email = ticket.email || '';
      let linkedBuyerNotes = '';

      // Manual checkout often stores method/handle/notes on linked manual-payment, not the transaction.
      if (!ticket.stripePaymentIntentId && ticket.id) {
        try {
          const mpRes = await fetch(
            `/api/proxy/manual-payments?ticketTransactionId.equals=${ticket.id}&size=5`,
            { cache: 'no-store' }
          );
          if (mpRes.ok) {
            const data = await mpRes.json();
            const payments = Array.isArray(data)
              ? data
              : Array.isArray(data?.payments)
                ? data.payments
                : Array.isArray(data?.content)
                  ? data.content
                  : data?.id != null
                    ? [data]
                    : [];
            const mp = payments[0];
            if (mp) {
              if (!paymentMethod) {
                paymentMethod =
                  mp.manualPaymentMethodType || mp.paymentMethodType || paymentMethod;
              }
              if (!paymentReference && mp.paymentHandle) {
                paymentReference = mp.paymentHandle;
              }
              if (!phone && mp.requesterPhone) phone = mp.requesterPhone;
              if (!email && mp.requesterEmail) email = mp.requesterEmail;
              if ((!firstName || !lastName) && mp.requesterName) {
                const parts = String(mp.requesterName).trim().split(/\s+/);
                if (!firstName) firstName = parts[0] || '';
                if (!lastName) lastName = parts.slice(1).join(' ') || '';
              }
              if (typeof mp.buyerNotes === 'string' && mp.buyerNotes.trim()) {
                linkedBuyerNotes = mp.buyerNotes.trim();
              }
            }
          }
        } catch {
          // Keep transaction fields if enrichment fails
        }
      }

      if (cancelled) return;
      setBuyerNotes(linkedBuyerNotes);
      setForm({
        firstName,
        lastName,
        email,
        phone,
        status: (ticket.status || 'PENDING').toUpperCase(),
        paymentMethod: paymentMethod || 'CASH',
        paymentReference,
        adminComments: ticket.adminComments || '',
      });
      setErrors({});
      setShowErrors(false);
      setSaveError(null);
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [ticket, open]);

  const isStripeTicket = Boolean(ticket?.stripePaymentIntentId);
  const getErrorCount = () => Object.keys(errors).length;

  const scrollToFirstError = (errorObj?: Record<string, string>) => {
    const errorsToUse = errorObj || errors;
    const firstErrorField = Object.keys(errorsToUse)[0];
    if (firstErrorField && fieldRefs.current[firstErrorField]) {
      fieldRefs.current[firstErrorField]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => fieldRefs.current[firstErrorField]?.focus(), 100);
    }
  };

  const validateField = (fieldName: string) => {
    const next = { ...errors };
    if (fieldName === 'firstName' && !form.firstName.trim()) next.firstName = 'First name is required';
    else if (fieldName === 'firstName') delete next.firstName;
    if (fieldName === 'lastName' && !form.lastName.trim()) next.lastName = 'Last name is required';
    else if (fieldName === 'lastName') delete next.lastName;
    if (fieldName === 'email') {
      if (!form.email.trim()) next.email = 'Email is required';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email';
      else delete next.email;
    }
    setErrors(next);
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.firstName.trim()) errs.firstName = 'First name is required';
    if (!form.lastName.trim()) errs.lastName = 'Last name is required';
    if (!form.email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email';
    const hasErrors = Object.keys(errs).length > 0;
    if (hasErrors) {
      flushSync(() => {
        setErrors(errs);
        setShowErrors(true);
      });
      scrollToFirstError(errs);
    } else {
      setErrors({});
      setShowErrors(false);
    }
    return !hasErrors;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    setForm((prev) => ({
      ...prev,
      [name]: name === 'adminComments' ? value.slice(0, 2000) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!ticket?.id || !validate()) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updateTicketTransactionServer(ticket.id, {
        ...ticket,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        status: form.status,
        paymentMethod: isStripeTicket ? ticket.paymentMethod : form.paymentMethod,
        paymentReference: isStripeTicket
          ? ticket.paymentReference
          : form.paymentReference.trim() || ticket.paymentReference,
        adminComments: form.adminComments.trim() || null,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save ticket');
    } finally {
      setSaving(false);
    }
  };

  if (!open || !ticket) return null;

  const inputClass = (field: string) =>
    `mt-1 block w-full border rounded-xl focus:ring-blue-500 px-4 py-3 text-base bg-white ${
      errors[field]
        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
        : 'border-gray-300 focus:border-blue-500'
    }`;

  return (
    <Modal open={open} onClose={onClose} title={`Edit Ticket #${ticket.id}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-2xl bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500 p-[1px]">
          <div className="rounded-2xl bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Editing ticket</p>
              <p className="text-sm text-gray-600">
                Ref: <span className="font-semibold text-gray-900">{ticket.transactionReference || '—'}</span>
              </p>
            </div>
            <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
              {isStripeTicket ? 'Stripe payment' : 'Manual payment'}
            </span>
          </div>
        </div>

        <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-4 space-y-3">
          <h3 className="text-sm font-bold text-indigo-800">Buyer details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-indigo-900">First Name *</label>
              <input
                ref={(el) => {
                  fieldRefs.current.firstName = el;
                }}
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
                onBlur={() => validateField('firstName')}
                className={inputClass('firstName')}
              />
              {errors.firstName && <div className="text-red-500 text-sm mt-1">{errors.firstName}</div>}
            </div>
            <div>
              <label className="block text-sm font-medium text-indigo-900">Last Name *</label>
              <input
                ref={(el) => {
                  fieldRefs.current.lastName = el;
                }}
                name="lastName"
                value={form.lastName}
                onChange={handleChange}
                onBlur={() => validateField('lastName')}
                className={inputClass('lastName')}
              />
              {errors.lastName && <div className="text-red-500 text-sm mt-1">{errors.lastName}</div>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-indigo-900">Email *</label>
            <input
              ref={(el) => {
                fieldRefs.current.email = el;
              }}
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              onBlur={() => validateField('email')}
              className={inputClass('email')}
            />
            {errors.email && <div className="text-red-500 text-sm mt-1">{errors.email}</div>}
          </div>
          <div>
            <label className="block text-sm font-medium text-indigo-900">Phone</label>
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              className="mt-1 block w-full border border-gray-300 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base bg-white"
            />
          </div>
        </section>

        <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-4 space-y-3">
          <h3 className="text-sm font-bold text-emerald-800">Status & payment method</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-emerald-900">Status</label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className="mt-1 block w-full border border-emerald-200 rounded-xl focus:border-emerald-500 focus:ring-emerald-500 px-4 py-3 text-base bg-white"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                {!STATUS_OPTIONS.includes(form.status as any) && form.status ? (
                  <option value={form.status}>{form.status}</option>
                ) : null}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-emerald-900">Payment Method</label>
              {isStripeTicket ? (
                <div className="mt-1 rounded-xl border border-emerald-200 bg-emerald-100/70 px-4 py-3 text-base font-semibold text-emerald-900">
                  {(ticket.paymentMethod || 'STRIPE').replace(/_/g, ' ')}
                  <p className="mt-1 text-xs font-normal text-emerald-700">
                    Stripe tickets keep their payment method read-only.
                  </p>
                </div>
              ) : (
                <select
                  name="paymentMethod"
                  value={form.paymentMethod}
                  onChange={handleChange}
                  className="mt-1 block w-full border border-emerald-200 rounded-xl focus:border-emerald-500 focus:ring-emerald-500 px-4 py-3 text-base bg-white"
                >
                  {MANUAL_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m.replace(/_/g, ' ')}
                    </option>
                  ))}
                  {form.paymentMethod &&
                  !MANUAL_PAYMENT_METHODS.includes(form.paymentMethod as any) ? (
                    <option value={form.paymentMethod}>{form.paymentMethod}</option>
                  ) : null}
                </select>
              )}
            </div>
          </div>
          {!isStripeTicket ? (
            <div>
              <label className="block text-sm font-medium text-emerald-900">
                Payment Reference
              </label>
              <input
                name="paymentReference"
                value={form.paymentReference}
                onChange={handleChange}
                placeholder="Zelle confirmation, Venmo @handle, cash receipt #…"
                className="mt-1 block w-full border border-emerald-200 rounded-xl focus:border-emerald-500 focus:ring-emerald-500 px-4 py-3 text-base bg-white"
              />
              <p className="mt-1 text-xs text-emerald-700">
                External proof of payment (confirmation code or handle). Not the same as transaction reference (
                {ticket.transactionReference || 'none'}).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-teal-200 bg-white/80 px-3 py-2">
                <div className="text-xs font-semibold uppercase text-teal-600">Payment reference</div>
                <div className="font-medium text-gray-900 break-all">
                  {ticket.paymentReference || '—'}
                </div>
              </div>
              <div className="rounded-xl border border-teal-200 bg-white/80 px-3 py-2">
                <div className="text-xs font-semibold uppercase text-teal-600">Transaction reference</div>
                <div className="font-medium text-gray-900 break-all">
                  {ticket.transactionReference || '—'}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-cyan-50 p-4 space-y-2">
          <h3 className="text-sm font-bold text-sky-800">Buyer notes</h3>
          <p className="text-xs text-sky-700">
            Provided by the buyer at manual-payment checkout — read-only. Use Admin comments below for internal notes.
          </p>
          <div className="rounded-xl border border-sky-200 bg-white px-4 py-3 text-sm text-gray-900 whitespace-pre-wrap break-words min-h-[4.5rem] max-h-48 overflow-y-auto">
            {buyerNotes ? buyerNotes : <span className="font-normal text-gray-500">None</span>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-gray-50 p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-800">Admin comments</h3>
          <p className="text-xs text-slate-600">
            Internal notes only. Use TEST_DATA / DISPUTE status when the row should be classified in filters;
            use comments for free-text context.
          </p>
          <textarea
            name="adminComments"
            value={form.adminComments}
            onChange={handleChange}
            rows={5}
            maxLength={2000}
            placeholder="e.g. Walk-in duplicate; chargeback opened; test purchase for training…"
            className="mt-1 block w-full border border-slate-300 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base bg-white min-h-[7.5rem] max-h-52 resize-y"
          />
          <p className="text-xs text-slate-500 text-right">{form.adminComments.length}/2000</p>
        </section>

        <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-4">
          <h3 className="mb-3 text-sm font-bold text-amber-800">Read-only amounts</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="rounded-xl border border-amber-200 bg-white px-3 py-2">
              <div className="text-xs text-amber-700">Qty</div>
              <div className="font-bold text-gray-900">{ticket.quantity}</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white px-3 py-2">
              <div className="text-xs text-amber-700">Unit</div>
              <div className="font-bold text-gray-900">{formatCurrency(ticket.pricePerUnit)}</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white px-3 py-2">
              <div className="text-xs text-amber-700">Discount</div>
              <div className="font-bold text-gray-900">{formatCurrency(ticket.discountAmount)}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
              <div className="text-xs text-emerald-700">Final</div>
              <div className="font-bold text-emerald-900">{formatCurrency(ticket.finalAmount)}</div>
            </div>
          </div>
        </section>

        {showErrors && getErrorCount() > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm font-medium text-red-800">
              Please fix the following {getErrorCount()} error{getErrorCount() !== 1 ? 's' : ''}.
            </p>
          </div>
        )}
        {saveError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{saveError}</div>
        )}

        <div className="flex flex-row gap-3 sm:gap-4 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
          >
            <span className="font-semibold text-blue-700">Cancel</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50"
          >
            <span className="font-semibold text-emerald-800">{saving ? 'Saving...' : 'Save changes'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
