'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import RetailBusyDialog from '@/components/retail/RetailBusyDialog';
import { ActionButton, FilePickButton, RetailNav, fieldClass, labelClass } from '@/components/retail/RetailUi';
import { useAdminTenantId } from '../../AdminTenantContext';
import type { RetailLocationDTO } from '@/types/retail';
import { fetchRetailLocationsServer } from '../retailServer';

type UploadResult = {
  accepted?: boolean;
  posted?: boolean;
  stationCode?: string;
  metricDate?: string;
  locationName?: string;
  s3Prefix?: string;
  featureS3Key?: string;
  storage?: string;
  overwritten?: boolean;
  recommendations?: unknown[];
  controllerGallons?: number | null;
  message?: string;
  detail?: string;
  error?: string;
  path?: string;
  status?: number;
};

function normalizeUploadResult(raw: Record<string, unknown>): UploadResult {
  const recommendations = raw.recommendations ?? raw.recommendationList;
  return {
    accepted: raw.accepted as boolean | undefined,
    posted: Boolean(raw.posted ?? raw.Posted),
    stationCode: String(raw.stationCode ?? raw.station_code ?? ''),
    metricDate: String(raw.metricDate ?? raw.metric_date ?? ''),
    locationName: String(raw.locationName ?? raw.location_name ?? ''),
    s3Prefix: (raw.s3Prefix ?? raw.s3_prefix) as string | undefined,
    featureS3Key: (raw.featureS3Key ?? raw.feature_s3_key) as string | undefined,
    storage: raw.storage as string | undefined,
    overwritten: Boolean(raw.overwritten),
    recommendations: Array.isArray(recommendations) ? recommendations : [],
    controllerGallons: (raw.controllerGallons ?? raw.controller_gallons) as number | null | undefined,
    message: raw.message as string | undefined,
    detail: raw.detail as string | undefined,
    error: raw.error as string | undefined,
    path: raw.path as string | undefined,
    status: raw.status as number | undefined,
  };
}

