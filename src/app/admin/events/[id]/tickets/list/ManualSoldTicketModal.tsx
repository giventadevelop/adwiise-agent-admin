'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Modal } from '@/components/Modal';
import type { EventTicketTypeDTO } from '@/types';
import { createManualSoldTicketServer } from './ApiServerActions';

const MANUAL_PAYMENT_METHODS = [
  'CASH',
  'ZELLE_MANUAL',
  'VENMO_MANUAL',
  'CASH_APP_MANUAL',
  'CHECK',
  'OTHER_MANUAL',
] as const;

interface ManualSoldTicketModalProps {
  open: boolean;
  eventId: number;
  tenantId?: string;
  ticketTypes: EventTicketTypeDTO[];
  onClose: () => void;
  onCreated: () => void;
}

export default function ManualSoldTicketModal({
  open,
  eventId,
  tenantId,
  ticketTypes,
  onClose,
  onCreated,
}: ManualSoldTicketModalProps) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    ticketTypeId: '',
    quantity: '1',
    status: 'COMPLETED' as 'COMPLETED' | 'PENDING',
    paymentMethod: 'CASH',
    paymentReference: '',
    adminComments: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>>({});

  useEffect(() => {
    if (!open) return;
    setForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      ticketTypeId: ticketTypes[0]?.id != null ? String(ticketTypes[0].id) : '',
      quantity: '1',
      status: 'COMPLETED',
      paymentMethod: 'CASH',
      paymentReference: '',
      adminComments: '',
    });
    setErrors({});
    setShowErrors(false);
    setSaveError(null);
  }, [open, ticketTypes]);

  const selectedType = useMemo(
    () => ticketTypes.find((t) => String(t.id) === form.ticketTypeId),
    [ticketTypes, form.ticketTypeId]
  );
  const qty = Math.max(1, parseInt(form.quantity, 10) || 1);
  const unitPrice = Number(selectedType?.price) || 0;
  const totalPreview = Number((unitPrice * qty).toFixed(2));

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);

  const getErrorCount = () => Object.keys(errors).length;

  const scrollToFirstError = (errorObj?: Record<string, string>) => {
    const errorsToUse = errorObj || errors;
    const first = Object.keys(errorsToUse)[0];
    if (first && fieldRefs.current[first]) {
      fieldRefs.current[first]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => fieldRefs.current[first]?.focus(), 100);
    }
  };

  const validateField = (fieldName: string) => {
    const next = { ...errors };
    switch (fieldName) {
      case 'firstName':
        if (!form.firstName.trim()) next.firstName = 'First name is required';
        else delete next.firstName;
        break;
      case 'lastName':
        if (!form.lastName.trim()) next.lastName = 'Last name is required';
        else delete next.lastName;
        break;
      case 'email':
        if (!form.email.trim()) next.email = 'Email is required';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email';
        else delete next.email;
        break;
      case 'ticketTypeId':
        if (!form.ticketTypeId) next.ticketTypeId = 'Select a ticket type';
        else delete next.ticketTypeId;
        break;
      case 'quantity': {
        const q = parseInt(form.quantity, 10);
        if (!q || q < 1) next.quantity = 'Quantity must be at least 1';
        else delete next.quantity;
        break;
      }
    }
    setErrors(next);
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.firstName.trim()) errs.firstName = 'First name is required';
    if (!form.lastName.trim()) errs.lastName = 'Last name is required';
    if (!form.email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email';
    if (!form.ticketTypeId) errs.ticketTypeId = 'Select a ticket type';
    const q = parseInt(form.quantity, 10);
    if (!q || q < 1) errs.quantity = 'Quantity must be at least 1';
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
    if (!validate()) return;
    setSaving(true);
    setSaveError(null);
    try {
      await createManualSoldTicketServer({
        eventId,
        tenantId,
        email: form.email.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        ticketTypeId: Number(form.ticketTypeId),
        quantity: qty,
        status: form.status,
        paymentMethod: form.paymentMethod,
        paymentReference: form.paymentReference.trim() || undefined,
        adminComments: form.adminComments.trim() || undefined,
      });
      onCreated();
      onClose();
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to create sold ticket');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const inputClass = (field: string) =>
    `mt-1 block w-full border rounded-xl focus:ring-blue-500 px-4 py-3 text-base ${
      errors[field]
        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
        : 'border-gray-400 focus:border-blue-500'
    }`;

  return (
    <Modal open={open} onClose={onClose} title="Add Sold Ticket">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">First Name *</label>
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
            <label className="block text-sm font-medium text-gray-700">Last Name *</label>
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
          <label className="block text-sm font-medium text-gray-700">Email *</label>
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
          <label className="block text-sm font-medium text-gray-700">Phone</label>
          <input
            name="phone"
            value={form.phone}
            onChange={handleChange}
            className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Ticket Type *</label>
            <select
              ref={(el) => {
                fieldRefs.current.ticketTypeId = el;
              }}
              name="ticketTypeId"
              value={form.ticketTypeId}
              onChange={handleChange}
              onBlur={() => validateField('ticketTypeId')}
              className={inputClass('ticketTypeId')}
            >
              <option value="">Select ticket type</option>
              {ticketTypes.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name} ({formatCurrency(Number(t.price) || 0)})
                </option>
              ))}
            </select>
            {errors.ticketTypeId && (
              <div className="text-red-500 text-sm mt-1">{errors.ticketTypeId}</div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Quantity *</label>
            <input
              ref={(el) => {
                fieldRefs.current.quantity = el;
              }}
              name="quantity"
              type="number"
              min={1}
              value={form.quantity}
              onChange={handleChange}
              onBlur={() => validateField('quantity')}
              className={inputClass('quantity')}
            />
            {errors.quantity && <div className="text-red-500 text-sm mt-1">{errors.quantity}</div>}
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          Unit {formatCurrency(unitPrice)} × {qty} ={' '}
          <span className="font-bold">{formatCurrency(totalPreview)}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Status</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
            >
              <option value="COMPLETED">COMPLETED (paid / walk-in)</option>
              <option value="PENDING">PENDING (awaiting transfer)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Payment Method</label>
            <select
              name="paymentMethod"
              value={form.paymentMethod}
              onChange={handleChange}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
            >
              {MANUAL_PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">
            Payment Reference <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            name="paymentReference"
            value={form.paymentReference}
            onChange={handleChange}
            placeholder="Zelle confirmation, Venmo @handle, cash receipt #…"
            className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
          />
          <p className="mt-1 text-xs text-gray-500">
            External proof of payment (not the internal ticket id). Leave blank to auto-generate an admin reference.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-gray-50 p-4 space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            Admin Comments <span className="font-normal text-gray-500">(optional, internal)</span>
          </label>
          <p className="text-xs text-slate-600">
            Visible only to admins. Use for walk-in notes, payment context, or other internal context — not shown to the buyer.
          </p>
          <textarea
            name="adminComments"
            value={form.adminComments}
            onChange={handleChange}
            rows={5}
            maxLength={2000}
            placeholder="e.g. Walk-in cash at door; Zelle from John; complimentary seat…"
            className="mt-1 block w-full border border-slate-300 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base bg-white min-h-[7.5rem] max-h-48 resize-y"
          />
          <p className="text-xs text-slate-500 text-right">{form.adminComments.length}/2000</p>
        </div>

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

        <div className="flex flex-row gap-3 sm:gap-4 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
          >
            <span className="font-semibold text-blue-700">Cancel</span>
          </button>
          <button
            type="submit"
            disabled={saving || ticketTypes.length === 0}
            className="flex-1 flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50"
          >
            <span className="font-semibold text-emerald-700">
              {saving ? 'Creating...' : 'Create Sold Ticket'}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
