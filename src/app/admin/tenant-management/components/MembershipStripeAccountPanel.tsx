'use client';

import { useEffect, useState } from 'react';
import {
  fetchMembershipStripeAccountServer,
  saveMembershipStripeAccountServer,
  testMembershipStripeAccountServer,
  type MembershipStripeAccountView,
} from '../MembershipStripeAccountActions';

type Mode = 'PLATFORM' | 'TENANT';

/**
 * Which Stripe account membership payments go to, and the tenant's own keys when it is TENANT.
 * The mode is a tenant setting (saved with the form); the keys are saved here right away, encrypted
 * by the service and never shown again.
 */
export default function MembershipStripeAccountPanel({
  tenantId,
  mode,
  onModeChange,
}: {
  tenantId?: string;
  mode: Mode;
  onModeChange: (mode: Mode) => void;
}) {
  const [view, setView] = useState<MembershipStripeAccountView | null>(null);
  const [loadError, setLoadError] = useState('');
  const [publishableKey, setPublishableKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [busy, setBusy] = useState<'save' | 'test' | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!tenantId) return;
    let active = true;
    fetchMembershipStripeAccountServer(tenantId)
      .then((v) => {
        if (!active) return;
        setView(v);
        setPublishableKey(v.publishableKey || '');
      })
      .catch((e) => active && setLoadError(e instanceof Error ? e.message : String(e)));
    return () => {
      active = false;
    };
  }, [tenantId]);

  const saveKeys = async () => {
    if (!tenantId) return;
    setBusy('save');
    setMessage(null);
    try {
      const v = await saveMembershipStripeAccountServer({
        tenantId,
        publishableKey: publishableKey.trim(),
        secretKey: secretKey.trim() ? secretKey.trim() : undefined,
        webhookSecret: webhookSecret.trim() ? webhookSecret.trim() : undefined,
      });
      setView(v);
      setSecretKey('');
      setWebhookSecret('');
      setMessage({ kind: 'ok', text: 'Stripe keys saved. Press Test connection to check them.' });
    } catch (e) {
      setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const testConnection = async () => {
    if (!tenantId) return;
    setBusy('test');
    setMessage(null);
    try {
      const v = await testMembershipStripeAccountServer(tenantId);
      setView(v);
      setMessage({
        kind: 'ok',
        text: `Connected to ${v.stripeAccountName || 'the Stripe account'}${v.stripeAccountId ? ` (${v.stripeAccountId})` : ''}.`,
      });
    } catch (e) {
      setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const tenantReady = Boolean(view?.secretKeySet && view?.verifiedAt);

  return (
    <div className="space-y-4 bg-white border border-gray-200 rounded-lg p-6">
      <div>
        <h4 className="text-md font-medium text-gray-900">Membership payments</h4>
        <p className="text-sm text-gray-600">
          Members sign in with their usual account and pay monthly or yearly by card through Stripe. Choose whose
          Stripe account receives the money. Memberships already running stay in the account they started in.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(
          [
            ['PLATFORM', 'Platform Stripe account', 'Payments go to the platform account that already runs ticket sales. Nothing else to set up.'],
            ['TENANT', "This organization's own Stripe account", 'Payments go straight to the organization. Enter its Stripe keys below.'],
          ] as const
        ).map(([value, title, hint]) => (
          <label
            key={value}
            className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer ${
              mode === value ? 'border-green-500 bg-green-50' : 'border-gray-300 bg-white'
            }`}
          >
            <input type="radio" value={value} checked={mode === value} onChange={() => onModeChange(value)} className="mt-1" />
            <span>
              <span className="block text-sm font-semibold text-gray-900">{title}</span>
              <span className="block text-xs text-gray-600">{hint}</span>
            </span>
          </label>
        ))}
      </div>

      {loadError && <p className="text-sm text-red-600">{loadError}</p>}
      {!tenantId && <p className="text-sm text-gray-600">Save the tenant first, then enter Stripe keys here.</p>}

      {mode === 'TENANT' && tenantId && (
        <div className="space-y-4 border-t border-gray-200 pt-4">
          {!tenantReady && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              Members cannot pay until the organization's Stripe secret key is saved and Test connection succeeds.
            </p>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Publishable key</label>
            <input
              type="text"
              value={publishableKey}
              onChange={(e) => setPublishableKey(e.target.value)}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
              placeholder="pk_live_..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Secret key</label>
            <input
              type="password"
              autoComplete="new-password"
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
              placeholder={view?.secretKeySet ? 'Saved. Leave blank to keep it, or enter a new key to replace it' : 'sk_live_... or rk_live_...'}
            />
            <p className="mt-1 text-xs text-gray-500">
              Stored encrypted and never shown again. A restricted key needs write access to Customers, Products,
              Prices, Subscriptions, Checkout Sessions and the Customer portal.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Webhook signing secret</label>
            <input
              type="password"
              autoComplete="new-password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
              placeholder={view?.webhookSecretSet ? 'Saved. Leave blank to keep it' : 'whsec_...'}
            />
            {view?.tenantWebhookUrl && (
              <div className="mt-2 text-xs text-gray-600 space-y-1">
                <p>
                  In the organization's Stripe Dashboard (Developers, Webhooks) add an endpoint with this URL, then
                  paste its signing secret above:
                </p>
                <code className="block break-all rounded border border-[#b8d4e3] bg-[#e8f4f8] px-2 py-1 text-[#0d3b66]">
                  {view.tenantWebhookUrl}
                </code>
                <p>
                  Events: checkout.session.completed, customer.subscription.created, customer.subscription.updated,
                  customer.subscription.deleted, invoice.payment_succeeded, invoice.payment_failed.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={saveKeys}
              disabled={busy !== null}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
            >
              {busy === 'save' ? 'Saving…' : 'Save Stripe keys'}
            </button>
            <button
              type="button"
              onClick={testConnection}
              disabled={busy !== null || !view?.secretKeySet}
              className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60"
            >
              {busy === 'test' ? 'Checking…' : 'Test connection'}
            </button>
            <span className="text-sm text-gray-600">
              {view?.verifiedAt
                ? `Verified ${new Date(view.verifiedAt).toLocaleString()}${view.stripeAccountName ? ` · ${view.stripeAccountName}` : ''}`
                : 'Not verified yet.'}
            </span>
          </div>
        </div>
      )}

      {mode === 'PLATFORM' && view && !view.platformMembershipWebhookConfigured && (
        <p className="text-xs text-gray-500">
          Platform setup (once): add <code className="rounded border border-[#b8d4e3] bg-[#e8f4f8] px-1 text-[#0d3b66]">{view.platformWebhookUrl}</code>{' '}
          as a webhook endpoint in the platform Stripe account and set its signing secret as STRIPE_PLATFORM_MEMBERSHIP_WEBHOOK_SECRET
          on the backend. Until then, memberships are recorded when the member returns from checkout.
        </p>
      )}

      {message && (
        <p className={`text-sm ${message.kind === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{message.text}</p>
      )}
    </div>
  );
}
