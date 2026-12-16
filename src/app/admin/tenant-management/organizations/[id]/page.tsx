import { fetchTenantOrganization } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import AdminRecordMissing, { isMissingRecordError } from '@/components/admin/AdminRecordMissing';
import Link from 'next/link';
import { TenantOrganizationDTO } from '@/app/admin/tenant-management/types';
import { formatOrganizationAddress } from '@/lib/formatOrganizationAddress';
import { resolveTenantOrganizationIdentity } from '@/lib/resolveTenantOrganizationIdentity';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import AdminBackButton from '@/components/admin/AdminBackButton';
import CascadeDeleteOrganizationButton from '@/app/admin/tenant-management/organizations/CascadeDeleteOrganizationButton';
import OrganizationActiveStatusButton from '@/app/admin/tenant-management/organizations/OrganizationActiveStatusButton';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import OrganizationTenantIdList from '@/app/admin/tenant-management/organizations/OrganizationTenantIdList';
import { fetchOrganizationTenantIdsPage } from '@/app/admin/tenant-management/organizations/tenantIdListActions';
import OrganizationBillingScopeCard from '@/app/admin/tenant-management/organizations/OrganizationBillingScopeCard';
import SuspensionDialogButton, { SuspensionBadges } from '@/app/admin/tenant-management/suspensions/SuspensionDialogButton';
import {
  AdminViewField,
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

interface PageProps {
  params: { id: string };
}

export default async function TenantOrganizationViewPage({ params }: PageProps) {
  const resolvedParams = typeof params.then === 'function' ? await params : params;
  const { id } = resolvedParams;
  const organizationId = parseInt(id);

  if (isNaN(organizationId)) {
    return (
      <AdminRecordMissing
        title="This organization is no longer available"
        message="The link does not match an organization. It may have been deleted. Go back to the organization list and open one that is still there."
        backHref="/admin/tenant-management/organizations"
        backLabel="Back to Organizations"
      />
    );
  }

  const adminAccess = await getCurrentAdminAccess();

  let organization: TenantOrganizationDTO | null = null;
  let error = null;

  try {
    organization = await fetchTenantOrganization(organizationId);
    if (!organization) {
      return (
        <AdminRecordMissing
          title="This organization is no longer available"
          message={`Organization #${organizationId} was deleted, or this page was left open after it was removed. Its tenant ids are no longer on this page.`}
          backHref="/admin/tenant-management/organizations"
          backLabel="Back to Organizations"
        />
      );
    }
  } catch (err) {
    if (isMissingRecordError(err)) {
      return (
        <AdminRecordMissing
          title="This organization is no longer available"
          message={`Organization #${organizationId} was deleted, or this page was left open after it was removed. Its tenant ids are no longer on this page.`}
          backHref="/admin/tenant-management/organizations"
          backLabel="Back to Organizations"
        />
      );
    }
    console.error('Error fetching organization:', err);
    error = 'The organization could not be loaded. Refresh the page, or go back to the list.';
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" style={adminPageTopStyle}>
        <div className="mb-8">
          <AdminBackButton href="/admin/tenant-management/organizations" label="Back to Organizations" />
        </div>
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <h3 className="text-sm font-medium text-red-800">Error loading organization</h3>
          <p className="mt-2 text-sm text-red-700">{error}</p>
        </div>
      </div>
    );
  }

  if (!organization) {
    return (
      <AdminRecordMissing
        title="This organization is no longer available"
        message={`Organization #${organizationId} was deleted, or this page was left open after it was removed.`}
        backHref="/admin/tenant-management/organizations"
        backLabel="Back to Organizations"
      />
    );
  }

  const tenantCountPage =
    organization.id != null
      ? await fetchOrganizationTenantIdsPage(organization.id, 0, 1).catch(() => null)
      : null;
  const tenantCount = tenantCountPage?.totalCount ?? 0;
  const tenantSummary =
    tenantCount === 0 ? 'No tenant IDs yet' : `${tenantCount} tenant ${tenantCount === 1 ? 'ID' : 'IDs'}`;
  const identity = resolveTenantOrganizationIdentity(organization, null);
  const monthlyChargeAmount = organization.monthlyFeeUsd != null ? Number(organization.monthlyFeeUsd) : 0;
  const monthlyChargeEnabled = Number.isFinite(monthlyChargeAmount) && monthlyChargeAmount > 0;
  const monthlyChargeLabel = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monthlyChargeEnabled ? monthlyChargeAmount : 0);
  const formattedAddress = formatOrganizationAddress(identity);
  const billingScopeLabel =
    organization.billingScope === 'ORGANIZATION' || monthlyChargeEnabled ? 'Organization' : 'Per website';
  const isSuspended =
    organization.websiteSuspended === true || organization.dashboardSuspended === true;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" style={adminPageTopStyle}>
      <nav className="flex mb-6" aria-label="Breadcrumb">
        <ol className="inline-flex items-center flex-wrap gap-y-1 space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="inline-flex items-center text-sm font-medium text-slate-700 hover:text-blue-600 cursor-pointer transition-colors duration-200"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Admin Dashboard
            </Link>
          </li>
          <li>
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <Link
                href="/admin/tenant-management/organizations"
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200"
              >
                Organizations
              </Link>
            </div>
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
              <span className="ml-1 text-sm font-medium text-slate-500 md:ml-2 truncate max-w-[12rem] sm:max-w-none">
                {organization.organizationName || 'Organization'}
              </span>
            </div>
          </li>
        </ol>
      </nav>

      {/* Hero header */}
      <header className="mb-8 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
                Organization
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
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              {organization.organizationName}
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl whitespace-pre-wrap">
              {identity?.description || 'No description provided'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center font-mono text-sm font-semibold text-indigo-900 bg-indigo-100 border border-indigo-300 rounded-lg px-3 py-1.5">
                DB #{organization.id != null ? organization.id : '—'}
              </span>
              <a
                href="#tenant-ids"
                className={`inline-flex items-center h-9 px-3 rounded-lg text-sm font-semibold border-2 cursor-pointer transition-colors duration-200 ${
                  tenantCount === 0
                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-400'
                    : 'bg-sky-100 hover:bg-sky-200 text-sky-900 border-sky-300'
                }`}
                title={
                  tenantCount === 0
                    ? 'No Tenant ID associated yet — go to the tenant ID list'
                    : 'Go to the tenant ID list'
                }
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
              href={`/admin/tenant-management/organizations/${id}/edit`}
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
              title="Edit Organization"
              aria-label="Edit Organization"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                  />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Edit Organization</span>
            </Link>
          </div>
        </div>
      </header>

      {/* KPI strip */}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2 space-y-6">
          <AdminViewSectionCard
            title="Identity"
            subtitle="Core record identifiers"
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0"
                />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <AdminViewField label="Database ID (PK)">
                <span className="inline-block font-mono font-semibold text-indigo-900 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
                  {organization.id != null ? organization.id : 'Not available'}
                </span>
              </AdminViewField>
              <AdminViewField label="Organization name">{organization.organizationName}</AdminViewField>
              <AdminViewField label="Created">
                {organization.createdAt ? new Date(organization.createdAt).toLocaleDateString() : 'Unknown'}
              </AdminViewField>
              <AdminViewField label="Updated">
                {organization.updatedAt ? new Date(organization.updatedAt).toLocaleDateString() : 'Unknown'}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Contact"
            subtitle="People and channels for this organization"
            tone={ADMIN_VIEW_TONES.teal}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <AdminViewField label="Contact email">{organization.contactEmail || 'Not provided'}</AdminViewField>
              <AdminViewField label="Contact phone">{organization.contactPhone || 'Not provided'}</AdminViewField>
              <AdminViewField label="Contact person">{organization.contactPersonName || 'Pending'}</AdminViewField>
              <AdminViewField label="Website URL">
                {identity?.websiteUrl ? (
                  <a
                    href={identity.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-700 hover:text-teal-900 underline underline-offset-2 cursor-pointer transition-colors duration-200"
                  >
                    {identity.websiteUrl}
                  </a>
                ) : (
                  'Not provided'
                )}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Location"
            subtitle="Mailing and display address"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            }
          >
            <dl>
              <AdminViewField label="Address">
                <span className="whitespace-pre-wrap">{formattedAddress ?? 'Not provided'}</span>
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            id="billing"
            title="Billing & monthly charge"
            subtitle="One organization charge; tenant IDs under it are complimentary when billed at org scope"
            tone={ADMIN_VIEW_TONES.emerald}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
          >
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span
                className={`inline-flex px-3 py-1 text-xs font-bold rounded-full border ${
                  monthlyChargeEnabled
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                    : 'bg-amber-100 text-amber-900 border-amber-400'
                }`}
              >
                {monthlyChargeEnabled ? 'Charge enabled' : 'Charge not enabled'}
              </span>
              <span className="text-lg font-bold text-slate-900">{monthlyChargeLabel}</span>
              <span className="text-sm font-semibold text-slate-600">{billingScopeLabel}</span>
            </div>
            <OrganizationBillingScopeCard
              organizationId={organization.id as number}
              homeTenantId={organization.websiteTenantIds?.[0] || organization.tenantId || ''}
              initialScope={
                organization.billingScope === 'ORGANIZATION' || monthlyChargeEnabled
                  ? 'ORGANIZATION'
                  : 'PER_TENANT'
              }
              initialAmount={monthlyChargeEnabled ? monthlyChargeAmount : 0}
            />
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Tenant ID workflows"
            subtitle="Provision, move, or reassign website tenant IDs"
            tone={ADMIN_VIEW_TONES.violet}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                />
              </svg>
            }
          >
            <div className="flex flex-col gap-3">
              <Link
                href={`/admin/onboarding-requests/new?organizationId=${organization.id}`}
                className="w-full flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
                title="Onboard a tenant ID"
                aria-label="Onboard a tenant ID"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="font-semibold text-emerald-700">Onboard a tenant ID</span>
              </Link>
              <Link
                href={`/admin/tenant-management/organizations/${organization.id}/move-tenant`}
                className="w-full flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
                title="Move a tenant ID to this organization"
                aria-label="Move a tenant ID to this organization"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                    />
                  </svg>
                </div>
                <span className="font-semibold text-indigo-700">Move a tenant ID to this organization</span>
              </Link>
              <Link
                href={`/admin/tenant-management/organizations/move-between?left=${organization.id}`}
                className="w-full flex-shrink-0 h-14 rounded-xl bg-fuchsia-100 hover:bg-fuchsia-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
                title="Move tenant IDs between two organizations"
                aria-label="Move tenant IDs between two organizations"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-fuchsia-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-fuchsia-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7h12m0 0l-4-4m4 4l-4 4M16 17H4m0 0l4 4m-4-4l4-4"
                    />
                  </svg>
                </div>
                <span className="font-semibold text-fuchsia-700">Move tenant IDs between two organizations</span>
              </Link>
            </div>
          </AdminViewSectionCard>

          <OrganizationTenantIdList
            organizationId={organizationId}
            canManageSuspensions={adminAccess.isPlatformSuperAdmin}
          />
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <AdminViewSectionCard
            title="Actions"
            subtitle="Edit and lifecycle controls"
            tone={ADMIN_VIEW_TONES.blue}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110 0m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110 0m0 4v2m0-6V4"
                />
              </svg>
            }
          >
            <div className="space-y-3">
              <Link
                href={`/admin/tenant-management/organizations/${id}/edit`}
                className="w-full flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 cursor-pointer"
                title="Edit Organization"
                aria-label="Edit Organization"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                </div>
                <span className="font-semibold text-blue-700">Edit Organization</span>
              </Link>
              {organization.id != null && adminAccess.isPlatformSuperAdmin && (
                <>
                  <OrganizationActiveStatusButton
                    organizationId={organization.id}
                    organizationName={organization.organizationName}
                    isActive={organization.isActive !== false}
                  />
                  <CascadeDeleteOrganizationButton
                    organizationId={organization.id}
                    organizationName={organization.organizationName}
                    isActive={organization.isActive !== false}
                  />
                </>
              )}
            </div>
          </AdminViewSectionCard>

          {organization.id != null && adminAccess.isPlatformSuperAdmin && (
            <AdminViewSectionCard
              id="suspension"
              title="Suspension"
              subtitle="Pause public sites and/or dashboards for every tenant ID under this org"
              tone={ADMIN_VIEW_TONES.rose}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                  />
                </svg>
              }
            >
              <div className="space-y-3">
                <SuspensionBadges
                  website={organization.websiteSuspended === true}
                  dashboard={organization.dashboardSuspended === true}
                />
                {organization.suspensionReason &&
                (organization.websiteSuspended || organization.dashboardSuspended) ? (
                  <p className="text-sm text-slate-700 rounded-lg bg-white border border-rose-100 px-3 py-2">
                    Note: {organization.suspensionReason}
                  </p>
                ) : null}
                <SuspensionDialogButton
                  fullWidth
                  target={{
                    kind: 'organization',
                    organizationId: organization.id,
                    organizationName: organization.organizationName,
                  }}
                  current={organization}
                />
                <Link
                  href="/admin/tenant-management/suspensions"
                  className="inline-flex text-sm font-semibold text-rose-700 hover:text-rose-900 underline underline-offset-2 cursor-pointer transition-colors duration-200"
                >
                  See everything that is suspended
                </Link>
              </div>
            </AdminViewSectionCard>
          )}

          <AdminViewSectionCard
            title="Quick links"
            subtitle="Related admin areas"
            tone={ADMIN_VIEW_TONES.cyan}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                />
              </svg>
            }
          >
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/admin/tenant-management/organizations"
                  className="font-semibold text-cyan-800 hover:text-cyan-950 underline underline-offset-2 cursor-pointer"
                >
                  All organizations
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/tenant-management/settings"
                  className="font-semibold text-cyan-800 hover:text-cyan-950 underline underline-offset-2 cursor-pointer"
                >
                  Tenant settings
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/onboarding-requests"
                  className="font-semibold text-cyan-800 hover:text-cyan-950 underline underline-offset-2 cursor-pointer"
                >
                  Onboarding requests
                </Link>
              </li>
            </ul>
          </AdminViewSectionCard>
        </aside>
      </div>
    </div>
  );
}
