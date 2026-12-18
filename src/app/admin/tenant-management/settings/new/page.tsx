import Link from 'next/link';
import { fetchTenantOrganizations } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import { fetchRecentTenantOrganizationsForSelectServer } from '@/app/admin/tenant-management/organizations/organizationSelectServerActions';
import NewTenantSettingsClient from '@/app/admin/tenant-management/settings/new/NewTenantSettingsClient';
import AdminRecordMissing from '@/components/admin/AdminRecordMissing';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { getCurrentAdminAccess } from '@/app/admin/adminAccessServer';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';

interface PageProps {
  searchParams: Promise<{ tenantId?: string; organizationId?: string }> | { tenantId?: string; organizationId?: string };
}

export default async function NewTenantSettingsPage({ searchParams }: PageProps) {
  const resolvedSearchParams =
    typeof (searchParams as Promise<{ tenantId?: string; organizationId?: string }>).then === 'function'
      ? await (searchParams as Promise<{ tenantId?: string; organizationId?: string }>)
      : (searchParams as { tenantId?: string; organizationId?: string });

  const access = await getCurrentAdminAccess();
  const initialTenantId = resolvedSearchParams.tenantId?.trim();
  if (initialTenantId) {
    const existing = await fetchTenantOrganizations(
      { page: 0, pageSize: 1 },
      { tenantId: initialTenantId }
    ).catch(() => null);
    if (existing && !existing.data.some((org) => (org.websiteTenantIds || []).includes(initialTenantId))) {
      return (
        <AdminRecordMissing
          title="This tenant is no longer available"
          message={`Tenant ${initialTenantId} was deleted, so settings cannot be created for it.`}
          backHref="/admin/tenant-management/settings"
          backLabel="Back to Settings"
        />
      );
    }
  }

  const organizations = await fetchRecentTenantOrganizationsForSelectServer();

  return (
    <div
      className="w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] py-8 space-y-6"
      style={adminPageTopStyle}
    >
      <AdminBreadcrumb
        accent="indigo-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Settings', href: '/admin/tenant-management/settings' },
          { label: 'New Settings', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="sky-indigo"
        className="mb-0"
        badges={[
          { label: 'Tenant settings', tone: 'sky', uppercase: true },
          { label: 'Create configuration', tone: 'emerald' },
        ]}
        title="Create New Settings"
        description={
          <>
            Configure website settings for an existing organization. Create the organization first under{' '}
            <Link href="/admin/tenant-management/organizations/new" className="text-indigo-700 hover:text-indigo-900 font-semibold underline underline-offset-2">
              Organizations → New Organization
            </Link>
            .
          </>
        }
        actions={<AdminBackButton href="/admin/tenant-management/settings" label="Back to Settings" />}
        footer={
          initialTenantId ? (
            <AdminTenantIdBanner
              tenantId={initialTenantId}
              contextLine="Creating settings for this tenant — complete the form below."
            />
          ) : undefined
        }
      />

      <AdminViewSectionCard
        title="Settings Configuration"
        subtitle="Configure identity, integrations, limits, homepage hero, and branding"
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      >
        <NewTenantSettingsClient
          organizations={organizations}
          initialTenantId={resolvedSearchParams.tenantId}
          initialOrganizationId={resolvedSearchParams.organizationId}
          canEditRepositoryUrl={access.isPlatformSuperAdmin}
        />
      </AdminViewSectionCard>
    </div>
  );
}
