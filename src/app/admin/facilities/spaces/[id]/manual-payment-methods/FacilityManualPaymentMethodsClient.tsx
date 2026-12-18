'use client';

import { useMemo, useState } from 'react';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import type { ManualPaymentMethodType } from '@/types';
import type { FacilityManualPaymentMethodDTO, FacilitySpaceDTO } from '@/types/facility';
import { facilityManualPaymentApiError } from '@/lib/facilityManualPaymentApiError';
import { saveFacilityManualPaymentMethodsServer } from '../../../ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';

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
    payeePlaceholder: 'Parish Hall Rentals',
    handleLabel: 'Zelle email or phone',
    handlePlaceholder: 'payments@example.org or 201-555-0100',
    instructionsPlaceholder: 'Put your name and booking dates in the memo.',
  },
  {
    type: 'VENMO_MANUAL',
    label: 'Venmo',
    payeeLabel: 'Venmo account name',
    payeePlaceholder: 'Parish Hall',
    handleLabel: 'Venmo username',
    handlePlaceholder: '@ParishHall',
    instructionsPlaceholder: 'Choose "Friends & Family" and add your name in the note.',
  },
  {
    type: 'CASH_APP_MANUAL',
    label: 'Cash App',
    payeeLabel: 'Cash App account name',
    payeePlaceholder: 'Parish Hall',
    handleLabel: 'Cash App $Cashtag',
    handlePlaceholder: '$ParishHall',
    instructionsPlaceholder: 'Add your name in the note.',
  },
  {
    type: 'CASH',
    label: 'Cash',
    payeeLabel: 'Pay cash to',
    payeePlaceholder: 'Office manager',
    handleLabel: 'Where to pay',
    handlePlaceholder: 'Parish office desk',
    instructionsPlaceholder: 'Bring the exact deposit amount; ask for a receipt.',
  },
  {
    type: 'CHECK',
    label: 'Check',
    payeeLabel: 'Make check payable to',
    payeePlaceholder: 'Organization name',
    handleLabel: 'Mail or hand in check to',
    handlePlaceholder: '123 Main St',
    instructionsPlaceholder: 'Write the space name and booking dates on the memo line.',
  },
  {
    type: 'OTHER_MANUAL',
    label: 'Other',
    payeeLabel: 'Pay to',
    payeePlaceholder: 'Organizer name',
    handleLabel: 'Payment details',
    handlePlaceholder: 'Account, link, or contact',
    instructionsPlaceholder: 'Explain how to pay the deposit.',
  },
];

type Row = FacilityManualPaymentMethodDTO & { label: string };

