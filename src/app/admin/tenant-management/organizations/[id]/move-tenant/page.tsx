import Link from 'next/link';
import { fetchTenantOrganization } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import AdminRecordMissing from '@/components/admin/AdminRecordMissing';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import MoveTenantClient from './MoveTenantClient';
import { organizationMoveLabel } from '@/app/admin/tenant-management/organizations/organizationMoveLabel';

interface PageProps {
  params: { id: string };
}

export default async function MoveTenantPage({ params }: PageProps) {
  await assertPlatformSuperAdmin();
  const resolvedParams = typeof params.then === 'function' ? await params : params;
  const organizationId = parseInt(resolvedParams.id);
  if (isNaN(organizationId)) {
    return (
      <AdminRecordMissing
        title="This organization is no longer available"
        message="The link does not match an organization."
        backHref="/admin/tenant-management/organizations"
        backLabel="Back to Organizations"
      />
    );
  }
  const organization = await fetchTenantOrganization(organizationId);
  if (!organization?.id) {
    return (
      <AdminRecordMissing
        title="This organization is no longer available"
        message={`Organization #${organizationId} was not found.`}
        backHref="/admin/tenant-management/organizations"
        backLabel="Back to Organizations"
      />
    );
  }

  const orgLabel = organizationMoveLabel(organization.organizationName, organization.id);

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
          { label: orgLabel, href: `/admin/tenant-management/organizations/${organization.id}` },
          { label: 'Move tenant ID', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        className="mb-0"
        badges={[
          { label: 'Tenant transfer', tone: 'indigo', uppercase: true },
          { label: 'Step 2 of 2', tone: 'teal' },
          { label: 'Super admin only', tone: 'amber' },
        ]}
        title="Move a tenant ID"
        description={`This sets the tenant settings row's organization to ${orgLabel}. It does not change a parent organization link.`}
        actions={
          <>
            <AdminBackButton
              href={`/admin/tenant-management/organizations/${organization.id}`}
              label={`Back to ${orgLabel}`}
            />
            <Link
              href="/admin/tenant-management/organizations/move-tenant"
              className="flex-shrink-0 h-14 rounded-xl bg-sky-100 hover:bg-sky-200 flex items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
              title="Change receiving organization"
              aria-label="Change receiving organization"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-sky-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-sky-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
                </svg>
              </div>
              <span className="font-semibold text-sky-800">Switch Organization</span>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <AdminViewStatTile
          label="Step 1 · Done"
          value={orgLabel}
          hint="Receiving organization selected"
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
        <AdminViewStatTile
          label="Step 2 · Current"
          value="Look up tenant ID"
          hint="Inspect current owner and website settings"
          tone="bg-indigo-50 border-indigo-400 text-indigo-950 ring-2 ring-indigo-200"
        />
        <AdminViewStatTile
          label="Step 3 · Final"
          value="Confirm transfer"
          hint="Move the tenant ID to this organization"
          tone="bg-sky-50 border-sky-300 text-sky-950"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2">
          <AdminViewSectionCard
            title="Look up & move tenant ID"
            subtitle={`Transfer an existing tenant settings row into ${orgLabel}`}
            tone={ADMIN_VIEW_TONES.teal}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
            }
          >
            <MoveTenantClient organizationId={organization.id} organizationName={organization.organizationName} />
          </AdminViewSectionCard>
        </div>

        <aside className="space-y-6">
          <AdminViewSectionCard
            title="Before you confirm"
            subtitle="What changes when you complete the move"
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
                <span>Only the tenant settings row&apos;s organization ownership link is updated.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex-shrink-0 w-2 h-2 rounded-full bg-teal-500" aria-hidden="true" />
                <span>Parent organization links and the tenant ID string itself remain untouched.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex-shrink-0 w-2 h-2 rounded-full bg-indigo-500" aria-hidden="true" />
                <span>Review the current owner carefully before submitting the transfer.</span>
              </li>
            </ul>
          </AdminViewSectionCard>
        </aside>
      </div>
    </div>
  );
}
