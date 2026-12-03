'use client';

import { useEffect, useState } from 'react';
import {
  fetchTenantPaymentGatewaysServer,
  saveTenantPaymentGatewayServer,
} from '../PaymentGatewayActions';
import {
  isStripeGatewayReady,
  type PaymentGatewayOption,
  type PaymentUseCaseOption,
  type TenantGatewayRow,
} from '../paymentGatewayShared';

type Draft = TenantGatewayRow & { apiKey: string; secretKey: string; webhookSecret: string };

const emptyDraft = (providerName = ''): Draft => ({
  providerName,
  paymentUseCase: '',
  publishableKey: '',
  paymentMethodDomainId: '',
  configurationJson: '',
  isActive: true,
  fallbackOrder: 0,
  apiKeyConfigured: false,
  secretKeyConfigured: false,
  webhookSecretConfigured: false,
  apiKey: '',
  secretKey: '',
  webhookSecret: '',
});

function stripeReadinessLabel(row: TenantGatewayRow): { label: string; className: string } {
  if (String(row.providerName || '').toUpperCase() !== 'STRIPE') {
    return { label: 'Non-Stripe', className: 'bg-gray-100 text-gray-700' };
  }
  if (isStripeGatewayReady(row)) {
    return { label: 'Configured', className: 'bg-green-100 text-green-800' };
  }
  const missing: string[] = [];
  if (!row.isActive) missing.push('inactive');
  if (!row.paymentMethodDomainId?.trim()) missing.push('PMD');
  if (!row.webhookSecretConfigured) missing.push('webhook');
  return {
    label: `Incomplete${missing.length ? ` (${missing.join(', ')})` : ''}`,
    className: 'bg-amber-100 text-amber-900',
  };
}

