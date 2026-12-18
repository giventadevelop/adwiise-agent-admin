'use client';

import React, { useState, useTransition } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import { ActionButton, RetailNav, fieldClass, labelClass } from '@/components/retail/RetailUi';
import { useAdminTenantId } from '../../AdminTenantContext';
import type { RetailLocationDTO } from '@/types/retail';
import { fetchRetailFuelRangeServer, fetchRetailLocationsServer, fetchRetailMetricsRangeServer } from '../retailServer';

type CompareRow = {
  location: RetailLocationDTO;
  sales: number;
  labor: number;
  waste: number;
  expectedProfit: number;
  actualProfit: number;
  gallons: number;
  fuelMargin: number;
};

function sum(values: Array<number | undefined>): number {
  return values.reduce<number>((total, value) => total + (value || 0), 0);
}

export default function RetailComparePage() {
  const tenantId = useAdminTenantId();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [rows, setRows] = useState<CompareRow[]>([]);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';
  const showFuel = rows.some(row => row.location.retailerTypeCode === 'GAS_STATION');

  const load = () => {
    if (!fromDate || !toDate) {
      setError('Choose a start date and an end date.');
      return;
    }
    startTransition(async () => {
      setError('');
      const [locations, metrics, fuelDays] = await Promise.all([
        fetchRetailLocationsServer(tenantId),
        fetchRetailMetricsRangeServer(fromDate, toDate, tenantId),
        fetchRetailFuelRangeServer(fromDate, toDate, tenantId),
      ]);
      setRows(locations.map(location => {
        const days = metrics.filter(metric => metric.locationId === location.id);
        const fuel = fuelDays.filter(day => day.locationId === location.id);
        const gas = location.retailerTypeCode === 'GAS_STATION';
        return {
          location,
          sales: sum(days.map(day => day.salesUsd)),
          labor: sum(days.map(day => day.laborCostUsd)),
          waste: sum(days.map(day => day.wasteCostUsd)),
          expectedProfit: sum(days.map(day => day.expectedProfitUsd)),
          actualProfit: sum(days.map(day => day.actualProfitUsd)),
          gallons: gas ? sum(fuel.map(day => day.fuelGallonsSold)) : 0,
          fuelMargin: gas && fuel.length > 0
            ? sum(fuel.map(day => day.fuelMarginCentsPerGallon)) / fuel.length
            : 0,
        };
      }));
    });
  };

  return (
    <div className="relative z-0 w-full overflow-x-hidden box-border pt-28 sm:pt-32">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6">
        <AdminNavigation currentPage="retail" />
      </div>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        <AdminBreadcrumb
          accent="rose-amber"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Retail', href: `/admin/retail${tenantQuery}`, tone: 'teal' },
            { label: 'Compare stores', tone: 'amber' },
          ]}
        />

        <AdminPageHero
          tone="amber-rose"
          className="mb-0"
          badges={[
            { label: 'Retail analytics', tone: 'indigo', uppercase: true },
            { label: 'Compare stores', tone: 'amber' },
            ...(rows.length > 0 ? [{ label: `${rows.length} store${rows.length === 1 ? '' : 's'}`, tone: 'orange' as const }] : []),
            ...(tenantId ? [{ label: tenantId, tone: 'teal' as const }] : []),
          ]}
          title="Compare stores"
          description="Compare sales, labor, waste, expected profit, actual profit, and fuel performance side by side across stores for any date range."
          actions={<AdminBackButton href={`/admin/retail${tenantQuery}`} label="Back to Retail" />}
        />

        <RetailNav tenantQuery={tenantQuery} current="compare" />

        <AdminViewSectionCard
          title="Date range"
          subtitle="Choose a start and end date, then load aggregated store totals"
          tone={ADMIN_VIEW_TONES.amber}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        >
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 items-end">
            <label className={labelClass}>From
              <input type="date" className={fieldClass} value={fromDate} onChange={event => setFromDate(event.target.value)} />
            </label>
            <label className={labelClass}>To
              <input type="date" className={fieldClass} value={toDate} onChange={event => setToDate(event.target.value)} />
            </label>
            <ActionButton tone="orange" icon="chart" label={isPending ? 'Loading' : 'Load'} disabled={isPending} onClick={load} />
          </div>
          {error && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {error}
            </p>
          )}
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Store comparison"
          subtitle={fromDate && toDate && rows.length > 0 ? `Totals from ${fromDate} to ${toDate}` : 'Side-by-side store performance'}
          tone={ADMIN_VIEW_TONES.orange}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          }
        >
          <div className="overflow-x-auto user-table-scroll-container rounded-xl border border-orange-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-orange-50 text-orange-900 text-left">
                <tr>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-4 py-3">Pack</th>
                  <th className="px-4 py-3">Sales</th>
                  <th className="px-4 py-3">Labor</th>
                  <th className="px-4 py-3">Waste</th>
                  <th className="px-4 py-3">Expected profit</th>
                  <th className="px-4 py-3">Actual profit</th>
                  {showFuel && <th className="px-4 py-3">Gallons</th>}
                  {showFuel && <th className="px-4 py-3">Fuel margin</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.location.id} className="border-t hover:bg-orange-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.location.locationCode}</td>
                    <td className="px-4 py-3">{row.location.retailerTypeCode}</td>
                    <td className="px-4 py-3">{row.sales.toFixed(2)}</td>
                    <td className="px-4 py-3">{row.labor.toFixed(2)}</td>
                    <td className="px-4 py-3">{row.waste.toFixed(2)}</td>
                    <td className="px-4 py-3">{row.expectedProfit.toFixed(2)}</td>
                    <td className="px-4 py-3">{row.actualProfit.toFixed(2)}</td>
                    {showFuel && <td className="px-4 py-3">{row.location.retailerTypeCode === 'GAS_STATION' ? row.gallons.toFixed(1) : ''}</td>}
                    {showFuel && <td className="px-4 py-3">{row.location.retailerTypeCode === 'GAS_STATION' ? row.fuelMargin.toFixed(1) : ''}</td>}
                  </tr>
                ))}
                {!isPending && rows.length === 0 && (
                  <tr>
                    <td className="px-4 py-6 text-center text-slate-600" colSpan={showFuel ? 9 : 7}>
                      Select a date range and click Load to compare stores.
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
