'use client';

import { useMemo, useState } from 'react';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import type { EventDetailsDTO, EventManualPaymentMethodDTO, ManualPaymentMethodType } from '@/types';
import { saveEventManualPaymentMethodsServer } from './ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';

/** Every manual method, with the field labels an organizer fills in for it. */
const METHOD_FIELDS: Array<{
  type: ManualPaymentMethodType;
  label: string;
  payeeLabel: string;
  payeePlaceholder: string;
  handleLabel: string;
  handlePlaceholder: string;
  instructionsPlaceholder: string;
}> = [
  {
    type: 'ZELLE_MANUAL',
    label: 'Zelle',
    payeeLabel: 'Zelle recipient name',
    payeePlaceholder: 'Kerala Center of New Jersey',
    handleLabel: 'Zelle email or phone',
    handlePlaceholder: 'payments@example.org or 201-555-0100',
    instructionsPlaceholder: 'Put your name and the event in the memo.',
  },
  {
    type: 'VENMO_MANUAL',
    label: 'Venmo',
    payeeLabel: 'Venmo account name',
    payeePlaceholder: 'Kerala Center NJ',
    handleLabel: 'Venmo username',
    handlePlaceholder: '@KeralaCenterNJ',
    instructionsPlaceholder: 'Choose "Friends & Family" and add your name in the note.',
  },
  {
    type: 'CASH_APP_MANUAL',
    label: 'Cash App',
    payeeLabel: 'Cash App account name',
    payeePlaceholder: 'Kerala Center NJ',
    handleLabel: 'Cash App $Cashtag',
    handlePlaceholder: '$KeralaCenterNJ',
    instructionsPlaceholder: 'Add your name in the note.',
  },
  {
    type: 'CASH',
    label: 'Cash',
    payeeLabel: 'Pay cash to',
    payeePlaceholder: 'Treasurer, John Doe',
    handleLabel: 'Where to pay',
    handlePlaceholder: 'Registration desk at the event',
    instructionsPlaceholder: 'Bring the exact amount; a receipt is given at the desk.',
  },
  {
    type: 'CHECK',
    label: 'Check',
    payeeLabel: 'Make check payable to',
    payeePlaceholder: 'Kerala Center of New Jersey',
    handleLabel: 'Mail or hand in check to',
    handlePlaceholder: '123 Main St, Parsippany, NJ 07054',
    instructionsPlaceholder: 'Write the event name and your email on the memo line.',
  },
  {
    type: 'OTHER_MANUAL',
    label: 'Other',
    payeeLabel: 'Pay to',
    payeePlaceholder: 'Organizer name',
    handleLabel: 'Payment details',
    handlePlaceholder: 'Account, link, or contact',
    instructionsPlaceholder: 'Explain how to pay.',
  },
];

type Row = EventManualPaymentMethodDTO & { label: string };

function buildRows(saved: EventManualPaymentMethodDTO[]): Row[] {
  const byType = new Map(saved.map((m) => [m.paymentMethodType, m]));
  const ordered = [...saved].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((m) => m.paymentMethodType);
  const types = [...ordered, ...METHOD_FIELDS.map((f) => f.type).filter((t) => !byType.has(t))];
  return types.map((type) => {
    const savedRow = byType.get(type);
    const label = METHOD_FIELDS.find((f) => f.type === type)?.label ?? type;
    return {
      paymentMethodType: type,
      isEnabled: savedRow ? savedRow.isEnabled : false,
      payeeName: savedRow?.payeeName ?? '',
      paymentHandle: savedRow?.paymentHandle ?? '',
      instructions: savedRow?.instructions ?? '',
      label,
    };
  });
}

