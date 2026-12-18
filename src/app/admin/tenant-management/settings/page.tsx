import { Suspense } from 'react';
import Link from 'next/link';
import { fetchTenantSettings } from './ApiServerActions';
import TenantSettingsList from '@/app/admin/tenant-management/components/TenantSettingsList';
import AdminNavigation from '@/components/AdminNavigation';
import SatelliteDomainsGuidance from '@/components/admin/SatelliteDomainsGuidance';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { getCurrentAdminAccess, readAdminSessionTenantCookie } from '@/app/admin/adminAccessServer';
import { isAdminSessionAllTenants } from '@/lib/adminSessionTenant';
import { loadOrganizationForTenantId } from '@/app/admin/tenant-management/organizations/websiteTenantIdsServer';
import OrganizationTenantIdList from '@/app/admin/tenant-management/organizations/OrganizationTenantIdList';
import { fetchOrganizationTenantIdsPage } from '@/app/admin/tenant-management/organizations/tenantIdListActions';

interface PageProps {
  searchParams?: { tenant?: string } | Promise<{ tenant?: string }>;
}

export default async function TenantSettingsPage({ searchParams }: PageProps) {
  const resolvedSearchParams =
    searchParams && typeof (searchParams as Promise<{ tenant?: string }>).then === 'function'
      ? await (searchParams as Promise<{ tenant?: string }>)
      : searchParams;
  const queryTenant = resolvedSearchParams?.tenant?.trim() || '';
  const cookieTenant = queryTenant ? '' : (await readAdminSessionTenantCookie()) || '';
  const workspaceTenant = queryTenant || (cookieTenant && !isAdminSessionAllTenants(cookieTenant) ? cookieTenant : '');

  if (workspaceTenant) {
    const access = await getCurrentAdminAccess();
    const organization = await loadOrganizationForTenantId(workspaceTenant).catch(() => null);
    const tenantCount = organization?.id != null
      ? (await fetchOrganizationTenantIdsPage(organization.id, 0, 1).catch(() => null))?.totalCount ?? 0
      : 0;
    const organizationName = organization?.organizationName?.trim() || 'This organization';
    const tenantCountLabel = tenantCount === 1 ? '1 tenant ID' : `${tenantCount} tenant IDs`;

    return (
      <div className="w-full overflow-x-hidden box-border" style={adminPageTopStyle}>
        <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6 sm:mb-8">
          <AdminNavigation showTenantBanner={false} />
        </div>

        <div className="w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] pb-8 space-y-6">
          <AdminBreadcrumb
            accent="sky-emerald"
            className="mb-0"
            items={[
              { label: 'Admin Dashboard', href: '/admin' },
              { label: 'Tenant Settings', tone: 'teal' },
            ]}
          />

          <AdminPageHero
            tone="sky-indigo"
            className="mb-0"
            badges={[
              { label: 'Workspace scoped', tone: 'indigo', uppercase: true },
              { label: organizationName, tone: 'sky' },
              { label: tenantCountLabel, tone: 'emerald' },
            ]}
            title="Tenant Settings"
            description="Open one row to view or edit its website settings."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <AdminViewStatTile
              label="Organization"
              value={organizationName}
              hint="Active workspace owner"
              tone="bg-indigo-50 border-indigo-300 text-indigo-950"
            />
            <AdminViewStatTile
              label="Tenant IDs"
              value={tenantCountLabel}
              hint="Websites linked to this organization"
              tone="bg-emerald-50 border-emerald-300 text-emerald-950"
            />
            <AdminViewStatTile
              label="Selected workspace"
              value={workspaceTenant}
              hint="Current tenant context"
              tone="bg-sky-50 border-sky-300 text-sky-950"
            />
          </div>

          <AdminViewSectionCard
            title="Organization websites & settings"
            subtitle="Choose a tenant ID to inspect or update its configuration"
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            }
          >
            {organization?.id != null ? (
              <OrganizationTenantIdList
                organizationId={organization.id}
                canManageSuspensions={access.isPlatformSuperAdmin}
              />
            ) : (
              <p className="text-sm text-slate-600">This organization has no tenant IDs yet.</p>
            )}
          </AdminViewSectionCard>
        </div>
      </div>
    );
  }

  // Fetch initial data for server-side rendering
  let initialData: Awaited<ReturnType<typeof fetchTenantSettings>>['data'] = [];
  let initialTotalCount = 0;
  let error: string | null = null;

  try {
    const result = await fetchTenantSettings(
      { page: 0, pageSize: 10 },
      {}
    );
    initialData = result.data;
    initialTotalCount = result.totalCount;
  } catch (err) {
    console.error('Error fetching tenant settings:', err);
    error = err instanceof Error ? err.message : 'Failed to load settings';
  }

  const registrationEnabledCount = initialData.filter((s) => s.allowUserRegistration).length;
  const whatsappEnabledCount = initialData.filter((s) => s.enableWhatsappIntegration).length;
  const emailMarketingCount = initialData.filter((s) => s.enableEmailMarketing).length;

  return (
    <div className="w-full overflow-x-hidden box-border" style={adminPageTopStyle}>
      {/* Navigation Section - Full Width, Separate Responsive Container */}
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mb-6 sm:mb-8">
        <AdminNavigation contextLine="Tenant settings records — filter and open a row to edit." />
      </div>

      {/* Main Content Section - Constrained Width */}
      <div className="w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] pb-8 space-y-6">
        <AdminBreadcrumb
          accent="indigo-teal"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Tenant Settings', tone: 'teal' },
          ]}
        />

        <AdminPageHero
          tone="sky-indigo"
          className="mb-0"
          badges={[
            { label: 'Tenant management', tone: 'indigo', uppercase: true },
            { label: 'Configuration', tone: 'sky' },
          ]}
          title="Tenant Settings"
          titleAddon={<SatelliteDomainsGuidance showHelp showBanner={false} />}
          description="Manage tenant-specific configurations, domains, integrations, hero images, and feature flags."
          actions={
            <Link
              href="/admin/tenant-management/settings/new"
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
              title="Create New Settings"
              aria-label="Create New Settings"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-indigo-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-semibold text-indigo-800 whitespace-nowrap">Create New Settings</span>
            </Link>
          }
        />

        {/* Quick Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminViewStatTile
            label="Total Settings"
            value={String(initialTotalCount)}
            hint="All configured tenant rows"
            tone="bg-blue-50 border-blue-300 text-blue-950"
          />
          <AdminViewStatTile
            label="User Registration"
            value={String(registrationEnabledCount)}
            hint="Enabled on current page"
            tone="bg-emerald-50 border-emerald-300 text-emerald-950"
          />
          <AdminViewStatTile
            label="WhatsApp Integration"
            value={String(whatsappEnabledCount)}
            hint="Enabled on current page"
            tone="bg-violet-50 border-violet-300 text-violet-950"
          />
          <AdminViewStatTile
            label="Email Marketing"
            value={String(emailMarketingCount)}
            hint="Enabled on current page"
            tone="bg-amber-50 border-amber-300 text-amber-950"
          />
        </div>

        {/* Guidance Row */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
          <AdminViewSectionCard
            title="Outbound email sender configuration"
            subtitle="Managed separately on Tenant Email Addresses"
            tone={ADMIN_VIEW_TONES.blue}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            }
          >
            <p className="text-sm text-blue-900 leading-relaxed">
              Platform <span className="font-semibold">From</span>, optional{' '}
              <span className="font-semibold">Copy-To</span>, and optional{' '}
              <span className="font-semibold">Reply-To</span> addresses (by type such as CONTACT, INFO, TICKETS) are
              managed separately—not on this page. Use{' '}
              <Link
                href="/admin/tenant-email-addresses"
                className="font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
              >
                Tenant Email Addresses
              </Link>{' '}
              to add or edit verified sender addresses, CC copies, and reply routing for contact forms and other
              outbound mail.
            </p>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Satellite domains & guidance"
            subtitle="Domain mapping tips for tenant settings"
            tone={ADMIN_VIEW_TONES.sky}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            <SatelliteDomainsGuidance showHelp={false} showBanner context="settings" />
          </AdminViewSectionCard>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-4 bg-rose-50 border-2 border-rose-300 rounded-2xl">
            <div className="flex items-start gap-3">
              <svg className="h-5 w-5 text-rose-500 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
              <div>
                <h3 className="text-sm font-bold text-rose-900">Error loading settings</h3>
                <p className="mt-1 text-sm text-rose-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Settings List */}
        <AdminViewSectionCard
          title="All tenant settings"
          subtitle="Filter, inspect, or edit settings records across all tenants"
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
        >
          <Suspense
            fallback={
              <div className="py-10 animate-pulse space-y-3">
                <div className="h-4 bg-indigo-100 rounded w-1/4" />
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-4 bg-slate-100 rounded" />
                ))}
              </div>
            }
          >
            <TenantSettingsList
              initialData={initialData}
              initialTotalCount={initialTotalCount}
            />
          </Suspense>
        </AdminViewSectionCard>
      </div>
    </div>
  );
}