export default function TenantPaymentGateways({ tenantId }: { tenantId?: string }) {
  const [gateways, setGateways] = useState<PaymentGatewayOption[]>([]);
  const [useCases, setUseCases] = useState<PaymentUseCaseOption[]>([]);
  const [rows, setRows] = useState<TenantGatewayRow[]>([]);
  const [draft, setDraft] = useState(emptyDraft());
  const [message, setMessage] = useState('');
  const [messageTone, setMessageTone] = useState<'ok' | 'warn' | 'error'>('ok');
  const [saving, setSaving] = useState(false);

  async function reload(nextTenantId: string) {
    const result = await fetchTenantPaymentGatewaysServer(nextTenantId);
    setGateways(result.gateways);
    setUseCases(result.useCases);
    setRows(result.rows);
    setDraft(emptyDraft(result.gateways[0]?.code || ''));
  }

  useEffect(() => {
    if (!tenantId) return;
    reload(tenantId).catch((error: unknown) => {
      setMessageTone('error');
      setMessage(error instanceof Error ? error.message : 'Could not load payment gateways');
    });
  }, [tenantId]);

  if (!tenantId) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h4 className="text-md font-medium text-gray-900">Payment gateways</h4>
        <p className="text-sm text-gray-600 mt-2">Select a tenant organization on the General tab before connecting a gateway.</p>
      </div>
    );
  }

  async function onSubmit(event?: React.SyntheticEvent) {
    event?.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const saved = await saveTenantPaymentGatewayServer({
        tenantId,
        providerName: draft.providerName,
        paymentUseCase: draft.paymentUseCase,
        publishableKey: draft.publishableKey,
        paymentMethodDomainId: draft.paymentMethodDomainId,
        configurationJson: draft.configurationJson,
        isActive: draft.isActive,
        fallbackOrder: Number(draft.fallbackOrder || 0),
        apiKey: draft.apiKey,
        secretKey: draft.secretKey,
        webhookSecret: draft.webhookSecret,
      });
      await reload(tenantId);
      const ready =
        String(saved.providerName || '').toUpperCase() !== 'STRIPE' ||
        isStripeGatewayReady({
          ...saved,
          // webhook may already be configured even if this save left the field blank
          webhookSecretConfigured:
            saved.webhookSecretConfigured || draft.webhookSecretConfigured || Boolean(draft.webhookSecret.trim()),
          paymentMethodDomainId: saved.paymentMethodDomainId || draft.paymentMethodDomainId,
        });
      if (String(draft.providerName).toUpperCase() === 'STRIPE' && !ready) {
        setMessageTone('warn');
        setMessage(
          'Gateway saved, but Stripe ticketing readiness is incomplete. Add a Payment Method Domain ID (pmd_…) and webhook secret before selling tickets.'
        );
      } else {
        setMessageTone('ok');
        setMessage('Payment gateway saved. Secret fields stay on the server.');
      }
    } catch (error) {
      setMessageTone('error');
      setMessage(error instanceof Error ? error.message : 'Could not save the payment gateway');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
      <div>
        <h4 className="text-md font-medium text-gray-900">Payment gateways</h4>
        <p className="text-sm text-gray-600 mt-1">
          This tenant collects on its own merchant account. For Stripe ticketing, set Payment Method Domain ID and webhook secret
          so ticket creates pass triple validation. Leave a secret blank to keep the saved value.
        </p>
      </div>
      {rows.length > 0 ? (
        <div className="space-y-2">
          {rows.map((row) => {
            const badge = stripeReadinessLabel(row);
            return (
              <button
                key={`${row.providerName}-${row.paymentUseCase}-${row.id ?? 'new'}`}
                type="button"
                onClick={() =>
                  setDraft({
                    ...emptyDraft(row.providerName),
                    ...row,
                    paymentMethodDomainId: row.paymentMethodDomainId || '',
                    apiKey: '',
                    secretKey: '',
                    webhookSecret: '',
                  })
                }
                className="w-full text-left border border-gray-200 rounded-lg px-4 py-3 hover:bg-gray-50"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-gray-900">{row.providerName}</span>
                  <span className="text-sm text-gray-600">· {row.paymentUseCase || 'All payments'}</span>
                  <span className="text-sm text-gray-500">
                    · {row.isActive ? 'Active' : 'Inactive'} · order {row.fallbackOrder}
                  </span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${badge.className}`}>{badge.label}</span>
                </div>
                {row.paymentMethodDomainId ? (
                  <div className="text-xs text-gray-500 mt-1 font-mono">{row.paymentMethodDomainId}</div>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-gray-600">No gateway is connected for this tenant yet.</p>
      )}
      <div
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || (event.target as HTMLElement).tagName === 'TEXTAREA') return;
          event.preventDefault();
          event.stopPropagation();
          if (!saving && draft.providerName) void onSubmit(event);
        }}
      >
        <label className="block text-sm font-medium text-gray-700">
          Gateway
          <select
            value={draft.providerName}
            onChange={(event) => setDraft((current) => ({ ...current, providerName: event.target.value }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3"
          >
            {gateways.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Use case
          <select
            value={draft.paymentUseCase}
            onChange={(event) => setDraft((current) => ({ ...current, paymentUseCase: event.target.value }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3"
          >
            <option value="">All payments</option>
            {useCases.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Publishable key
          <input
            value={draft.publishableKey}
            onChange={(event) => setDraft((current) => ({ ...current, publishableKey: event.target.value }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3"
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Payment Method Domain ID
          <input
            value={draft.paymentMethodDomainId}
            onChange={(event) => setDraft((current) => ({ ...current, paymentMethodDomainId: event.target.value }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3 font-mono text-sm"
            placeholder="pmd_..."
          />
          <span className="text-xs text-gray-500 mt-1 block">
            Required for Stripe ticket transactions (triple validation with tenant + webhook secret).
          </span>
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Fallback order
          <input
            type="number"
            value={draft.fallbackOrder}
            onChange={(event) => setDraft((current) => ({ ...current, fallbackOrder: Number(event.target.value || 0) }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3"
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          API key {draft.apiKeyConfigured ? '(saved)' : ''}
          <input
            type="password"
            autoComplete="new-password"
            value={draft.apiKey}
            onChange={(event) => setDraft((current) => ({ ...current, apiKey: event.target.value }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3"
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Secret key {draft.secretKeyConfigured ? '(saved)' : ''}
          <input
            type="password"
            autoComplete="new-password"
            value={draft.secretKey}
            onChange={(event) => setDraft((current) => ({ ...current, secretKey: event.target.value }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3"
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Webhook secret {draft.webhookSecretConfigured ? '(saved)' : ''}
          <input
            type="password"
            autoComplete="new-password"
            value={draft.webhookSecret}
            onChange={(event) => setDraft((current) => ({ ...current, webhookSecret: event.target.value }))}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3"
            placeholder="whsec_..."
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mt-8">
          <input
            type="checkbox"
            checked={draft.isActive}
            onChange={(event) => setDraft((current) => ({ ...current, isActive: event.target.checked }))}
          />
          Active
        </label>
        <label className="block text-sm font-medium text-gray-700 md:col-span-2">
          Public configuration JSON
          <textarea
            value={draft.configurationJson}
            onChange={(event) => setDraft((current) => ({ ...current, configurationJson: event.target.value }))}
            rows={3}
            className="mt-1 block w-full border border-gray-400 rounded-xl px-4 py-3 font-mono text-sm"
            placeholder='{"currency":"USD"}'
          />
          <span className="text-xs text-gray-500 mt-1 block">
            Payment Method Domain ID above is also written into this JSON on save for compatibility.
          </span>
        </label>
        {message ? (
          <p
            className={`text-sm md:col-span-2 ${
              messageTone === 'error' ? 'text-red-700' : messageTone === 'warn' ? 'text-amber-800' : 'text-gray-700'
            }`}
          >
            {message}
          </p>
        ) : null}
        <div className="md:col-span-2">
          <button
            type="button"
            disabled={saving || !draft.providerName}
            onClick={(event) => void onSubmit(event)}
            className="h-14 rounded-xl bg-blue-100 hover:bg-blue-200 px-6 font-semibold text-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save gateway'}
          </button>
        </div>
      </div>
    </div>
  );
}