export default function EventManualPaymentMethodsClient({
  eventId,
  event,
  initialMethods,
  loadError,
}: {
  eventId: number;
  event: EventDetailsDTO | null;
  initialMethods: EventManualPaymentMethodDTO[];
  loadError: string | null;
}) {
  const [rows, setRows] = useState<Row[]>(() => buildRows(initialMethods));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    loadError ? { tone: 'error', text: loadError } : null,
  );

  const enabledCount = useMemo(() => rows.filter((r) => r.isEnabled).length, [rows]);
  const manualOff = event && !event.manualPaymentEnabled && event.paymentFlowMode !== 'MANUAL_ONLY';

  const update = (type: ManualPaymentMethodType, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.paymentMethodType === type ? { ...r, ...patch } : r)));

  const move = (index: number, delta: number) =>
    setRows((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      // Keep rows that are enabled or have details typed in, so details survive turning a method off.
      const toSave = rows.filter((r) => r.isEnabled || r.payeeName?.trim() || r.paymentHandle?.trim() || r.instructions?.trim());
      const saved = await saveEventManualPaymentMethodsServer(eventId, event?.tenantId, toSave);
      setRows(buildRows(saved));
      setMessage({
        tone: 'ok',
        text:
          saved.some((m) => m.isEnabled)
            ? 'Saved. Buyers see only the accepted methods, with these payment details.'
            : 'Saved. No method is accepted for this event, so checkout shows the tenant\'s default manual methods.',
      });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Failed to save.' });
    } finally {
      setSaving(false);
    }
  };

  if (!event) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <AdminBackButton href="/admin/manage-events" label="Back to Manage Events" />
        <p className="mt-6 text-gray-600">Event not found, or you don&apos;t have access to it.</p>
      </div>
    );
  }

  return (
    <AdminPageShell maxWidth="5xl">
      <AdminBreadcrumb
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: event.title || `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Manual Payment Methods', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        title="Manual Payment Methods"
        description="Turn on the manual methods this event accepts and tell buyers where to send the money. If none are on, checkout falls back to the tenant default manual methods."
        badges={[
          { label: 'Payments', tone: 'teal', uppercase: true },
          { label: `${enabledCount} of ${rows.length} enabled`, tone: enabledCount > 0 ? 'emerald' : 'amber' },
          ...(manualOff ? [{ label: 'Manual Flow Off', tone: 'rose' as const }] : []),
        ]}
        actions={
          <AdminBackButton href={`/admin/events/${eventId}`} label="Back to Event" />
        }
        footer={<AdminRecordTenantLabel tenantId={event.tenantId} />}
      />

      {manualOff && (
        <div className="mt-4 rounded-lg border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-800">
          Manual payments are off for this event. Set the payment flow to Manual only, or Hybrid with manual
          payments on, in the event&apos;s edit page for buyers to see these methods.
        </div>
      )}

      {message && (
        <div
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={`mt-4 rounded-lg border p-3 text-sm ${
            message.tone === 'ok' ? 'border-green-300 bg-green-50 text-green-800' : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <AdminViewSectionCard
        title="Accepted Methods & Checkout Order"
        subtitle="Only enabled methods appear on manual checkout, in the order shown below"
        tone={ADMIN_VIEW_TONES.teal}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        }
      >
        <div className="space-y-4">
        {rows.map((row, index) => {
          const fields = METHOD_FIELDS.find((f) => f.type === row.paymentMethodType)!;
          const id = `mpm-${row.paymentMethodType}`;
          return (
            <section
              key={row.paymentMethodType}
              className={`rounded-xl border p-4 shadow-sm ${row.isEnabled ? 'border-teal-400 bg-white' : 'border-gray-200 bg-gray-50'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-teal-600"
                    checked={row.isEnabled}
                    onChange={(e) => update(row.paymentMethodType, { isEnabled: e.target.checked })}
                  />
                  <span className="text-lg font-semibold text-gray-900">{row.label}</span>
                  <span className={`text-xs rounded-full px-2 py-0.5 ${row.isEnabled ? 'bg-teal-100 text-teal-800' : 'bg-gray-200 text-gray-600'}`}>
                    {row.isEnabled ? 'Accepted' : 'Not accepted'}
                  </span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="h-9 w-9 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-40"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${row.label} up`}
                    title="Move up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="h-9 w-9 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-40"
                    onClick={() => move(index, 1)}
                    disabled={index === rows.length - 1}
                    aria-label={`Move ${row.label} down`}
                    title="Move down"
                  >
                    ↓
                  </button>
                </div>
              </div>

              {row.isEnabled && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={`${id}-payee`} className="block text-sm font-medium text-gray-700 mb-1">{fields.payeeLabel}</label>
                    <input
                      id={`${id}-payee`}
                      type="text"
                      maxLength={255}
                      value={row.payeeName ?? ''}
                      placeholder={fields.payeePlaceholder}
                      onChange={(e) => update(row.paymentMethodType, { payeeName: e.target.value })}
                      className="w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor={`${id}-handle`} className="block text-sm font-medium text-gray-700 mb-1">{fields.handleLabel}</label>
                    <input
                      id={`${id}-handle`}
                      type="text"
                      maxLength={255}
                      value={row.paymentHandle ?? ''}
                      placeholder={fields.handlePlaceholder}
                      onChange={(e) => update(row.paymentMethodType, { paymentHandle: e.target.value })}
                      className="w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor={`${id}-instructions`} className="block text-sm font-medium text-gray-700 mb-1">
                      Instructions for the buyer <span className="text-gray-500">(optional)</span>
                    </label>
                    <textarea
                      id={`${id}-instructions`}
                      rows={2}
                      maxLength={1000}
                      value={row.instructions ?? ''}
                      placeholder={fields.instructionsPlaceholder}
                      onChange={(e) => update(row.paymentMethodType, { instructions: e.target.value })}
                      className="w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <p className="text-sm text-gray-600">{enabledCount} of {rows.length} methods accepted</p>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 px-6 transition-all duration-300 hover:scale-105 disabled:opacity-60 disabled:hover:scale-100"
        >
          <span className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <span className="font-semibold text-green-700">{saving ? 'Saving…' : 'Save payment methods'}</span>
        </button>
      </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
