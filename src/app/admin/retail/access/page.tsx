'use client';

import { useEffect, useState } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import { ActionButton, RetailNav, YellowCheckbox, fieldClass, labelClass } from '@/components/retail/RetailUi';
import { useAdminTenantId } from '../../AdminTenantContext';
import type { UserProfileDTO } from '@/types';
import type { RetailLocationDTO, RetailUserLocationAssignmentDTO, RetailUserRegionAssignmentDTO } from '@/types/retail';
import { RETAIL_REGIONAL_MANAGER_ROLE, RETAIL_STORE_MANAGER_ROLE } from '@/lib/retailAccess';
import {
  fetchRetailLocationAssignmentsServer,
  fetchRetailLocationsServer,
  fetchRetailPeopleServer,
  fetchRetailRegionAssignmentsServer,
  getRetailMorningAccess,
  replaceRetailLocationAssignmentsServer,
  replaceRetailRegionAssignmentsServer,
} from '../retailServer';

export default function RetailAccessPage() {
  const tenantId = useAdminTenantId();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [stores, setStores] = useState<RetailLocationDTO[]>([]);
  const [storeManagers, setStoreManagers] = useState<UserProfileDTO[]>([]);
  const [regionalManagers, setRegionalManagers] = useState<UserProfileDTO[]>([]);
  const [locationAssignments, setLocationAssignments] = useState<RetailUserLocationAssignmentDTO[]>([]);
  const [regionAssignments, setRegionAssignments] = useState<RetailUserRegionAssignmentDTO[]>([]);
  const [storeManagerId, setStoreManagerId] = useState<number | null>(null);
  const [selectedLocations, setSelectedLocations] = useState<number[]>([]);
  const [regionalManagerId, setRegionalManagerId] = useState<number | null>(null);
  const [regionText, setRegionText] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantId) {
      setAllowed(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const access = await getRetailMorningAccess(tenantId);
      if (cancelled) return;
      if (!access.canAssign) {
        setAllowed(false);
        return;
      }
      const [loadedStores, loadedStoreManagers, loadedRegional, loadedLocations, loadedRegions] = await Promise.all([
        fetchRetailLocationsServer(tenantId),
        fetchRetailPeopleServer(tenantId, RETAIL_STORE_MANAGER_ROLE),
        fetchRetailPeopleServer(tenantId, RETAIL_REGIONAL_MANAGER_ROLE),
        fetchRetailLocationAssignmentsServer(tenantId),
        fetchRetailRegionAssignmentsServer(tenantId),
      ]);
      if (cancelled) return;
      setStores(loadedStores);
      setStoreManagers(loadedStoreManagers);
      setRegionalManagers(loadedRegional);
      setLocationAssignments(loadedLocations);
      setRegionAssignments(loadedRegions);
      setStoreManagerId(loadedStoreManagers[0]?.id ?? null);
      setRegionalManagerId(loadedRegional[0]?.id ?? null);
      setAllowed(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  useEffect(() => {
    if (storeManagerId == null) return;
    setSelectedLocations(
      locationAssignments.filter(row => row.userProfileId === storeManagerId).map(row => row.locationId)
    );
  }, [storeManagerId, locationAssignments]);

  useEffect(() => {
    if (regionalManagerId == null) return;
    setRegionText(
      regionAssignments
        .filter(row => row.userProfileId === regionalManagerId)
        .map(row => row.region)
        .join(', ')
    );
  }, [regionalManagerId, regionAssignments]);

  const saveStores = async () => {
    if (!tenantId || storeManagerId == null) return;
    const ok = await replaceRetailLocationAssignmentsServer(storeManagerId, selectedLocations, tenantId);
    setMessage(ok ? 'Store assignments saved.' : 'Store assignments were not saved.');
    if (ok) {
      const rows = await fetchRetailLocationAssignmentsServer(tenantId);
      setLocationAssignments(rows);
    }
  };

  const saveRegions = async () => {
    if (!tenantId || regionalManagerId == null) return;
    const regions = regionText.split(',').map(region => region.trim()).filter(Boolean);
    const ok = await replaceRetailRegionAssignmentsServer(regionalManagerId, regions, tenantId);
    setMessage(ok ? 'Region assignments saved.' : 'Region assignments were not saved.');
    if (ok) {
      const rows = await fetchRetailRegionAssignmentsServer(tenantId);
      setRegionAssignments(rows);
    }
  };

  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';

  return (
    <div className="relative z-0 w-full overflow-x-hidden box-border pt-28 sm:pt-32">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6">
        <AdminNavigation currentPage="retail-access" />
      </div>
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        <AdminBreadcrumb
          accent="emerald-teal"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Retail', href: `/admin/retail${tenantQuery}`, tone: 'teal' },
            { label: 'Assign managers', tone: 'emerald' },
          ]}
        />

        <AdminPageHero
          tone="emerald-teal"
          className="mb-0"
          badges={[
            { label: 'Retail operations', tone: 'indigo', uppercase: true },
            { label: 'Access control', tone: 'emerald' },
            ...(tenantId ? [{ label: tenantId, tone: 'teal' as const }] : []),
          ]}
          title="Retail assignments"
          description="Owners assign a store manager to stores and a regional manager to region names. A store with a blank region stays off the regional list."
          actions={<AdminBackButton href={`/admin/retail${tenantQuery}`} label="Back to Retail" />}
        />

        <RetailNav tenantQuery={tenantQuery} current="access" showAccess />

        {allowed === false && (
          <AdminViewSectionCard
            title="Access restricted"
            subtitle="Owner or admin permission required"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            }
          >
            <p className="text-sm sm:text-base font-medium text-amber-950">
              Only an owner or admin can assign retail managers.
            </p>
          </AdminViewSectionCard>
        )}

        {allowed && (
          <div className="space-y-6">
            {message && (
              <div
                className={`rounded-xl border-2 px-4 py-3 text-sm sm:text-base font-semibold ${
                  message.includes('not saved')
                    ? 'border-rose-300 bg-rose-50 text-rose-900'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                }`}
              >
                {message}
              </div>
            )}

            <AdminViewSectionCard
              title="Store manager"
              subtitle="Select a store manager and choose the stores they can open"
              tone={ADMIN_VIEW_TONES.emerald}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
            >
              <select
                className={fieldClass}
                value={storeManagerId ?? ''}
                onChange={event => setStoreManagerId(event.target.value ? Number(event.target.value) : null)}
              >
                {storeManagers.map(person => (
                  <option key={person.id} value={person.id}>
                    {person.email || person.userId}
                  </option>
                ))}
              </select>
              {storeManagers.length === 0 && (
                <p className="text-sm text-emerald-900/80">No profile with role RETAIL_STORE_MANAGER for this tenant.</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {stores.map(store => (
                  <YellowCheckbox
                    key={store.id}
                    checked={store.id != null && selectedLocations.includes(store.id)}
                    onChange={() => {
                      if (store.id == null) return;
                      setSelectedLocations(current =>
                        current.includes(store.id as number)
                          ? current.filter(id => id !== store.id)
                          : [...current, store.id as number]
                      );
                    }}
                    label={`${store.locationCode} ${store.region ? `(${store.region})` : '(no region)'}`}
                  />
                ))}
              </div>
              <div className="w-full sm:max-w-xs">
                <ActionButton tone="emerald" icon="save" label="Save stores" onClick={saveStores} />
              </div>
            </AdminViewSectionCard>

            <AdminViewSectionCard
              title="Regional manager"
              subtitle="Select a regional manager and enter region names separated by commas"
              tone={ADMIN_VIEW_TONES.violet}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
              }
            >
              <select
                className={fieldClass}
                value={regionalManagerId ?? ''}
                onChange={event => setRegionalManagerId(event.target.value ? Number(event.target.value) : null)}
              >
                {regionalManagers.map(person => (
                  <option key={person.id} value={person.id}>
                    {person.email || person.userId}
                  </option>
                ))}
              </select>
              {regionalManagers.length === 0 && (
                <p className="text-sm text-violet-900/80">No profile with role RETAIL_REGIONAL_MANAGER for this tenant.</p>
              )}
              <label className={labelClass}>
                Regions, separated by commas
                <input
                  className={fieldClass}
                  value={regionText}
                  onChange={event => setRegionText(event.target.value)}
                />
              </label>
              <div className="w-full sm:max-w-xs">
                <ActionButton tone="purple" icon="save" label="Save regions" onClick={saveRegions} />
              </div>
            </AdminViewSectionCard>
          </div>
        )}
      </div>
    </div>
  );
}
