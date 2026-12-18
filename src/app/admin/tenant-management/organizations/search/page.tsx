import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import OrganizationSearchClient from './OrganizationSearchClient';

export default function OrganizationSearchPage() {
  return (
    <div className="w-full overflow-x-hidden box-border" style={adminPageTopStyle}>
      <div className="w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] py-8 space-y-6">
        <AdminBreadcrumb
          accent="blue-cyan"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Organizations', href: '/admin/tenant-management/organizations' },
            { label: 'Search', tone: 'cyan' },
          ]}
        />

        <AdminPageHero
          tone="sky-indigo"
          className="mb-0"
          badges={[
            { label: 'Tenant management', tone: 'sky', uppercase: true },
            { label: 'Advanced search & export', tone: 'cyan' },
          ]}
          title="Search organizations"
          description="Filter by any combination of fields. Each text field matches anywhere in that value. Results are paged. Export results downloads every match, and Export all organizations downloads the full table."
          actions={<AdminBackButton href="/admin/tenant-management/organizations" label="Back to Organizations" />}
        />

        <AdminViewSectionCard
          title="Search criteria & results"
          subtitle="Combine any filters and export matching or full records"
          tone={ADMIN_VIEW_TONES.cyan}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          }
        >
          <OrganizationSearchClient />
        </AdminViewSectionCard>
      </div>
    </div>
  );
}
