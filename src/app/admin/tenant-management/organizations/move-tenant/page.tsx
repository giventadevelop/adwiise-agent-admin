import Link from 'next/link';
import { redirect } from 'next/navigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import MoveTenantOrganizationPicker from './MoveTenantOrganizationPicker';

interface PageProps {
  searchParams: { organizationId?: string } | Promise<{ organizationId?: string }>;
}

/**
 * Admin Home entry point for "Move a tenant ID to this organization".
 * The super admin picks the receiving organization here, then continues on
 * /admin/tenant-management/organizations/[id]/move-tenant.
 */
export default async function MoveTenantPickOrganizationPage({ searchParams }: PageProps) {
  await assertPlatformSuperAdmin();
  const resolved = await Promise.resolve(searchParams);
  const organizationId = Number.parseInt(resolved.organizationId || '', 10);
  if (Number.isFinite(organizationId) && organizationId > 0) {
    redirect(`/admin/tenant-management/organizations/${organizationId}/move-tenant`);
  }

  return (
    <div
      className="w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] py-8"
      style={adminPageTopStyle}
    >
      {/* Breadcrumb Navigation */}
      <nav
        className="mb-6 rounded-2xl border-2 border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-teal-50/90 px-3 py-2.5 sm:px-4 shadow-sm"
        aria-label="Breadcrumb"
      >
        <ol className="flex items-center flex-wrap gap-2">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-300 bg-indigo-100 hover:bg-indigo-200 px-3 py-1.5 text-xs sm:text-sm font-semibold text-indigo-800 shadow-sm cursor-pointer transition-all duration-200 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-200 text-indigo-700" aria-hidden="true">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </span>
              <span>Admin Dashboard</span>
            </Link>
          </li>

          <li className="inline-flex items-center text-indigo-400" aria-hidden="true">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </li>

          <li className="inline-flex items-center">
            <Link
              href="/admin/tenant-management/organizations"
              className="inline-flex items-center gap-2 rounded-xl border border-sky-300 bg-sky-100 hover:bg-sky-200 px-3 py-1.5 text-xs sm:text-sm font-semibold text-sky-800 shadow-sm cursor-pointer transition-all duration-200 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-200 text-sky-700" aria-hidden="true">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </span>
              <span>Organizations</span>
            </Link>
          </li>

          <li className="inline-flex items-center text-sky-400" aria-hidden="true">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </li>

          <li aria-current="page" className="inline-flex items-center">
            <span className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-teal-600 px-3 py-1.5 text-xs sm:text-sm font-bold text-white shadow-sm">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-500 text-white" aria-hidden="true">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </span>
              <span>Move tenant ID</span>
            </span>
          </li>
        </ol>
      </nav>

      {/* Gradient Hero Header */}
      <header className="mb-8 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-teal-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                Tenant transfer
              </span>
              <span className="inline-flex items-center rounded-full bg-teal-100 text-teal-800 border border-teal-300 px-3 py-1 text-xs font-bold">
                Step 1 of 2
              </span>
              <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1 text-xs font-bold">
                Super admin only
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              Move a tenant ID to an organization
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl leading-relaxed">
              Pick the organization that should receive the tenant ID. On the next page, you will enter the tenant ID, review its current owner, and confirm the move.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <AdminBackButton href="/admin" label="Back to Admin Home" />
            <Link
              href="/admin/tenant-management/organizations"
              className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
              title="Browse Organizations"
              aria-label="Browse Organizations"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <span className="font-semibold text-green-700">Organizations</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Workflow Step Tiles */}
      <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-4">
        <AdminViewStatTile
          label="Step 1 · Current"
          value="Pick organization"
          hint="Choose the receiving organization below"
          tone="bg-indigo-50 border-indigo-400 text-indigo-950 ring-2 ring-indigo-200"
        />
        <AdminViewStatTile
          label="Step 2 · Next"
          value="Look up tenant ID"
          hint="Inspect current owner and website settings"
          tone="bg-sky-50 border-sky-300 text-sky-950"
        />
        <AdminViewStatTile
          label="Step 3 · Final"
          value="Confirm transfer"
          hint="Move the tenant ID to the selected org"
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2">
          <MoveTenantOrganizationPicker />
        </div>

        <aside className="space-y-6">
          <AdminViewSectionCard
            title="Before you continue"
            subtitle="What to know about moving a tenant ID"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            <ul className="space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex-shrink-0 w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                <span>Nothing is changed on this page. You will review the tenant ID before confirming the transfer.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex-shrink-0 w-2 h-2 rounded-full bg-teal-500" aria-hidden="true" />
                <span>The receiving organization must already exist. Create it first if it is not listed.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex-shrink-0 w-2 h-2 rounded-full bg-indigo-500" aria-hidden="true" />
                <span>Only the organization ownership link changes; the tenant ID string and its settings row remain intact.</span>
              </li>
            </ul>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Related actions"
            subtitle="Other organization management shortcuts"
            tone={ADMIN_VIEW_TONES.violet}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            }
          >
            <div className="flex flex-col gap-3">
              <Link
                href="/admin/tenant-management/organizations/move-between"
                className="w-full h-14 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 px-4 transition-all duration-200 motion-safe:hover:scale-[1.02] cursor-pointer"
                title="Move Between Organizations"
                aria-label="Move Between Organizations"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
                <span className="font-semibold text-teal-800">Move Between Organizations</span>
              </Link>
              <Link
                href="/admin/tenant-management/organizations/new"
                className="w-full h-14 rounded-xl bg-purple-100 hover:bg-purple-200 flex items-center justify-center gap-3 px-4 transition-all duration-200 motion-safe:hover:scale-[1.02] cursor-pointer"
                title="Create New Organization"
                aria-label="Create New Organization"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-purple-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="font-semibold text-purple-800">Create New Organization</span>
              </Link>
            </div>
          </AdminViewSectionCard>
        </aside>
      </div>
    </div>
  );
}
