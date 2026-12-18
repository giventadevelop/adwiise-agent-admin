'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import AdminTenantFilterField from '../AdminTenantFilterField';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import { useAdminAccess, useAdminTenantId } from '../AdminTenantContext';
import type { UserProfileAccessRoleDTO } from '@/types';
import { fetchUserProfileAccessRolesServer } from './ApiServerActions';
import { fetchAssignableAccessRoles } from '@/app/admin/access-catalogs/ApiServerActions';

const PAGE_SIZE = 10;
const CLERK_ENVIRONMENTS = ['PRODUCTION', 'DEVELOPMENT', 'LOCAL'] as const;

const SEARCH_FIELDS = [
  { label: 'All fields', value: 'all' },
  { label: 'First Name', value: 'firstName' },
  { label: 'Last Name', value: 'lastName' },
  { label: 'Email', value: 'email' },
  { label: 'Role code', value: 'roleCode' },
  { label: 'Clerk user ID', value: 'clerkUserId' },
] as const;

const thClass =
  'px-4 sm:px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300 last:border-r-0 whitespace-nowrap';
const tdClass =
  'px-4 sm:px-6 py-4 text-sm text-gray-900 border-r border-gray-200 last:border-r-0 align-middle';

function FieldLabel({
  htmlFor,
  label,
  samples,
}: {
  htmlFor: string;
  label: string;
  samples: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1">
      {label} <span className="font-normal text-gray-500">({samples})</span>
    </label>
  );
}

