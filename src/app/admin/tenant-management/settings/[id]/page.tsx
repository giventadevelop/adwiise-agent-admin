import { Suspense } from 'react';
import { fetchTenantSetting } from '@/app/admin/tenant-management/settings/ApiServerActions';
import AdminRecordMissing, { isMissingRecordError } from '@/components/admin/AdminRecordMissing';
import { loadOrganizationForTenantId } from '@/app/admin/tenant-management/organizations/websiteTenantIdsServer';
import Link from 'next/link';
import { TenantSettingsDTO, TenantOrganizationDTO } from '@/app/admin/tenant-management/types';
import TenantSettingsViewClient from './TenantSettingsViewClient';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { parseTenantSettingsTab, tenantSettingsTabQuery } from '@/lib/tenantSettingsTabs';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import {
  AdminViewField,
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

interface PageProps {
  params: { id: string };
  searchParams?: { tab?: string } | Promise<{ tab?: string }>;
}

export default async function TenantSettingsViewPage({ params, searchParams }: PageProps) {
  // Await params for Next.js 15+ compatibility
  const resolvedParams = await Promise.resolve(params);
  const { id } = resolvedParams;
  const resolvedSearchParams = await Promise.resolve(searchParams ?? {});
  const initialTab = parseTenantSettingsTab(resolvedSearchParams?.tab);
  const settingsId = parseInt(id);

  const missingSettings = (
    <AdminRecordMissing
      title="These tenant settings are no longer available"
      message={`Settings #${id} were deleted with their tenant. Open the settings list to continue.`}
      backHref="/admin/tenant-management/settings"
      backLabel="Back to Settings"
    />
  );

  if (isNaN(settingsId)) {
    return missingSettings;
  }

  // Organization pages are platform super admin only, so organization admins get no links to them.
  const { isPlatformSuperAdmin } = await getCurrentAdminAccess();

  // Fetch settings data
  let settings: TenantSettingsDTO | null = null;
  let organization: TenantOrganizationDTO | null = null;
  let error = null;

  try {
    settings = await fetchTenantSetting(settingsId);
    if (!settings) {
      return missingSettings;
    }

    const tenantId = settings.tenantId?.trim();
    if (!tenantId) {
      return (
        <AdminRecordMissing
          title="This tenant is no longer available"
          message={`Settings #${id} are not linked to a tenant id. The tenant was deleted, so these settings cannot be opened.`}
          backHref="/admin/tenant-management/settings"
          backLabel="Back to Settings"
        />
      );
    }

    const matchedOrganization = await loadOrganizationForTenantId(tenantId);
    if (matchedOrganization) {
      matchedOrganization.websiteTenantIds = [tenantId];
    }
    if (!matchedOrganization) {
      return (
        <AdminRecordMissing
          title="This tenant is no longer available"
          message={`Tenant ${tenantId} was deleted, so its settings are no longer on this page.`}
          backHref="/admin/tenant-management/settings"
          backLabel="Back to Settings"
        />
      );
    }
    organization = matchedOrganization;
  } catch (err) {
    if (isMissingRecordError(err)) {
      return missingSettings;
    }
    console.error('Error fetching settings:', err);
    error = 'These tenant settings could not be loaded. Refresh the page, or go back to the list.';
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-2 sm:px-3 py-8" style={adminPageTopStyle}>
        <div className="mb-8">
          <AdminBackButton href="/admin/tenant-management/settings" label="Back to Settings" />
        </div>

        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-red-400"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                Error loading settings
              </h3>
              <div className="mt-2 text-sm text-red-700">
                <p>{error}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!settings) {
    return missingSettings;
  }

  const activeFeatures = [
    settings.allowUserRegistration && 'User Registration',
    settings.enableWhatsappIntegration && 'WhatsApp',
    settings.enableEmailMarketing && 'Email Marketing',
    settings.enableGoogleAdsense && 'Google AdSense',
    settings.isMembershipSubscriptionEnabled && 'Membership',
    settings.enableGuestRegistration && 'Guest Registration',
  ].filter(Boolean) as string[];
  const customizations = [
    settings.customCss && 'Custom CSS',
    settings.customJs && 'Custom JS',
    settings.emailProviderConfig && 'Email Config',
    settings.primaryColor && 'Brand colors',
    settings.logoImageUrl && 'Logo',
  ].filter(Boolean) as string[];
  const limitsSet = [
    settings.maxEventsPerMonth != null && 'Events/month',
    settings.maxAttendeesPerEvent != null && 'Attendees/event',
    settings.defaultEventCapacity != null && 'Default capacity',
    settings.platformFeePercentage != null && 'Platform fee',
  ].filter(Boolean) as string[];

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
                href="/admin/tenant-management/settings"
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200"
              >
                Settings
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
              <span className="ml-1 text-sm font-medium text-slate-500 md:ml-2">Settings details</span>
            </div>
          </li>
        </ol>
      </nav>

      <header className="mb-8 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-emerald-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                Tenant settings
              </span>
              {organization ? (
                <span className="inline-flex items-center rounded-full bg-sky-100 text-sky-900 border border-sky-300 px-3 py-1 text-xs font-bold">
                  {organization.organizationName}
                </span>
              ) : null}
              <span className="inline-flex items-center font-mono text-xs font-semibold text-indigo-900 bg-indigo-100 border border-indigo-300 rounded-lg px-2.5 py-1">
                DB #{settings.id ?? '—'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              Tenant Settings
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl">
              Switch tabs below for General, Integrations, Limits, Homepage Hero, and Customization.
            </p>
            <div className="mt-4">
              <AdminTenantIdBanner
                tenantId={settings.tenantId}
                entityLabel="tenant settings"
                contextLine="Viewing tenant settings for this website Tenant ID."
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <AdminBackButton href="/admin/tenant-management/settings" label="Back to Settings" />
            <Link
              href={`/admin/tenant-management/settings/${id}/edit${tenantSettingsTabQuery(initialTab)}`}
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
              title="Edit Settings"
              aria-label="Edit Settings"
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
              <span className="font-semibold text-blue-700">Edit Settings</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminViewStatTile
          label="Active features"
          value={String(activeFeatures.length)}
          hint={activeFeatures.slice(0, 2).join(', ') || 'None enabled'}
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
        <AdminViewStatTile
          label="Registration"
          value={settings.allowUserRegistration ? 'On' : 'Off'}
          hint={settings.requireAdminApproval ? 'Approval required' : 'Open registration'}
          tone={
            settings.allowUserRegistration
              ? 'bg-sky-50 border-sky-300 text-sky-950'
              : 'bg-stone-50 border-stone-300 text-stone-900'
          }
        />
        <AdminViewStatTile
          label="WhatsApp"
          value={settings.enableWhatsappIntegration ? 'Enabled' : 'Disabled'}
          hint="Messaging integration"
          tone={
            settings.enableWhatsappIntegration
              ? 'bg-teal-50 border-teal-300 text-teal-950'
              : 'bg-stone-50 border-stone-300 text-stone-900'
          }
        />
        <AdminViewStatTile
          label="Limits set"
          value={String(limitsSet.length)}
          hint={limitsSet.join(', ') || 'No caps configured'}
          tone="bg-amber-50 border-amber-300 text-amber-950"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2 min-w-0">
          <TenantSettingsViewClient
            settings={settings}
            settingsId={settingsId}
            organization={organization}
            initialTab={initialTab}
            isPlatformSuperAdmin={isPlatformSuperAdmin}
          />
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <AdminViewSectionCard
            title="Actions"
            subtitle="Edit and related records"
            tone={ADMIN_VIEW_TONES.blue}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 0m-6 8a2 2 0 100-4m0 4a2 2 0 110 0m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110 0m0 4v2m0-6V4"
                />
              </svg>
            }
          >
            <div className="space-y-3">
              <Link
                href={`/admin/tenant-management/settings/${id}/edit${tenantSettingsTabQuery(initialTab)}`}
                className="w-full flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 cursor-pointer"
                title="Edit Settings"
                aria-label="Edit Settings"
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
                <span className="font-semibold text-blue-700">Edit Settings</span>
              </Link>
              {organization && isPlatformSuperAdmin ? (
                <Link
                  href={`/admin/tenant-management/organizations/${organization.id}`}
                  className="w-full flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 cursor-pointer"
                  title="View Organization"
                  aria-label="View Organization"
                >
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                      />
                    </svg>
                  </div>
                  <span className="font-semibold text-green-700">View Organization</span>
                </Link>
              ) : null}
            </div>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Settings summary"
            subtitle="Features, customizations, and limits at a glance"
            tone={ADMIN_VIEW_TONES.teal}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
            }
          >
            <dl className="space-y-4">
              <AdminViewField label="Active features">
                {activeFeatures.join(', ') || 'None'}
              </AdminViewField>
              <AdminViewField label="Customizations">
                {customizations.join(', ') || 'None'}
              </AdminViewField>
              <AdminViewField label="Limits set">{limitsSet.join(', ') || 'None'}</AdminViewField>
            </dl>
          </AdminViewSectionCard>

          {organization ? (
            <AdminViewSectionCard
              title="Organization"
              subtitle="Parent company record for this Tenant ID"
              tone={ADMIN_VIEW_TONES.green}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
              }
            >
              <dl className="space-y-4">
                <AdminViewField label="Name">
                  {isPlatformSuperAdmin ? (
                    <Link
                      href={`/admin/tenant-management/organizations/${organization.id}`}
                      className="font-semibold text-green-700 hover:text-green-900 underline underline-offset-2 cursor-pointer"
                    >
                      {organization.organizationName}
                    </Link>
                  ) : (
                    organization.organizationName
                  )}
                </AdminViewField>
                <AdminViewField label="Status">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      organization.isActive
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                        : 'bg-rose-100 text-rose-800 border-rose-400'
                    }`}
                  >
                    {organization.isActive ? 'Active' : 'Inactive'}
                  </span>
                </AdminViewField>
                <AdminViewField label="Subscription">
                  {organization.subscriptionStatus || 'Unknown'}
                </AdminViewField>
              </dl>
            </AdminViewSectionCard>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
