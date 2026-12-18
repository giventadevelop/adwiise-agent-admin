'use client';

import React, { useEffect, useState, useTransition } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import { ActionButton, IconAction, RetailNav, YellowCheckbox, fieldClass, labelClass } from '@/components/retail/RetailUi';
import { useAdminTenantId } from '../../AdminTenantContext';
import type { RetailConnectionMode, RetailIntegrationDTO, RetailLocationDTO, RetailSystemType } from '@/types/retail';
import {
  deleteRetailIntegrationServer,
  fetchRetailIntegrationsAdminServer,
  fetchRetailLocationsServer,
  saveRetailIntegrationServer,
} from '../retailServer';

const SYSTEM_TYPES: RetailSystemType[] = [
  'POS',
  'FUEL_CONTROLLER',
  'INVENTORY',
  'PAYROLL_SCHEDULING',
  'ACCOUNTING',
  'LOTTERY',
  'CAR_WASH',
  'FOODSERVICE',
  'OTHER',
];
const CONNECTION_MODES: RetailConnectionMode[] = ['API', 'FILE_UPLOAD', 'SFTP', 'MANUAL'];

const EMPTY: RetailIntegrationDTO = {
  tenantId: '',
  locationId: 0,
  systemType: 'POS',
  providerName: '',
  connectionMode: 'FILE_UPLOAD',
  configJson: '',
  credentialsRef: '',
  isEnabled: true,
};

