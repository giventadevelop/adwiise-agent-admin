import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { searchRepositoryDirectory } from './ApiServerActions';
import RepositoryDirectoryClient from './RepositoryDirectoryClient';

export default async function RepositoryDirectoryPage() {
  await assertPlatformSuperAdmin();
  const initial = await searchRepositoryDirectory('', 0);

  return (
    <div
      className="w-full max-w-[var(--sf-max-width)] mx-auto px-[var(--sf-page-inline)] py-8 space-y-6"
      style={adminPageTopStyle}
    >
      <AdminBreadcrumb
        accent="rose-amber"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Repository folders', tone: 'fuchsia' },
        ]}
      />

      <AdminPageHero
        tone="violet-fuchsia"
        className="mb-0"
        badges={[
          { label: 'Tenant management', tone: 'fuchsia', uppercase: true },
          { label: 'Super admin only', tone: 'amber' },
        ]}
        title="Repository folders"
        description="Existing tenant websites, the organization that owns them, the git repository URL, and the local project folder."
        actions={<AdminBackButton href="/admin" label="Back to Admin Dashboard" />}
      />

      <AdminViewSectionCard
        title="Repository directory"
        subtitle="Search by local folder, organization name, or tenant ID"
        tone={ADMIN_VIEW_TONES.fuchsia}
        icon={
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
          </svg>
        }
      >
        <RepositoryDirectoryClient initial={initial} />
      </AdminViewSectionCard>
    </div>
  );
}
