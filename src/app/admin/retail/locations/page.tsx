'use client';

import React, { useEffect, useState, useTransition } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import { ActionButton, IconAction, PageFooter, RetailNav, YellowCheckbox, fieldClass, labelClass } from '@/components/retail/RetailUi';
import { fetchRetailerTypes } from '@/app/admin/access-catalogs/ApiServerActions';
import { useAdminTenantId } from '../../AdminTenantContext';
import type { RetailLocationDTO, RetailLocationProfileDTO } from '@/types/retail';
import {
  canManageRetailLocationsServer,
  deleteRetailLocationServer,
  fetchRetailLocationsPageServer,
  fetchRetailProfilesServer,
  saveRetailLocationServer,
  saveRetailProfileServer,
} from '../retailServer';

const PAGE_SIZE = 20;
const GAS_PACK = 'GAS_STATION';
const FALLBACK_PACKS = [
  { code: 'GAS_STATION', label: 'Gas station' },
  { code: 'LIQUOR_STORE', label: 'Liquor store' },
  { code: 'DUNKIN_DONUTS', label: 'Dunkin' },
  { code: 'SEVEN_ELEVEN', label: '7-Eleven' },
  { code: 'RESTAURANT', label: 'Restaurant' },
  { code: 'CLINIC', label: 'Clinic' },
];

type LocationForm = Omit<RetailLocationDTO, 'id' | 'createdAt' | 'updatedAt'> & {
  profileId?: number;
  fuelDispenserCount?: number;
  hasCarWash?: boolean;
  hasLottery?: boolean;
  hasFoodservice?: boolean;
};

const EMPTY_FORM: LocationForm = {
  tenantId: '',
  locationName: '',
  locationCode: '',
  retailerTypeCode: GAS_PACK,
  brand: '',
  region: '',
  city: '',
  stateProvince: '',
  timezone: 'America/New_York',
  is24Hours: false,
  isActive: true,
  includedInSubscription: true,
  fuelDispenserCount: undefined,
  hasCarWash: false,
  hasLottery: false,
  hasFoodservice: false,
};

