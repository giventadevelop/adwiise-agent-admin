import { scopedAdminTenantId } from '@/app/admin/adminAccessServer';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import TournamentForm from '../TournamentForm';
import { fetchTenantSiteTypeServer } from '../ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';

export default async function NewTournamentPage({
  searchParams,
}: {
  searchParams?: { tenant?: string } | Promise<{ tenant?: string }>;
}) {
  const resolved = typeof searchParams?.then === 'function' ? await searchParams : searchParams;
  const requestedTenant = resolved?.tenant?.trim() || undefined;
  const tenantId = (await scopedAdminTenantId(requestedTenant)) || requestedTenant;
  const siteType = tenantId ? await fetchTenantSiteTypeServer(tenantId) : null;
  const listHref = tenantId ? `/admin/tournaments?tenant=${encodeURIComponent(tenantId)}` : '/admin/tournaments';

  return (
    <AdminPageShell maxWidth="7xl">
      <div className="w-full px-4 mb-6">
        <AdminNavigation />
      </div>
      <div className="max-w-4xl mx-auto px-4 pb-16 space-y-6">
        <AdminBreadcrumb
          accent="sky-emerald"
          className="mb-2"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Tournaments', href: listHref, tone: 'sky' },
            { label: 'New tournament', tone: 'emerald' },
          ]}
        />
        <AdminPageHero
          tone="sky-indigo"
          className="mb-0"
          title="New tournament"
          description="Create a new tournament edition, configure menu visibility, and set publishing status for the selected sports team tenant."
          badges={[
            { label: 'Sports', tone: 'sky', uppercase: true },
            { label: 'Create', tone: 'emerald' },
          ]}
          actions={<AdminBackButton href={listHref} label="Back to tournaments" />}
        />
        {siteType !== 'SPORTS_TEAM' ? (
          <AdminViewSectionCard
            title="Sports team tenant required"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            }
          >
            <p className="text-sm text-amber-900">Select a sports team tenant before creating a tournament.</p>
          </AdminViewSectionCard>
        ) : (
          <AdminViewSectionCard
            title="Tournament details"
            subtitle="Complete the fields below to publish or draft a tournament."
            tone={ADMIN_VIEW_TONES.emerald}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            }
          >
            <TournamentForm tenantId={tenantId} listHref={listHref} />
          </AdminViewSectionCard>
        )}
      </div>
    </AdminPageShell>
  );
}
