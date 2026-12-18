import Link from 'next/link';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { assertPlatformSuperAdmin } from '@/app/admin/adminAccessServer';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { fetchTenantOrganization } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import type { TenantOrganizationDTO } from '@/app/admin/tenant-management/types';
import MoveBetweenOrganizationsClient from './MoveBetweenOrganizationsClient';

interface PageProps {
  searchParams: { left?: string; right?: string } | Promise<{ left?: string; right?: string }>;
}

function parseOrganizationId(value: string | undefined): number | null {
  const id = Number.parseInt(value || '', 10);
  return Number.isFinite(id) && id > 0 ? id : null;
}

async function loadOrganization(id: number | null): Promise<TenantOrganizationDTO | null> {
  if (!id) return null;
  const organization = await fetchTenantOrganization(id).catch(() => null);
  return organization?.id ? organization : null;
}

export default async function MoveBetweenOrganizationsPage({ searchParams }: PageProps) {
  await assertPlatformSuperAdmin();
  const resolved = typeof searchParams.then === 'function' ? await searchParams : searchParams;
  const [initialLeft, initialRight] = await Promise.all([
    loadOrganization(parseOrganizationId(resolved.left)),
    loadOrganization(parseOrganizationId(resolved.right)),
  ]);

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
          { label: 'Move between organizations', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        className="mb-0"
        badges={[
          { label: 'Tenant transfer', tone: 'indigo', uppercase: true },
          { label: 'Side-by-side', tone: 'teal' },
          { label: 'Super admin only', tone: 'amber' },
        ]}
        title="Move tenant IDs between organizations"
        description="Drag a tenant ID onto the other organization, or use Move to the other organization. Dropping a tenant ID onto the organization it already belongs to does nothing."
        actions={
          <>
            <AdminBackButton href="/admin/tenant-management/organizations" label="Back to Organizations" />
            <Link
              href="/admin/tenant-management/organizations/move-tenant"
              className="flex-shrink-0 h-14 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 transition-all duration-300 motion-safe:hover:scale-105 px-6 cursor-pointer"
              title="Move a single tenant ID"
              aria-label="Move a single tenant ID"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-teal-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <span className="font-semibold text-teal-800">Single Tenant Move</span>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <AdminViewStatTile
          label="Step 1"
          value="Pick two organizations"
          hint="Load source and destination side by side"
          tone="bg-indigo-50 border-indigo-300 text-indigo-950"
        />
        <AdminViewStatTile
          label="Step 2"
          value="Drag or click move"
          hint="Transfer any tenant ID in either direction"
          tone="bg-sky-50 border-sky-300 text-sky-950"
        />
        <AdminViewStatTile
          label="Safety"
          value="Settings stay intact"
          hint="Only organization ownership is updated"
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
      </div>

      <AdminViewSectionCard
        title="Organization transfer board"
        subtitle="Select a left and right organization to move tenant IDs between them"
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        }
      >
        <MoveBetweenOrganizationsClient initialLeft={initialLeft} initialRight={initialRight} />
      </AdminViewSectionCard>
    </div>
  );
}