function buildRows(saved: FacilityManualPaymentMethodDTO[]): Row[] {
  const byType = new Map(saved.map((m) => [m.paymentMethodType, m]));
  const ordered = [...saved]
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((m) => m.paymentMethodType);
  const types = [
    ...ordered,
    ...METHOD_FIELDS.map((f) => f.type).filter((t) => !byType.has(t)),
  ];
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

export default function FacilityManualPaymentMethodsClient({
  spaceId,
  space,
  initialMethods,
  loadError,
}: {
  spaceId: number;
  space: FacilitySpaceDTO | null;
  initialMethods: FacilityManualPaymentMethodDTO[];
  loadError: string | null;
}) {
  const [rows, setRows] = useState<Row[]>(() => buildRows(initialMethods));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    loadError ? { tone: 'error', text: loadError } : null
  );

  const enabledCount = useMemo(() => rows.filter((r) => r.isEnabled).length, [rows]);
  const mode = space?.paymentFlowMode || 'OFF';
  const manualOff = mode === 'OFF' || mode === 'STRIPE_ONLY';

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
      const toSave = rows.filter(
        (r) => r.isEnabled || r.payeeName?.trim() || r.paymentHandle?.trim() || r.instructions?.trim()
      );
      const saved = await saveFacilityManualPaymentMethodsServer(spaceId, space?.tenantId, toSave);
      setRows(buildRows(saved));
      setMessage({
        tone: 'ok',
        text: saved.some((m) => m.isEnabled)
          ? 'Saved. Requesters see only the accepted methods with these payment details.'
          : 'Saved. No method is accepted for this space yet.',
      });
    } catch (err) {
      setMessage({
        tone: 'error',
        text: facilityManualPaymentApiError(
          err instanceof Error ? err.message : 'Failed to save.'
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  if (!space) {
    return (
      <AdminPageShell maxWidth="5xl" className="space-y-6">
        <AdminBreadcrumb
          accent="rose-amber"
          className="mb-2"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Facility Rentals', href: '/admin/facilities?tab=spaces', tone: 'sky' },
            { label: 'Manual payment methods', tone: 'amber' },
          ]}
        />
        <AdminPageHero
          tone="amber-rose"
          className="mb-0"
          title="Space not found"
          description="The requested facility space could not be found, or you do not have access to it."
          badges={[{ label: 'Facility Rentals', tone: 'amber', uppercase: true }]}
          actions={<AdminBackButton href="/admin/facilities?tab=spaces" label="Back to Spaces" />}
        />
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell maxWidth="5xl" className="space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className="mb-2"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Facility Rentals', href: '/admin/facilities?tab=spaces', tone: 'sky' },
          { label: space.name || `Space #${spaceId}`, tone: 'teal' },
          { label: 'Manual payment methods', tone: 'emerald' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        title="Facility manual payment methods"
        description={
          <>
            <strong>{space.name}</strong> — Turn on the methods this space accepts for deposits and tell requesters where to send the money.
          </>
        }
        badges={[
          { label: 'Facility Rentals', tone: 'sky', uppercase: true },
          { label: `Mode: ${mode}`, tone: manualOff ? 'amber' : 'emerald' },
          { label: `${enabledCount} of ${rows.length} accepted`, tone: 'teal' },
        ]}
        actions={<AdminBackButton href="/admin/facilities?tab=spaces" label="Back to Spaces" />}
        footer={<AdminRecordTenantLabel tenantId={space.tenantId} />}
      />

      {manualOff && (
        <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Manual payments are off for this space (mode {mode}). Set payment flow to Manual only or Hybrid
          on the Spaces tab for requesters to see these methods.
        </div>
      )}

      {message && (
        <div
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border-2 p-4 text-sm font-medium ${
            message.tone === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {message.text}
        </div>
      )}

      <AdminViewSectionCard
        title="Accepted payment methods"
        subtitle="Enable methods, adjust their display order, and enter payment instructions for requesters."
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        }
      >
      <div className="space-y-4">
        {rows.map((row, index) => {
          const fields = METHOD_FIELDS.find((f) => f.type === row.paymentMethodType)!;
          const id = `fmpm-${row.paymentMethodType}`;
          return (
            <section
              key={row.paymentMethodType}
              className={`rounded-xl border p-4 shadow-sm ${
                row.isEnabled ? 'border-teal-400 bg-white' : 'border-gray-200 bg-gray-50'
              }`}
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
                  <span
                    className={`text-xs rounded-full px-2 py-0.5 ${
                      row.isEnabled ? 'bg-teal-100 text-teal-800' : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {row.isEnabled ? 'Accepted' : 'Not accepted'}
                  </span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="h-9 w-9 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-700 flex items-center justify-center transition-colors disabled:opacity-40"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${row.label} up`}
                    title="Move up"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="h-9 w-9 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-700 flex items-center justify-center transition-colors disabled:opacity-40"
                    onClick={() => move(index, 1)}
                    disabled={index === rows.length - 1}
                    aria-label={`Move ${row.label} down`}
                    title="Move down"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>
              </div>

              {row.isEnabled && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={`${id}-payee`} className="block text-sm font-medium text-gray-700 mb-1">
                      {fields.payeeLabel}
                    </label>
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
                    <label htmlFor={`${id}-handle`} className="block text-sm font-medium text-gray-700 mb-1">
                      {fields.handleLabel}
                    </label>
                    <input
                      id={`${id}-handle`}
                      type="text"
                      maxLength={255}
                      value={row.paymentHandle ?? ''}
                      placeholder={fields.handlePlaceholder}
                      onChange={(e) =>
                        update(row.paymentMethodType, { paymentHandle: e.target.value })
                      }
                      className="w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label
                      htmlFor={`${id}-instructions`}
                      className="block text-sm font-medium text-gray-700 mb-1"
                    >
                      Instructions for the requester <span className="text-gray-500">(optional)</span>
                    </label>
                    <textarea
                      id={`${id}-instructions`}
                      rows={2}
                      maxLength={1000}
                      value={row.instructions ?? ''}
                      placeholder={fields.instructionsPlaceholder}
                      onChange={(e) =>
                        update(row.paymentMethodType, { instructions: e.target.value })
                      }
                      className="w-full border border-gray-400 rounded-xl px-4 py-3 text-base focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="pt-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between border-t border-teal-200/70">
        <p className="text-sm font-medium text-teal-900">
          {enabledCount} of {rows.length} methods accepted
        </p>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 px-6 transition-all duration-300 hover:scale-105 disabled:opacity-60 disabled:hover:scale-100"
          title="Save payment methods"
          aria-label="Save payment methods"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="font-semibold text-green-700">
            {saving ? 'Saving…' : 'Save payment methods'}
          </span>
        </button>
      </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