export default function RetailLocationsPage() {
  const tenantId = useAdminTenantId();
  const [locations, setLocations] = useState<RetailLocationDTO[]>([]);
  const [profiles, setProfiles] = useState<RetailLocationProfileDTO[]>([]);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState<LocationForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [packs, setPacks] = useState(FALLBACK_PACKS);
  const [isPending, startTransition] = useTransition();
  // Only a platform super-admin adds, removes, or counts a location. The server enforces the same rule.
  const [canManage, setCanManage] = useState(false);

  useEffect(() => {
    let cancelled = false;
    canManageRetailLocationsServer()
      .then((allowed) => {
        if (!cancelled) setCanManage(allowed);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';
  const gasPack = form.retailerTypeCode === GAS_PACK;
  const packChoices =
    form.retailerTypeCode && !packs.some((pack) => pack.code === form.retailerTypeCode)
      ? [{ code: form.retailerTypeCode, label: form.retailerTypeCode }, ...packs]
      : packs;

  useEffect(() => {
    let cancelled = false;
    fetchRetailerTypes(tenantId)
      .then((rows) => {
        const active = rows
          .filter(
            (row) =>
              row.isActive !== false &&
              row.code &&
              row.code !== 'RETAIL' &&
              row.code !== 'GAS_STATION_ENT' &&
              (row.siteTypeCode || 'RETAIL') === 'RETAIL'
          )
          .map((row) => ({ code: row.code, label: row.label || row.code }));
        if (!cancelled && active.length > 0) setPacks(active);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const reload = async (targetPage: number = page) => {
    setLoading(true);
    const [result, profileRows] = await Promise.all([
      fetchRetailLocationsPageServer(targetPage, PAGE_SIZE, tenantId),
      fetchRetailProfilesServer(tenantId),
    ]);
    setLocations(result.content);
    setTotalCount(result.totalElements);
    setTotalPages(result.totalPages);
    setProfiles(profileRows);
    setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetchRetailLocationsPageServer(page, PAGE_SIZE, tenantId),
      fetchRetailProfilesServer(tenantId),
    ]).then(([result, profileRows]) => {
      if (cancelled) return;
      setLocations(result.content);
      setTotalCount(result.totalElements);
      setTotalPages(result.totalPages);
      setProfiles(profileRows);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [page, tenantId]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, tenantId: tenantId || '' });
    setShowForm(true);
    setError('');
  };

  const openEdit = (location: RetailLocationDTO) => {
    const profile = profiles.find(row => row.locationId === location.id);
    setEditingId(location.id ?? null);
    setForm({
      tenantId: location.tenantId,
      locationName: location.locationName,
      locationCode: location.locationCode,
      retailerTypeCode: location.retailerTypeCode || GAS_PACK,
      brand: location.brand || '',
      region: location.region || '',
      city: location.city || '',
      stateProvince: location.stateProvince || '',
      timezone: location.timezone || 'America/New_York',
      is24Hours: location.is24Hours === true,
      isActive: location.isActive !== false,
      includedInSubscription: location.includedInSubscription !== false,
      profileId: profile?.id,
      fuelDispenserCount: profile?.fuelDispenserCount,
      hasCarWash: profile?.hasCarWash === true,
      hasLottery: profile?.hasLottery === true,
      hasFoodservice: profile?.hasFoodservice === true,
    });
    setShowForm(true);
    setError('');
  };

  const save = () => {
    if (!form.locationName.trim() || !form.locationCode.trim() || !form.tenantId.trim()) {
      setError('Name, code, and tenant are required.');
      return;
    }
    startTransition(async () => {
      const saved = await saveRetailLocationServer({
        id: editingId ?? undefined,
        tenantId: form.tenantId.trim(),
        locationName: form.locationName.trim(),
        locationCode: form.locationCode.trim(),
        retailerTypeCode: form.retailerTypeCode,
        brand: form.brand,
        region: form.region,
        city: form.city,
        stateProvince: form.stateProvince,
        timezone: form.timezone,
        is24Hours: form.is24Hours,
        isActive: form.isActive,
        includedInSubscription: form.includedInSubscription,
      });
      if (!saved?.id) {
        setError('The location was not saved.');
        return;
      }
      if (form.retailerTypeCode === GAS_PACK) {
        await saveRetailProfileServer({
          id: form.profileId,
          tenantId: saved.tenantId,
          locationId: saved.id,
          fuelDispenserCount: form.fuelDispenserCount,
          hasCarWash: form.hasCarWash,
          hasLottery: form.hasLottery,
          hasFoodservice: form.hasFoodservice,
        });
      }
      setShowForm(false);
      await reload(page);
    });
  };

  return (
    <div className="relative z-0 w-full overflow-x-hidden box-border pt-28 sm:pt-32">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6">
        <AdminNavigation currentPage="retail" />
      </div>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        <AdminBreadcrumb
          accent="blue-cyan"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Retail', href: `/admin/retail${tenantQuery}`, tone: 'teal' },
            { label: 'Locations', tone: 'blue' },
          ]}
        />

        <AdminPageHero
          tone="blue-indigo"
          className="mb-0"
          badges={[
            { label: 'Retail operations', tone: 'indigo', uppercase: true },
            { label: 'Locations', tone: 'blue' },
            { label: `${totalCount} store${totalCount === 1 ? '' : 's'}`, tone: 'sky' },
            ...(tenantId ? [{ label: tenantId, tone: 'teal' as const }] : []),
          ]}
          title="Retail locations"
          description="Manage stores for this organization. Dispenser and amenity fields show for a gas station."
          actions={
            <>
              <AdminBackButton href={`/admin/retail${tenantQuery}`} label="Back to Retail" />
              {canManage && (
                <div className="w-full sm:w-64">
                  <ActionButton tone="blue" icon="plus" label="Add location" onClick={openCreate} />
                </div>
              )}
            </>
          }
        />

        {!canManage && (
          <div className="flex items-start gap-3 rounded-xl border-2 border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>To add or remove a location, contact the platform team. You can edit the details of the locations listed here.</span>
          </div>
        )}

        <RetailNav tenantQuery={tenantQuery} current="locations" />

        {showForm && (
          <AdminViewSectionCard
            title={editingId != null ? 'Edit location' : 'Add location'}
            subtitle="Update store identity, pack type, schedule, and gas station profile"
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Tenant
                <input className={fieldClass} value={form.tenantId} disabled={!canManage} onChange={event => setForm({ ...form, tenantId: event.target.value })} />
              </label>
              <label className={labelClass}>Pack
                <select className={fieldClass} value={form.retailerTypeCode} onChange={event => setForm({ ...form, retailerTypeCode: event.target.value })}>
                  {packChoices.map(pack => <option key={pack.code} value={pack.code}>{pack.label}</option>)}
                </select>
              </label>
              <label className={labelClass}>Name
                <input className={fieldClass} value={form.locationName} onChange={event => setForm({ ...form, locationName: event.target.value })} />
              </label>
              <label className={labelClass}>Code
                <input className={fieldClass} value={form.locationCode} onChange={event => setForm({ ...form, locationCode: event.target.value })} />
              </label>
              <label className={labelClass}>Brand
                <input className={fieldClass} value={form.brand || ''} onChange={event => setForm({ ...form, brand: event.target.value })} />
              </label>
              <label className={labelClass}>Region
                <input className={fieldClass} value={form.region || ''} onChange={event => setForm({ ...form, region: event.target.value })} />
              </label>
              <label className={labelClass}>City
                <input className={fieldClass} value={form.city || ''} onChange={event => setForm({ ...form, city: event.target.value })} />
              </label>
              <label className={labelClass}>State
                <input className={fieldClass} value={form.stateProvince || ''} onChange={event => setForm({ ...form, stateProvince: event.target.value })} />
              </label>
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <YellowCheckbox checked={form.is24Hours === true} onChange={checked => setForm({ ...form, is24Hours: checked })} label="Open 24 hours" />
                {canManage && <YellowCheckbox checked={form.isActive !== false} onChange={checked => setForm({ ...form, isActive: checked })} label="Active" />}
                {canManage && <YellowCheckbox checked={form.includedInSubscription !== false} onChange={checked => setForm({ ...form, includedInSubscription: checked })} label="Counted in the location fee" />}
              </div>
              {gasPack && (
                <>
                  <label className={labelClass}>Dispensers
                    <input type="number" className={fieldClass} value={form.fuelDispenserCount ?? ''} onChange={event => setForm({ ...form, fuelDispenserCount: event.target.value ? Number(event.target.value) : undefined })} />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <YellowCheckbox checked={form.hasCarWash === true} onChange={checked => setForm({ ...form, hasCarWash: checked })} label="Car wash" />
                    <YellowCheckbox checked={form.hasLottery === true} onChange={checked => setForm({ ...form, hasLottery: checked })} label="Lottery" />
                    <YellowCheckbox checked={form.hasFoodservice === true} onChange={checked => setForm({ ...form, hasFoodservice: checked })} label="Food service" />
                  </div>
                </>
              )}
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
          title="Store directory"
          subtitle={`${totalCount} store${totalCount === 1 ? '' : 's'} · Page ${page + 1} of ${totalPages}`}
          tone={ADMIN_VIEW_TONES.blue}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
        >
          <div className="overflow-x-auto user-table-scroll-container rounded-xl border border-blue-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-blue-50 text-blue-900 text-left">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Pack</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {locations.map(location => (
                  <tr key={location.id} className="border-t hover:bg-blue-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{location.locationCode}</td>
                    <td className="px-4 py-3">{location.locationName}</td>
                    <td className="px-4 py-3">{location.retailerTypeCode}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          location.isActive === false
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {location.isActive === false ? 'No' : 'Yes'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <IconAction tone="blue" icon="pencil" label="Edit location" onClick={() => openEdit(location)} />
                        {canManage && <IconAction
                          tone="red"
                          icon="trash"
                          label="Delete location"
                          onClick={() => {
                            if (location.id == null) return;
                            startTransition(async () => {
                              await deleteRetailLocationServer(location.id as number);
                              await reload(page);
                            });
                          }}
                        />}
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && locations.length === 0 && (
                  <tr><td className="px-4 py-6 text-center text-slate-600" colSpan={5}>No locations for this tenant.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <PageFooter
            page={page}
            totalPages={totalPages}
            totalCount={totalCount}
            onPrev={() => setPage(current => current - 1)}
            onNext={() => setPage(current => current + 1)}
          />
        </AdminViewSectionCard>
      </div>
    </div>
  );
}