export default function RetailIntegrationsPage() {
  const tenantId = useAdminTenantId();
  const [rows, setRows] = useState<RetailIntegrationDTO[]>([]);
  const [locations, setLocations] = useState<RetailLocationDTO[]>([]);
  const [form, setForm] = useState<RetailIntegrationDTO>(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';

  const reload = async () => {
    const [integrations, stores] = await Promise.all([
      fetchRetailIntegrationsAdminServer(tenantId),
      fetchRetailLocationsServer(tenantId),
    ]);
    setRows(integrations);
    setLocations(stores);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchRetailIntegrationsAdminServer(tenantId),
      fetchRetailLocationsServer(tenantId),
    ]).then(([integrations, stores]) => {
      if (cancelled) return;
      setRows(integrations);
      setLocations(stores);
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const selected = locations.find(location => location.id === form.locationId);
  const gasStore = selected?.retailerTypeCode === 'GAS_STATION';
  const systemTypes = gasStore ? SYSTEM_TYPES : SYSTEM_TYPES.filter(type => type !== 'FUEL_CONTROLLER');

  const save = () => {
    if (!form.tenantId.trim() || !form.locationId) {
      setError('Choose a store.');
      return;
    }
    startTransition(async () => {
      const saved = await saveRetailIntegrationServer({ ...form, id: editingId ?? undefined });
      if (!saved) {
        setError('The integration was not saved.');
        return;
      }
      setShowForm(false);
      await reload();
    });
  };

  return (
    <div className="relative z-0 w-full overflow-x-hidden box-border pt-28 sm:pt-32">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6">
        <AdminNavigation currentPage="retail" />
      </div>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        <AdminBreadcrumb
          accent="indigo-violet"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Retail', href: `/admin/retail${tenantQuery}`, tone: 'teal' },
            { label: 'Integrations', tone: 'violet' },
          ]}
        />

        <AdminPageHero
          tone="violet-fuchsia"
          className="mb-0"
          badges={[
            { label: 'Retail operations', tone: 'indigo', uppercase: true },
            { label: 'Integrations', tone: 'violet' },
            { label: `${rows.length} configured`, tone: 'fuchsia' },
            ...(tenantId ? [{ label: tenantId, tone: 'teal' as const }] : []),
          ]}
          title="Retail integrations"
          description="Connect each store's POS, fuel controller, inventory, payroll, and accounting systems."
          actions={
            <>
              <AdminBackButton href={`/admin/retail${tenantQuery}`} label="Back to Retail" />
              <div className="w-full sm:w-64">
                <ActionButton
                  tone="purple"
                  icon="plus"
                  label="Add integration"
                  onClick={() => {
                    setEditingId(null);
                    setForm({ ...EMPTY, tenantId: tenantId || '', locationId: locations[0]?.id || 0 });
                    setShowForm(true);
                    setError('');
                  }}
                />
              </div>
            </>
          }
        />

        <RetailNav tenantQuery={tenantQuery} current="integrations" />

        {showForm && (
          <AdminViewSectionCard
            title={editingId != null ? 'Edit integration' : 'Add integration'}
            subtitle="Configure the store system, connection mode, and credentials reference"
            tone={ADMIN_VIEW_TONES.fuchsia}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Store
                <select className={fieldClass} value={form.locationId} onChange={event => setForm({ ...form, locationId: Number(event.target.value) })}>
                  {locations.map(location => (
                    <option key={location.id} value={location.id}>{location.locationCode} ({location.retailerTypeCode})</option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>System
                <select className={fieldClass} value={form.systemType} onChange={event => setForm({ ...form, systemType: event.target.value as RetailSystemType })}>
                  {systemTypes.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
              </label>
              <label className={labelClass}>Provider
                <input className={fieldClass} value={form.providerName || ''} onChange={event => setForm({ ...form, providerName: event.target.value })} />
              </label>
              <label className={labelClass}>Connection
                <select className={fieldClass} value={form.connectionMode} onChange={event => setForm({ ...form, connectionMode: event.target.value as RetailConnectionMode })}>
                  {CONNECTION_MODES.map(mode => <option key={mode} value={mode}>{mode}</option>)}
                </select>
              </label>
              <label className={labelClass}>Credentials ref
                <input
                  className={fieldClass}
                  placeholder="demo-pos-loc3 or arn:aws:secretsmanager:..."
                  value={form.credentialsRef || ''}
                  onChange={event => setForm({ ...form, credentialsRef: event.target.value })}
                />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>Config JSON
                <textarea
                  className={`${fieldClass} min-h-[120px] font-mono text-xs`}
                  placeholder='{"baseUrl":"http://127.0.0.1:8091","siteId":"LQ-001","paths":{"transactions":"/v1/sites/{siteId}/transactions"}}'
                  value={form.configJson || ''}
                  onChange={event => setForm({ ...form, configJson: event.target.value })}
                />
              </label>
              <YellowCheckbox checked={form.isEnabled !== false} onChange={checked => setForm({ ...form, isEnabled: checked })} label="Enabled" />
              {error && (
                <p className="sm:col-span-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                  {error}
                </p>
              )}
              <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
                <ActionButton tone="blue" icon="save" label="Save" disabled={isPending} onClick={save} />
                <ActionButton tone="teal" icon="ban" label="Cancel" onClick={() => setShowForm(false)} />
              </div>
            </div>
          </AdminViewSectionCard>
        )}

        <AdminViewSectionCard
          title="Configured integrations"
          subtitle={`${rows.length} connection${rows.length === 1 ? '' : 's'} across ${locations.length} store${locations.length === 1 ? '' : 's'}`}
          tone={ADMIN_VIEW_TONES.violet}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          }
        >
          <div className="overflow-x-auto user-table-scroll-container rounded-xl border border-violet-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-purple-50 text-purple-900 text-left">
                <tr>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-4 py-3">System</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Credentials</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => {
                  const store = locations.find(location => location.id === row.locationId);
                  return (
                    <tr key={row.id} className="border-t hover:bg-purple-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{store?.locationCode || row.locationId}</td>
                      <td className="px-4 py-3">{row.systemType}</td>
                      <td className="px-4 py-3">{row.providerName}</td>
                      <td className="px-4 py-3">{row.connectionMode}</td>
                      <td className="px-4 py-3 font-mono text-xs max-w-[12rem] truncate" title={row.credentialsRef || ''}>{row.credentialsRef || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <IconAction tone="blue" icon="pencil" label="Edit integration" onClick={() => { setEditingId(row.id ?? null); setForm({ ...row, configJson: row.configJson || '', credentialsRef: row.credentialsRef || '' }); setShowForm(true); }} />
                          <IconAction tone="red" icon="trash" label="Delete integration" onClick={() => { if (row.id == null) return; startTransition(async () => { await deleteRetailIntegrationServer(row.id as number); await reload(); }); }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td className="px-4 py-6 text-center text-slate-600" colSpan={6}>
                      No integrations configured yet. Use Add integration to connect a store system.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </AdminViewSectionCard>
      </div>
    </div>
  );
}
