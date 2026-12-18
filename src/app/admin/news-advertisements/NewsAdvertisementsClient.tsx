'use client';

import React, { useEffect, useState } from 'react';
import { useAdminTenantId } from '../AdminTenantContext';
import { fetchNewsAdVisibility, saveNewsAdVisibility } from './ApiServerActions';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import {
  type NewsAdSlotRow,
  type NewsAdVisibility,
} from './newsAdSlots';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

function Switch({
  on,
  onToggle,
  onLabel,
  offLabel,
  disabled,
  compact = false,
}: {
  on: boolean;
  onToggle: () => void;
  onLabel: string;
  offLabel: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`flex items-center ${compact ? 'justify-start gap-3' : 'justify-center gap-4'}`}>
      {!compact && (
        <span className={`text-lg font-semibold transition-colors duration-300 ${!on ? 'text-purple-600' : 'text-purple-300'}`}>
          {offLabel}
        </span>
      )}
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        className={`relative inline-flex h-10 w-16 items-center rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${
          on ? 'bg-blue-500 focus:ring-blue-500' : 'bg-purple-500 focus:ring-purple-500'
        }`}
        title={on ? `Switch to ${offLabel}` : `Switch to ${onLabel}`}
        aria-label={on ? `Switch to ${offLabel}` : `Switch to ${onLabel}`}
        aria-checked={on}
      >
        <span
          className={`inline-flex items-center justify-center h-8 w-8 transform rounded-full bg-white transition-transform duration-300 shadow-md ${
            on ? 'translate-x-7' : 'translate-x-1'
          }`}
        >
          {on ? (
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
        </span>
      </button>
      {!compact && (
        <span className={`text-lg font-semibold transition-colors duration-300 ${on ? 'text-blue-600' : 'text-blue-300'}`}>
          {onLabel}
        </span>
      )}
    </div>
  );
}

export default function NewsAdvertisementsClient() {
  const tenantId = useAdminTenantId();
  const [settings, setSettings] = useState<NewsAdVisibility | null>(null);
  const [slots, setSlots] = useState<NewsAdSlotRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantId) {
      setSettings(null);
      setSlots([]);
      setStatus(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchNewsAdVisibility(tenantId).then((result) => {
      if (cancelled) return;
      setSettings(result.settings);
      setSlots(result.slots);
      setStatus(result.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  async function persist(next: NewsAdVisibility) {
    setSettings(next);
    setSaving(true);
    setStatus(null);
    const result = await saveNewsAdVisibility(tenantId, next);
    setSaving(false);
    if (result.error || !result.settings) {
      setStatus(result.error || 'Could not save news advertisement switches.');
      return;
    }
    setSettings(result.settings);
    setSlots(result.slots);
    setStatus('Saved. The news page will show this the next time it loads.');
  }

  return (
    <AdminPageShell maxWidth="5xl" className="space-y-6">
      <AdminBreadcrumb
        accent="sky-emerald"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: tenantId ? `/admin?tenant=${encodeURIComponent(tenantId)}` : '/admin' },
          { label: 'News Advertisements', tone: 'sky' },
        ]}
      />

      <AdminPageHero
        tone="sky-indigo"
        className="mb-0"
        badges={[
          { label: 'News Page', tone: 'sky', uppercase: true },
          ...(settings
            ? [{ label: settings.adsEnabled ? 'Ads Enabled' : 'Ads Off', tone: (settings.adsEnabled ? 'emerald' : 'amber') as 'emerald' | 'amber' }]
            : []),
        ]}
        title="News Advertisements"
        description="The highlighted switch controls every advertisement on this tenant's news page. Each row is one advertisement already published there."
        actions={
          <AdminBackButton
            href={tenantId ? `/admin?tenant=${encodeURIComponent(tenantId)}` : '/admin'}
            label="Back to admin home"
          />
        }
        footer={
          <AdminTenantIdBanner
            tenantId={tenantId}
            contextLine="News page advertisement slots and master switch for this tenant."
          />
        }
      />

      {!tenantId && (
        <div className="bg-white rounded-lg shadow-md p-6 text-gray-700">
          Select a tenant to change news advertisements.
        </div>
      )}

      {tenantId && loading && (
        <div className="bg-white rounded-lg shadow-md p-6 text-gray-600">Loading news advertisement switches...</div>
      )}

      {tenantId && !loading && settings && (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-700 shadow-lg">
            <div className="flex flex-col gap-6 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-7">
              <div className="text-white">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-100">Master switch</p>
                <h2 className="mt-1 text-2xl font-bold">News advertisements</h2>
                <p className="mt-2 max-w-xl text-sm text-sky-100">
                  {settings.adsEnabled
                    ? 'Advertisements are allowed on the news page. Use the table to hide a single slot.'
                    : 'Every news advertisement is off. Slot switches stay hidden until this is turned on.'}
                </p>
              </div>
              <div className="rounded-2xl bg-white px-6 py-4 shadow-md">
                <Switch
                  on={settings.adsEnabled}
                  disabled={saving}
                  offLabel="Off"
                  onLabel="On"
                  onToggle={() => persist({ ...settings, adsEnabled: !settings.adsEnabled })}
                />
              </div>
            </div>
          </section>

          {settings.adsEnabled && (
            <AdminViewSectionCard
              title="Ad Slots"
              subtitle="One row for each advertisement already on the news page"
              tone={ADMIN_VIEW_TONES.indigo}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
                </svg>
              }
            >
              {slots.length === 0 ? (
                <p className="py-4 text-sm text-gray-600">No advertisements are published on this tenant&apos;s news page.</p>
              ) : (
                <>
                  <AdminMobileCardList className="px-4 py-4">
                    {slots.map((slot) => {
                      const key = String(slot.id);
                      const shown = settings.slots[key] !== false;
                      return (
                        <article
                          key={key}
                          className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                            <h3 className="text-base font-bold text-gray-900 break-words min-w-0 flex-1">
                              {slot.label}
                            </h3>
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold shrink-0 ${
                                shown ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                              }`}
                            >
                              {shown ? 'Shown' : 'Hidden'}
                            </span>
                          </div>
                          <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-4">
                            <div>
                              <dt className="text-xs font-semibold text-indigo-800 uppercase">ID</dt>
                              <dd>{slot.id}</dd>
                            </div>
                            <div>
                              <dt className="text-xs font-semibold text-indigo-800 uppercase">Position</dt>
                              <dd className="break-words">{slot.position}</dd>
                            </div>
                          </dl>
                          <Switch
                            compact
                            on={shown}
                            disabled={saving}
                            offLabel="Hidden"
                            onLabel="Shown"
                            onToggle={() =>
                              persist({
                                ...settings,
                                slots: { ...settings.slots, [key]: !shown },
                              })
                            }
                          />
                        </article>
                      );
                    })}
                  </AdminMobileCardList>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gradient-to-r from-blue-600 to-blue-800 text-white">
                        <tr>
                          <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">ID</th>
                          <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Position</th>
                          <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Status</th>
                          <th scope="col" className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Visibility</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 bg-white">
                        {slots.map((slot) => {
                          const key = String(slot.id);
                          const shown = settings.slots[key] !== false;
                          return (
                            <tr key={key} className="hover:bg-sky-50/60">
                              <td className="whitespace-nowrap px-6 py-4 text-sm font-semibold text-gray-900">{slot.id}</td>
                              <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-800">
                                <span className="font-medium">{slot.label}</span>
                                <span className="ml-2 text-gray-500">{slot.position}</span>
                              </td>
                              <td className="whitespace-nowrap px-6 py-4">
                                <span
                                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                                    shown ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                                  }`}
                                >
                                  {shown ? 'Shown' : 'Hidden'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-6 py-4">
                                <Switch
                                  compact
                                  on={shown}
                                  disabled={saving}
                                  offLabel="Hidden"
                                  onLabel="Shown"
                                  onToggle={() =>
                                    persist({
                                      ...settings,
                                      slots: { ...settings.slots, [key]: !shown },
                                    })
                                  }
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </AdminViewSectionCard>
          )}

        </div>
      )}

      {tenantId && !loading && (status || saving) && (
        <p className={`mt-4 text-sm ${status?.startsWith('Saved') ? 'text-emerald-700' : status ? 'text-red-600' : 'text-gray-500'}`}>
          {saving ? 'Saving...' : status}
        </p>
      )}
    </AdminPageShell>
  );
}
