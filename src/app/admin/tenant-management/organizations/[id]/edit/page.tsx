import { fetchTenantOrganization } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import AdminRecordMissing, { isMissingRecordError } from '@/components/admin/AdminRecordMissing';
import OrganizationEditClient from './OrganizationEditClient';
import Link from 'next/link';
import { TenantOrganizationDTO } from '@/app/admin/tenant-management/types';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import AdminBackButton from '@/components/admin/AdminBackButton';
import OrganizationTenantIdList from '@/app/admin/tenant-management/organizations/OrganizationTenantIdList';
import { fetchOrganizationTenantIdsPage } from '@/app/admin/tenant-management/organizations/tenantIdListActions';
import { AdminViewStatTile } from '@/components/admin/AdminViewSectionCard';

interface PageProps {
  params: { id: string } | Promise<{ id: string }>;
}

const PAGE_FRAME_CLASS =
  'w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] py-8';

export default async function EditTenantOrganizationPage({ params }: PageProps) {
  // Await params for Next.js 15+ compatibility
  const { id } = await Promise.resolve(params);
  const organizationId = parseInt(id);

  const missingOrganization = (
    <AdminRecordMissing
      title="This organization is no longer available"
      message={`Organization #${id} was deleted, or this edit link is out of date. Open the organization list to continue.`}
      backHref="/admin/tenant-management/organizations"
      backLabel="Back to Organizations"
    />
  );

  if (isNaN(organizationId)) {
    return missingOrganization;
  }

  // Fetch organization data
  let organization: TenantOrganizationDTO | null = null;
  let error: string | null = null;

  try {
    organization = await fetchTenantOrganization(organizationId);
    if (!organization) {
      return missingOrganization;
    }
  } catch (err) {
    if (isMissingRecordError(err)) {
      return missingOrganization;
    }
    console.error('Error fetching organization:', err);
    error = 'The organization could not be loaded. Refresh the page, or go back to the list.';
  }

  if (error) {
    return (
      <div className={PAGE_FRAME_CLASS} style={adminPageTopStyle}>
        <div className="mb-8">
          <AdminBackButton href="/admin/tenant-management/organizations" label="Back to Organizations" />
        </div>

        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-red-500 mt-0.5"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-red-900">
                Error loading organization
              </h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!organization) {
    return missingOrganization;
  }

  // Same count as the organization view page: one row per tenant ID owned by this organization.
  const tenantCountPage = organization.id != null
    ? await fetchOrganizationTenantIdsPage(organization.id, 0, 1).catch(() => null)
    : null;
  const tenantCount = tenantCountPage?.totalCount ?? 0;
  const tenantSummary = tenantCount === 0
    ? 'No tenant IDs yet'
    : `${tenantCount} tenant ${tenantCount === 1 ? 'ID' : 'IDs'}`;

  const monthlyChargeAmount =
    organization.monthlyFeeUsd != null ? Number(organization.monthlyFeeUsd) : 0;
  const monthlyChargeEnabled = Number.isFinite(monthlyChargeAmount) && monthlyChargeAmount > 0;
  const monthlyChargeLabel = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monthlyChargeEnabled ? monthlyChargeAmount : 0);
  const billingScopeLabel =
    organization.billingScope === 'ORGANIZATION' || monthlyChargeEnabled
      ? 'Organization'
      : 'Per website';
  const isSuspended =
    organization.websiteSuspended === true || organization.dashboardSuspended === true;

  return (
    <div className={PAGE_FRAME_CLASS} style={adminPageTopStyle}>
      {/* Breadcrumb Navigation */}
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
          <li>
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <Link
                href="/admin/tenant-management/organizations"
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200"
              >
                Organizations
              </Link>
            </div>
          </li>
          <li>
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <Link
                href={`/admin/tenant-management/organizations/${id}`}
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200 truncate max-w-[12rem] sm:max-w-none"
              >
                {organization.organizationName || 'Organization'}
              </Link>
            </div>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <span className="ml-1 text-sm font-medium text-slate-500 md:ml-2">
                Edit
              </span>
            </div>
          </li>
        </ol>
      </nav>

      {/* Gradient Hero Header */}
      <header className="mb-8 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                Edit organization
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                  organization.isActive
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                    : 'bg-rose-100 text-rose-800 border-rose-400'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${organization.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`}
                  aria-hidden="true"
                />
                {organization.isActive ? 'Active' : 'Inactive'}
              </span>
              {isSuspended ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-900 border border-amber-400 px-3 py-1 text-xs font-bold">
                  Suspended
                </span>
              ) : null}
              <span className="inline-flex items-center font-mono text-xs font-semibold text-indigo-900 bg-indigo-100 border border-indigo-300 rounded-lg px-2.5 py-1">
                DB #{organization.id != null ? organization.id : '—'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              Edit {organization.organizationName || 'Organization'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl">
              Update company details, billing charge, contact information, and address. Website Tenant IDs, domain routing, and branding stay on Onboarding / Tenant Settings.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a
                href="#tenant-ids"
                className={`inline-flex items-center h-9 px-3 rounded-lg text-sm font-semibold border-2 cursor-pointer transition-colors duration-200 ${
                  tenantCount === 0
                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-400'
                    : 'bg-sky-100 hover:bg-sky-200 text-sky-900 border-sky-300'
                }`}
                title="Go to the tenant ID list"
                aria-label={
                  tenantCount === 0
                    ? 'No tenant IDs yet. Go to the tenant ID list'
                    : `${tenantSummary}. Go to the tenant ID list`
                }
              >
                {tenantSummary}
              </a>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <AdminBackButton href="/admin/tenant-management/organizations" label="Back to Organizations" />
            <Link
              href={`/admin/tenant-management/organizations/${id}`}
              className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
              title="View Organization Details"
              aria-label="View Organization Details"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              </div>
              <span className="font-semibold text-green-700">View Details</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Summary Stat Tiles */}
      <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminViewStatTile
          label="Status"
          value={organization.isActive ? 'Active' : 'Inactive'}
          hint={isSuspended ? 'Has suspension flags' : 'Operational state'}
          tone={
            organization.isActive
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-rose-50 border-rose-300 text-rose-950'
          }
        />
        <AdminViewStatTile
          label="Tenant IDs"
          value={String(tenantCount)}
          hint={tenantCount === 0 ? 'Create via onboarding' : 'Linked websites'}
          href="#tenant-ids"
          tone={
            tenantCount === 0
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-sky-50 border-sky-300 text-sky-950'
          }
        />
        <AdminViewStatTile
          label="Monthly charge"
          value={monthlyChargeLabel}
          hint={monthlyChargeEnabled ? billingScopeLabel : 'Not enabled'}
          href="#billing"
          tone={
            monthlyChargeEnabled
              ? 'bg-teal-50 border-teal-300 text-teal-950'
              : 'bg-stone-50 border-stone-300 text-stone-900'
          }
        />
        <AdminViewStatTile
          label="Billing scope"
          value={billingScopeLabel}
          hint="How sites under this org are billed"
          href="#billing"
          tone="bg-fuchsia-50 border-fuchsia-300 text-fuchsia-950"
        />
      </div>

      {/* Form */}
      <OrganizationEditClient organizationId={organizationId} organization={organization} />

      {/* Linked Tenant IDs */}
      <div className="mt-8">
        <OrganizationTenantIdList organizationId={organizationId} />
      </div>
    </div>
  );
}