function formatWhen(value?: string | null) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export default function UserProfileAccessRolesClient() {
  const { isPlatformSuperAdmin, canQueryAllTenants } = useAdminAccess();
  const tenantId = useAdminTenantId();
  const [draftSearch, setDraftSearch] = useState('');
  const [draftSearchField, setDraftSearchField] = useState('all');
  const [draftRoleCode, setDraftRoleCode] = useState('');
  const [draftClerkEnv, setDraftClerkEnv] = useState('');
  const [search, setSearch] = useState('');
  const [searchField, setSearchField] = useState('all');
  const [roleCode, setRoleCode] = useState('');
  const [clerkEnvironment, setClerkEnvironment] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<UserProfileAccessRoleDTO[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleOptions, setRoleOptions] = useState<{ code: string; label: string }[]>([]);
  const fetchSequence = useRef(0);

  useEffect(() => {
    fetchAssignableAccessRoles()
      .then((list) => {
        const options = (Array.isArray(list) ? list : [])
          .map((r) => ({
            code: String(r.code || ''),
            label: String(r.label || r.code || ''),
          }))
          .filter((r) => r.code);
        setRoleOptions(options);
      })
      .catch(() => setRoleOptions([]));
  }, []);

  const load = useCallback(async () => {
    const sequence = ++fetchSequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchUserProfileAccessRolesServer({
        search,
        searchField,
        roleCode,
        clerkEnvironment,
        page,
        pageSize: PAGE_SIZE,
        tenantId,
      });
      if (sequence !== fetchSequence.current) return;
      setRows(result.data);
      setTotalCount(result.totalCount);
    } catch (err) {
      if (sequence !== fetchSequence.current) return;
      setRows([]);
      setTotalCount(0);
      setError(err instanceof Error ? err.message : 'Failed to load mappings');
    } finally {
      if (sequence === fetchSequence.current) setLoading(false);
    }
  }, [search, searchField, roleCode, clerkEnvironment, page, tenantId]);

  useEffect(() => {
    load();
  }, [load]);

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(draftSearch);
    setSearchField(draftSearchField);
    setRoleCode(draftRoleCode);
    setClerkEnvironment(draftClerkEnv);
    setPage(1);
  };

  const clearSearch = () => {
    setDraftSearch('');
    setDraftSearchField('all');
    setDraftRoleCode('');
    setDraftClerkEnv('');
    setSearch('');
    setSearchField('all');
    setRoleCode('');
    setClerkEnvironment('');
    setPage(1);
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE) || 1;
  const isPrevDisabled = page <= 1 || loading;
  const isNextDisabled = page >= totalPages || loading;
  const startItem = totalCount > 0 ? (page - 1) * PAGE_SIZE + 1 : 0;
  const endItem = totalCount > 0 ? Math.min(page * PAGE_SIZE, totalCount) : 0;
  const listingAllTenants = canQueryAllTenants && !tenantId;

  return (
    <div className="w-full max-w-none mx-auto px-3 sm:px-6 lg:px-8 py-8">
      <style
        dangerouslySetInnerHTML={{
          __html: `
    .table-scroll-container {
      overflow-x: auto !important;
      overflow-y: visible !important;
      scrollbar-width: thin !important;
      scrollbar-color: #EC4899 #FCE7F3 !important;
      -ms-overflow-style: -ms-autohiding-scrollbar !important;
    }
    .table-scroll-container::-webkit-scrollbar {
      height: 20px !important;
      display: block !important;
      -webkit-appearance: none !important;
      appearance: none !important;
    }
    .table-scroll-container::-webkit-scrollbar-track {
      background: linear-gradient(90deg, #DBEAFE, #E9D5FF, #FCE7F3, #FED7AA) !important;
      border-radius: 10px !important;
      box-shadow: inset 0 0 6px rgba(0,0,0,0.15) !important;
    }
    .table-scroll-container::-webkit-scrollbar-thumb {
      background: linear-gradient(90deg, #3B82F6, #8B5CF6, #EC4899, #F97316) !important;
      border-radius: 10px !important;
      border: 4px solid #F3F4F6 !important;
      box-shadow: inset 0 0 6px rgba(0,0,0,0.4) !important;
      min-width: 50px !important;
      background-clip: padding-box !important;
    }
    .table-scroll-container::-webkit-scrollbar-thumb:hover {
      background: linear-gradient(90deg, #2563EB, #7C3AED, #DB2777, #EA580C) !important;
      border-color: #E5E7EB !important;
    }
    .table-scroll-container::-webkit-scrollbar-button { display: none !important; }
    .table-scroll-container::-webkit-scrollbar-corner { background: #E0E7FF !important; }
  `,
        }}
      />

      <AdminNavigation
        tenantId={tenantId}
        contextLine="Junction rows from user_profile_access_role joined with user_profile. Super Admin only. Edit roles on Manage Users."
      />

      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Profile Role Mappings', tone: 'violet' },
        ]}
      />
      <AdminPageHero
        tone="violet-fuchsia"
        badges={[
          { label: 'Access control', tone: 'violet', uppercase: true },
          ...(listingAllTenants
            ? [{ label: 'All tenants', tone: 'teal' as const }]
            : [{ label: 'Scoped tenant', tone: 'sky' as const }]),
          { label: `${totalCount} mappings`, tone: 'indigo' },
        ]}
        title="Profile Role Mappings"
        description="Review user profile access role assignments stored in user_profile_access_role."
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
        footer={
          listingAllTenants ? (
            <p className="text-sm text-violet-900/90">
              Listing mappings across all tenants. Narrow with the tenant filter if needed.
            </p>
          ) : undefined
        }
      />

      <AdminViewSectionCard
        title="Filter Role Mappings"
        subtitle="Search mappings by tenant, profile, or role."
        tone={ADMIN_VIEW_TONES.sky}
        className="mb-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
        }
      >
        <form className="flex flex-col sm:flex-row flex-wrap gap-4 items-end" onSubmit={applySearch}>
          {isPlatformSuperAdmin ? (
            <div className="w-full sm:w-56">
              <AdminTenantFilterField />
            </div>
          ) : null}
          <div className="w-full sm:w-44">
            <FieldLabel htmlFor="upr-search-field" label="Search in" samples="Email, Role code" />
            <select
              id="upr-search-field"
              value={draftSearchField}
              onChange={(e) => setDraftSearchField(e.target.value)}
              className="mt-1 block w-full border border-gray-400 rounded-xl px-3 py-2.5 text-base bg-white"
            >
              {SEARCH_FIELDS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:flex-1 min-w-[12rem]">
            <FieldLabel
              htmlFor="upr-search"
              label="Search"
              samples="rajeshnr2005@gmail.com, ADMIN, user_3NA…"
            />
            <div className="relative">
              <input
                id="upr-search"
                type="text"
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                className="mt-1 block w-full border border-gray-400 rounded-xl px-3 py-2.5 pr-10 text-base"
                placeholder="Type to search…"
              />
              {draftSearch ? (
                <SearchFieldClearButton label="Clear search" onClear={() => setDraftSearch('')} />
              ) : null}
            </div>
          </div>
          <div className="w-full sm:w-48">
            <FieldLabel htmlFor="upr-role" label="Role code" samples="ADMIN, MEMBER" />
            <select
              id="upr-role"
              value={draftRoleCode}
              onChange={(e) => setDraftRoleCode(e.target.value)}
              className="mt-1 block w-full border border-gray-400 rounded-xl px-3 py-2.5 text-base bg-white"
            >
              <option value="">All roles</option>
              {roleOptions.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-48">
            <FieldLabel htmlFor="upr-env" label="Clerk environment" samples="PRODUCTION" />
            <select
              id="upr-env"
              value={draftClerkEnv}
              onChange={(e) => setDraftClerkEnv(e.target.value)}
              className="mt-1 block w-full border border-gray-400 rounded-xl px-3 py-2.5 text-base bg-white"
            >
              <option value="">All environments</option>
              {CLERK_ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="flex-shrink-0 h-16 px-6 sm:px-8 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
              title="Search"
              aria-label="Search"
            >
              <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-teal-200 flex items-center justify-center">
                <svg className="w-7 h-7 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <span className="font-semibold text-base sm:text-lg text-teal-700">Search</span>
            </button>
            <button
              type="button"
              onClick={clearSearch}
              className="flex-shrink-0 h-16 px-6 sm:px-8 rounded-xl bg-fuchsia-100 hover:bg-fuchsia-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
              title="Clear search"
              aria-label="Clear search"
            >
              <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-fuchsia-200 flex items-center justify-center">
                <svg className="w-7 h-7 text-fuchsia-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-base sm:text-lg text-fuchsia-700">Clear</span>
            </button>
          </div>
        </form>
      </AdminViewSectionCard>

      {error ? (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <AdminViewSectionCard
        title="Role Mapping Records"
        subtitle={`Showing ${totalCount} matching mapping${totalCount === 1 ? '' : 's'}.`}
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        }
      >

      <div
        className="rounded-lg shadow w-full overflow-hidden mb-6"
        style={{
          background: 'linear-gradient(to right, #3B82F6, #8B5CF6, #EC4899, #F97316)',
          padding: '4px',
        }}
      >
        <div
          className="w-full table-scroll-container"
          style={{
            overflowX: 'auto',
            overflowY: 'visible',
            WebkitOverflowScrolling: 'touch',
            maxWidth: '100%',
            position: 'relative',
            width: '100%',
            minHeight: '1px',
            background: 'linear-gradient(to right, #3B82F6, #8B5CF6, #EC4899, #F97316)',
            borderRadius: '8px',
            padding: '12px',
          }}
        >
          <table
            className="divide-y divide-gray-300 w-full"
            style={{
              width: '100%',
              minWidth: 'max-content',
              background: 'rgba(255, 255, 255, 0.95)',
              borderRadius: '8px',
              overflow: 'hidden',
            }}
          >
            <thead className="bg-gray-50">
              <tr>
                <th className={thClass}>Actions</th>
                <th className={thClass}>ID</th>
                <th className={thClass}>Tenant</th>
                <th className={thClass}>Profile ID</th>
                <th className={thClass}>Role</th>
                <th className={thClass}>First name</th>
                <th className={thClass}>Last name</th>
                <th className={thClass}>Email</th>
                <th className={thClass}>Clerk env</th>
                <th className={thClass}>Clerk user ID</th>
                <th className={thClass}>Clerk org ID</th>
                <th className={thClass}>Clerk org role</th>
                <th className={thClass}>Created</th>
                <th className={thClass}>Updated</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={14} className={`${tdClass} text-center text-gray-500`}>
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={14} className={`${tdClass} text-center text-gray-500`}>
                    No role mappings found
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={row.id ?? `${row.userProfileId}-${row.roleCode}-${index}`}
                    className={`hover:bg-yellow-100 transition-colors ${
                      index % 2 === 0 ? 'bg-white' : 'bg-blue-50'
                    }`}
                  >
                    <td className={`${tdClass} min-w-[16rem]`}>
                      {row.userProfileId ? (
                        <AdminTableActionButtons
                          size="large"
                          viewHref={`/admin/manage-usage/${row.userProfileId}/edit`}
                          viewTitle="Edit user profile"
                        />
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className={`${tdClass} font-mono`}>{row.id ?? '—'}</td>
                    <td className={`${tdClass} font-mono text-xs`}>{row.tenantId || '—'}</td>
                    <td className={`${tdClass} font-mono`}>{row.userProfileId ?? '—'}</td>
                    <td className={tdClass}>
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                        {row.roleCode || '—'}
                      </span>
                    </td>
                    <td className={tdClass}>{row.firstName || '—'}</td>
                    <td className={tdClass}>{row.lastName || '—'}</td>
                    <td className={tdClass}>{row.email || '—'}</td>
                    <td className={tdClass}>
                      {row.clerkEnvironment ? (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                          {row.clerkEnvironment}
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-orange-100 text-orange-800">
                          UNKNOWN
                        </span>
                      )}
                    </td>
                    <td className={`${tdClass} font-mono text-xs max-w-[14rem] truncate`} title={row.clerkUserId || undefined}>
                      {row.clerkUserId || '—'}
                    </td>
                    <td className={`${tdClass} font-mono text-xs`}>{row.clerkOrgId || '—'}</td>
                    <td className={tdClass}>{row.clerkOrgRole || '—'}</td>
                    <td className={`${tdClass} whitespace-nowrap`}>{formatWhen(row.createdAt)}</td>
                    <td className={`${tdClass} whitespace-nowrap`}>{formatWhen(row.updatedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-8">
        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={isPrevDisabled}
            className="h-16 px-6 sm:px-8 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-base sm:text-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-3 transition-all duration-300 hover:scale-105 hover:shadow-md"
            title="Previous Page"
            aria-label="Previous Page"
          >
            <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
            </div>
            <span>Previous</span>
          </button>
          <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
            <span className="text-sm font-bold text-blue-700">
              Page <span className="text-blue-600">{page}</span> of <span className="text-blue-600">{totalPages}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={isNextDisabled}
            className="h-16 px-6 sm:px-8 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-base sm:text-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-3 transition-all duration-300 hover:scale-105 hover:shadow-md"
            title="Next Page"
            aria-label="Next Page"
          >
            <span>Next</span>
            <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </button>
        </div>
        <div className="text-center mt-3">
          {totalCount > 0 ? (
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm text-gray-700">
                Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                <span className="font-bold text-blue-600">{totalCount}</span> mappings
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <span className="text-sm font-medium text-orange-700">No mappings found</span>
            </div>
          )}
        </div>
      </div>
      </AdminViewSectionCard>
    </div>
  );
}
