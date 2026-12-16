import AdminBackButton from '@/components/admin/AdminBackButton';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { listSuspensionOrganizations, listSuspensions } from './ApiServerActions';
import type { SuspensionOrganizationOption } from '@/types/tenantSuspension';
import SuspensionsClient from './SuspensionsClient';
import { AdminViewStatTile } from '@/components/admin/AdminViewSectionCard';
import Link from 'next/link';

type SearchParams = { tenant?: string; organization?: string };

interface PageProps {
  searchParams: SearchParams | Promise<SearchParams>;
}

export default async function SuspensionsPage({ searchParams }: PageProps) {
  await assertPlatformSuperAdmin();
  const resolved = await Promise.resolve(searchParams);

  let listError: string | null = null;
  let suspensions: Awaited<ReturnType<typeof listSuspensions>> = { tenants: [], organizations: [] };
  let organizations: SuspensionOrganizationOption[] = [];
  try {
    organizations = await listSuspensionOrganizations();
  } catch (error) {
    console.warn('[Suspensions] organization list failed:', error);
  }
  try {
    suspensions = await listSuspensions();
  } catch (error) {
    console.error('[Suspensions] list failed:', error);
    listError = 'The list of suspended sites could not be loaded. Refresh the page to try again.';
  }

  const suspendedTenantCount = suspensions.tenants.length;
  const suspendedOrgCount = suspensions.organizations.length;
  const orgOptionsWithFlags = organizations.filter(
    (org) => org.flags.websiteSuspended || org.flags.dashboardSuspended,
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" style={adminPageTopStyle}>
      <nav className="flex mb-6" aria-label="Breadcrumb">
        <ol className="inline-flex items-center flex-wrap gap-y-1 space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="inline-flex items-center text-sm font-medium text-slate-700 hover:text-blue-600 cursor-pointer transition-colors duration-200"
            >
              Admin Dashboard
            </Link>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="ml-1 text-sm font-medium text-slate-500 md:ml-2">Suspensions</span>
            </div>
          </li>
        </ol>
      </nav>

      <header className="mb-8 rounded-3xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                Access control
              </span>
              <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-950 border border-amber-300 px-3 py-1 text-xs font-bold">
                Platform super admin
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              Suspend sites and dashboards
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl">
              Turn off a tenant&apos;s public website, its admin and retail dashboards, or both (for example after
              missed payments). Filter by organization, suspend one tenant ID or all at once. Nothing is deleted, and
              platform super admins are never locked out. Changes reach live sites within about a minute.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <AdminBackButton href="/admin" label="Back to Admin Dashboard" />
          </div>
        </div>
      </header>

      <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminViewStatTile
          label="Suspended tenant IDs"
          value={String(suspendedTenantCount)}
          hint={suspendedTenantCount === 0 ? 'None right now' : 'Direct tenant flags'}
          tone={
            suspendedTenantCount > 0
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : 'bg-emerald-50 border-emerald-300 text-emerald-950'
          }
        />
        <AdminViewStatTile
          label="Suspended organizations"
          value={String(suspendedOrgCount)}
          hint={suspendedOrgCount === 0 ? 'No org-wide blocks' : 'Affects every tenant ID they own'}
          tone={
            suspendedOrgCount > 0
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-emerald-50 border-emerald-300 text-emerald-950'
          }
        />
        <AdminViewStatTile
          label="Orgs in picker"
          value={String(organizations.length)}
          hint={`${orgOptionsWithFlags} flagged in dropdown`}
          tone="bg-sky-50 border-sky-300 text-sky-950"
        />
        <AdminViewStatTile
          label="Total flags"
          value={String(suspendedTenantCount + suspendedOrgCount)}
          hint="Tenants + organizations currently suspended"
          tone="bg-violet-50 border-violet-300 text-violet-950"
        />
      </div>

      <SuspensionsClient
        initialTenantSearch={resolved?.tenant?.trim() || ''}
        initialOrganizationId={Number.parseInt(resolved?.organization || '', 10) || null}
        organizations={organizations}
        suspendedTenants={suspensions.tenants}
        suspendedOrganizations={suspensions.organizations}
        listError={listError}
      />
    </div>
  );
}