export default function RetailUploadPage() {
  const tenantIdFromContext = useAdminTenantId();
  const searchParams = useSearchParams();
  const urlTenant = (searchParams?.get('tenant') ?? '').trim() || undefined;
  const tenantId = tenantIdFromContext || urlTenant;

  const [locations, setLocations] = useState<RetailLocationDTO[]>([]);
  const [locationId, setLocationId] = useState<number>(0);
  const [metricDate, setMetricDate] = useState('');
  const [registerFile, setRegisterFile] = useState<File | null>(null);
  const [fuelFile, setFuelFile] = useState<File | null>(null);
  // Start true so hard refresh / first paint shows the dialog before the effect runs.
  const [loadingStores, setLoadingStores] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<UploadResult | null>(null);
  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';

  useEffect(() => {
    if (!tenantId) {
      setLocations([]);
      setLocationId(0);
      // URL may resolve a moment after hard refresh; keep spinner only while a tenant is expected.
      setLoadingStores(Boolean(urlTenant));
      return;
    }
    let cancelled = false;
    setLoadingStores(true);
    setLocations([]);
    setLocationId(0);
    fetchRetailLocationsServer(tenantId)
      .then(stores => {
        if (cancelled) return;
        setLocations(stores);
        setLocationId(stores[0]?.id || 0);
      })
      .catch(() => {
        if (cancelled) return;
        setLocations([]);
        setLocationId(0);
      })
      .finally(() => {
        if (!cancelled) setLoadingStores(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId, urlTenant]);

  const selected = useMemo(
    () => locations.find(location => location.id === locationId),
    [locations, locationId],
  );
  const gasStore = selected?.retailerTypeCode === 'GAS_STATION' || selected?.retailerTypeCode === 'GAS_STATION_ENT';

  async function upload() {
    if (!locationId) {
      setError('Choose a store.');
      return;
    }
    if (!metricDate.trim()) {
      setError('Choose a business date.');
      return;
    }
    if (!registerFile) {
      setError('Choose a register file.');
      return;
    }
    if (gasStore && !fuelFile) {
      setError('Choose a fuel file for a gas station.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const form = new FormData();
      form.set('locationId', String(locationId));
      form.set('metricDate', metricDate.trim());
      if (tenantId) form.set('tenantId', tenantId);
      form.set('registerFile', registerFile);
      if (gasStore && fuelFile) form.set('fuelFile', fuelFile);
      const proxyUrl = tenantId
        ? `/api/proxy/retail-day-uploads/upload?tenantId=${encodeURIComponent(tenantId)}`
        : '/api/proxy/retail-day-uploads/upload';
      const response = await fetch(proxyUrl, { method: 'POST', body: form });
      const raw = (await response.json()) as Record<string, unknown>;
      const body = normalizeUploadResult(raw);
      // Fill identity from the form when the API omits it (older service builds).
      if (!body.stationCode && selected?.locationCode) body.stationCode = selected.locationCode;
      if (!body.locationName && selected?.locationName) body.locationName = selected.locationName;
      if (!body.metricDate && metricDate.trim()) body.metricDate = metricDate.trim();
      const incomplete = !body.stationCode || !body.metricDate;
      if (!response.ok || body.accepted === false || incomplete || body.posted !== true) {
        const detail =
          body.message ||
          body.detail ||
          body.error ||
          (incomplete
            ? 'The API returned an incomplete day result. Redeploy adwiise-agent-service (RetailDayUploadResource) and the engine image that serves POST /v1/uploads/day.'
            : body.posted !== true
              ? 'The day was accepted but not posted to the retail tables. Check that the serving engine can reach the API and FEATURE_STORE_S3_URI is set.'
              : '') ||
          `Upload failed (HTTP ${response.status}).`;
        setError(detail);
        setResult(null);
      } else {
        setResult(body);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The day was not uploaded.');
    } finally {
      setLoading(false);
    }
  }

  const showStoresDialog = loadingStores;
  const storeDialogTenant = tenantId || 'this organization';

  return (
    <div className="relative z-0 w-full overflow-x-hidden box-border pt-28 sm:pt-32">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6">
        <AdminNavigation currentPage="retail" />
      </div>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        <AdminBreadcrumb
          accent="sky-emerald"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Retail', href: `/admin/retail${tenantQuery}`, tone: 'teal' },
            { label: 'Upload day', tone: 'sky' },
          ]}
        />

        <AdminPageHero
          tone="sky-indigo"
          className="mb-0"
          badges={[
            { label: 'Retail operations', tone: 'indigo', uppercase: true },
            { label: 'Manual upload', tone: 'sky' },
            gasStore
              ? { label: 'Register + Fuel CSV', tone: 'amber' }
              : { label: 'Register CSV', tone: 'emerald' },
            ...(tenantId ? [{ label: tenantId, tone: 'teal' as const }] : []),
          ]}
          title="Upload day"
          description="Upload the register file for a store and date. Gas stations also need a fuel file. The day is saved to the retail tables. Uploading the same date again overwrites that day."
          actions={<AdminBackButton href={`/admin/retail${tenantQuery}`} label="Back to Retail" />}
        />

        <RetailNav tenantQuery={tenantQuery} current="upload" />

        <AdminViewSectionCard
          title="Upload store files"
          subtitle="Choose a store, business date, and CSV export files to import"
          tone={ADMIN_VIEW_TONES.blue}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Store
              <select
                className={fieldClass}
                value={locationId || ''}
                disabled={loadingStores || locations.length === 0}
                onChange={event => setLocationId(Number(event.target.value))}
              >
                {loadingStores && <option value="">Loading stores…</option>}
                {!loadingStores && locations.length === 0 && <option value="">No stores</option>}
                {locations.map(location => (
                  <option key={location.id} value={location.id}>
                    {location.locationCode} — {location.locationName} ({location.retailerTypeCode})
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Business date
              <input
                className={fieldClass}
                type="date"
                value={metricDate}
                onChange={event => setMetricDate(event.target.value)}
              />
            </label>
            <div>
              <span className={labelClass}>Register file</span>
              <FilePickButton
                tone="blue"
                icon="register"
                label="Choose register file"
                accept=".csv,text/csv"
                fileName={registerFile?.name}
                onChange={setRegisterFile}
              />
            </div>
            {gasStore && (
              <div>
                <span className={labelClass}>Fuel file</span>
                <FilePickButton
                  tone="amber"
                  icon="fuel"
                  label="Choose fuel file"
                  accept=".csv,text/csv"
                  fileName={fuelFile?.name}
                  onChange={setFuelFile}
                />
              </div>
            )}
            {error && (
              <p className="sm:col-span-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                {error}
              </p>
            )}
            {!loadingStores && tenantId && locations.length === 0 && (
              <p className="sm:col-span-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                No stores are available for tenant {tenantId}. Add a store on Locations before uploading a day.
              </p>
            )}
            <div className="sm:col-span-2 pt-3 border-t-2 border-emerald-300">
              <ActionButton
                tone="emerald"
                icon="upload"
                label={loading ? 'Uploading…' : 'Upload and save'}
                emphasized
                disabled={loading || loadingStores || locations.length === 0}
                onClick={upload}
              />
            </div>
          </div>
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Example files"
          subtitle="Sample CSV files dated 2026-07-08 for testing or formatting reference"
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          }
        >
          <ul className="list-disc pl-5 text-base text-sky-950 space-y-1.5">
            <li>
              <a className="underline font-medium hover:text-sky-700" href="/samples/manual-upload/gas-register.csv">
                gas-register.csv
              </a>{' '}
              and{' '}
              <a className="underline font-medium hover:text-sky-700" href="/samples/manual-upload/gas-fuel.csv">
                gas-fuel.csv
              </a>{' '}
              for a gas station
            </li>
            <li>
              <a className="underline font-medium hover:text-sky-700" href="/samples/manual-upload/liquor-register.csv">
                liquor-register.csv
              </a>
              {' · '}
              <a className="underline font-medium hover:text-sky-700" href="/samples/manual-upload/liquor-register-departments.csv">
                liquor-register-departments.csv
              </a>{' '}
              for a liquor store (no fuel file)
            </li>
          </ul>
          <p className="text-sm sm:text-base text-sky-900">
            The sample files stay dated 2026-07-08. The business date you choose above becomes the day that is saved.
          </p>
        </AdminViewSectionCard>

        {result && (
          <AdminViewSectionCard
            title="Day saved"
            subtitle={`Store ${result.stationCode || '—'}${result.locationName ? ` (${result.locationName})` : ''} · ${result.metricDate || '—'}`}
            tone={ADMIN_VIEW_TONES.emerald}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            <div className="text-base text-emerald-950 space-y-2">
              <p>
                Store <span className="font-semibold">{result.stationCode || '—'}</span>
                {result.locationName ? ` (${result.locationName})` : ''} on <span className="font-semibold">{result.metricDate || '—'}</span>.
              </p>
              <p>Posted to retail tables: <span className="font-semibold">{result.posted ? 'yes' : 'no'}</span>.</p>
              <p>Cards: <span className="font-semibold">{(result.recommendations || []).length}</span>.</p>
              {result.controllerGallons != null && (
                <p>Controller gallons: <span className="font-semibold">{result.controllerGallons}</span>.</p>
              )}
              {result.s3Prefix && (
                <p>
                  Inbox prefix: <code className="text-sm rounded bg-emerald-100 px-1.5 py-0.5">{result.s3Prefix}</code>
                </p>
              )}
              {result.featureS3Key && (
                <p>
                  Feature file: <code className="text-sm rounded bg-emerald-100 px-1.5 py-0.5">{result.featureS3Key}</code>
                </p>
              )}
              {result.overwritten && (
                <p className="font-semibold text-amber-800">This date was overwritten.</p>
              )}
              {result.storage === 'local' && (
                <p className="text-sm text-emerald-900">Files were stored on the engine host. Cloud uploads use the S3 feature store.</p>
              )}
            </div>
          </AdminViewSectionCard>
        )}
      </div>

      {showStoresDialog && !loading && (
        <RetailBusyDialog
          titleId="retail-upload-loading-title"
          title="Loading stores"
          message={`Loading the store list for tenant ${storeDialogTenant}. The store dropdown stays disabled until this finishes.`}
        />
      )}

      {loading && (
        <RetailBusyDialog
          titleId="retail-upload-saving-title"
          title="Uploading day"
          message={
            tenantId
              ? `Uploading files for tenant ${tenantId}. Please wait until the day is saved.`
              : 'Uploading files. Please wait until the day is saved.'
          }
        />
      )}
    </div>
  );
}
