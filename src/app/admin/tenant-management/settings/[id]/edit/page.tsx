import { Suspense } from 'react';
import { fetchTenantSetting } from '@/app/admin/tenant-management/settings/ApiServerActions';
import AdminRecordMissing, { isMissingRecordError } from '@/components/admin/AdminRecordMissing';
import { loadOrganizationForTenantId } from '@/app/admin/tenant-management/organizations/websiteTenantIdsServer';
import { fetchRecentTenantOrganizationsForSelectServer } from '@/app/admin/tenant-management/organizations/organizationSelectServerActions';
import TenantSettingsEditClient from './TenantSettingsEditClient';
import Link from 'next/link';
import SatelliteDomainsGuidance from '@/components/admin/SatelliteDomainsGuidance';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { parseTenantSettingsTab, tenantSettingsTabQuery } from '@/lib/tenantSettingsTabs';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import { AdminViewStatTile } from '@/components/admin/AdminViewSectionCard';

interface PageProps {
  params: { id: string };
  searchParams?: { tab?: string } | Promise<{ tab?: string }>;
}

export default async function EditTenantSettingsPage({ params, searchParams }: PageProps) {
  // Await params for Next.js 15+ compatibility
  const resolvedParams = typeof params.then === 'function' ? await params : params;
  const { id } = resolvedParams;
  const resolvedSearchParams =
    searchParams && typeof (searchParams as Promise<{ tab?: string }>).then === 'function'
      ? await searchParams
      : searchParams;
  const initialTab = parseTenantSettingsTab(resolvedSearchParams?.tab);
  const access = await getCurrentAdminAccess();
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

  // Fetch settings data
  let settings = null;
  let organizations = [];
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
          message={`Settings #${id} are not linked to a tenant id. The tenant was deleted, so these settings cannot be edited.`}
          backHref="/admin/tenant-management/settings"
          backLabel="Back to Settings"
        />
      );
    }

    const match = await loadOrganizationForTenantId(tenantId);
    if (match) {
      match.websiteTenantIds = [tenantId];
    }
    if (!match) {
      return (
        <AdminRecordMissing
          title="This tenant is no longer available"
          message={`Tenant ${tenantId} was deleted, so its settings are no longer on this page.`}
          backHref="/admin/tenant-management/settings"
          backLabel="Back to Settings"
        />
      );
    }
    settings = { ...settings, tenantOrganization: match };

    organizations = await fetchRecentTenantOrganizationsForSelectServer();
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

  const organization = settings.tenantOrganization;
  const activeFeatures = [
    settings.allowUserRegistration && 'User Registration',
    settings.enableWhatsappIntegration && 'WhatsApp',
    settings.enableEmailMarketing && 'Email Marketing',
    settings.enableGoogleAdsense && 'Google AdSense',
    settings.isMembershipSubscriptionEnabled && 'Membership',
    settings.enableGuestRegistration && 'Guest Registration',
  ].filter(Boolean) as string[];
  const limitsSet = [
    settings.maxEventsPerMonth != null && 'Events/month',
    settings.maxAttendeesPerEvent != null && 'Attendees/event',
    settings.defaultEventCapacity != null && 'Default capacity',
    settings.platformFeePercentage != null && 'Platform fee',
  ].filter(Boolean) as string[];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" style={adminPageTopStyle}>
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
                href="/admin/tenant-management/settings"
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200"
              >
                Settings
              </Link>
            </div>
          </li>
          <li>
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <Link
                href={`/admin/tenant-management/settings/${id}${tenantSettingsTabQuery(initialTab)}`}
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200"
              >
                Settings details
              </Link>
            </div>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <span className="ml-1 text-sm font-medium text-slate-500 md:ml-2">Edit</span>
            </div>
          </li>
        </ol>
      </nav>

      {/* Gradient Hero Header */}
      <header className="mb-8 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-emerald-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                Edit settings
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
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
                Edit Tenant Settings
              </h1>
              <SatelliteDomainsGuidance showHelp showBanner={false} />
            </div>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl">
              Update configuration across General, Integrations, Limits, Homepage Hero, and Customization tabs below.
            </p>
            <div className="mt-4">
              <AdminTenantIdBanner
                tenantId={settings?.tenantId}
                entityLabel="tenant settings"
                contextLine="Editing tenant settings for this website Tenant ID."
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <AdminBackButton href="/admin/tenant-management/settings" label="Back to Settings" />
            <Link
              href={`/admin/tenant-management/settings/${id}${tenantSettingsTabQuery(initialTab)}`}
              className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
              title="View Settings Details"
              aria-label="View Settings Details"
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

      <div className="mb-6">
        <SatelliteDomainsGuidance showHelp={false} showBanner context="edit-settings" />
      </div>

      {/* Tip about upload features */}
      <div className="mb-6 rounded-2xl border-2 border-sky-200 bg-gradient-to-r from-sky-50 to-indigo-50/70 p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-sky-200 text-sky-700 flex items-center justify-center" aria-hidden="true">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-sm text-slate-800 leading-relaxed pt-1">
            <strong className="font-bold text-sky-950">Tip:</strong> Email header images, email footer HTML, and tenant logos can be uploaded in the{' '}
            <strong className="font-semibold text-indigo-900">Customization</strong> tab, and default hero slides in{' '}
            <strong className="font-semibold text-teal-900">Homepage Hero</strong>. File uploads save immediately.
          </p>
        </div>
      </div>

      {/* Form */}
      {settings && (
        <TenantSettingsEditClient
          settings={settings}
          settingsId={settingsId}
          organizations={organizations}
          initialTab={initialTab}
          canEditRepositoryUrl={access.isPlatformSuperAdmin}
        />
      )}
    </div>
  );
}