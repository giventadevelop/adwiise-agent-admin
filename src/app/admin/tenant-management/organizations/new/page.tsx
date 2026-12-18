import { redirect } from 'next/navigation';
import { createTenantOrganization } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import TenantOrganizationForm from '@/app/admin/tenant-management/components/TenantOrganizationForm';
import { TenantOrganizationFormDTO } from '@/app/admin/tenant-management/types';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default function NewTenantOrganizationPage() {
  async function handleSubmit(data: TenantOrganizationFormDTO) {
    'use server';

    try {
      await createTenantOrganization(data);
      redirect('/admin/tenant-management/organizations');
    } catch (error) {
      console.error('Error creating organization:', error);
      throw error;
    }
  }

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
          { label: 'Organizations', href: '/admin/tenant-management/organizations' },
          { label: 'New Organization', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        className="mb-0"
        badges={[
          { label: 'Tenant management', tone: 'indigo', uppercase: true },
          { label: 'Create record', tone: 'emerald' },
        ]}
        title="Create New Organization"
        description="Add a client organization. A website is a tenant settings row created after this organization exists."
        actions={<AdminBackButton href="/admin/tenant-management/organizations" label="Back to Organizations" />}
        footer={
          <AdminTenantIdBanner contextLine="Creating an organization. Website tenant ids are added later on tenant settings." />
        }
      />

      <AdminViewSectionCard
        title="Organization Information"
        subtitle="Enter core profile, contact, address, and subscription details"
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        }
      >
        <TenantOrganizationForm
          mode="create"
          onSubmit={handleSubmit}
          initialData={{
            organizationName: '',
            domain: '',
            description: '',
            contactEmail: '',
            contactPhone: '',
            contactPersonName: '',
            addressLine1: '',
            addressLine2: '',
            city: '',
            stateProvince: '',
            zipCode: '',
            country: '',
            websiteUrl: '',
            primaryColor: '#3B82F6',
            secondaryColor: '#1E40AF',
            logoUrl: '',
            subscriptionStatus: 'TRIAL',
            subscriptionPlan: 'BASIC',
            isActive: true,
          }}
        />
      </AdminViewSectionCard>
    </div>
  );
}
