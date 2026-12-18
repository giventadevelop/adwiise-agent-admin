import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { PollManagementClient } from './PollManagementClient';
import { fetchEventPollsServer } from './ApiServerActions';
import AdminTenantFilterBar from '@/components/admin/AdminTenantFilterBar';

export default async function PollsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tenant?: string }> | { tenant?: string };
}) {
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  const resolvedSearchParams =
    typeof searchParams?.then === 'function' ? await searchParams : searchParams;
  const tenantId =
    typeof resolvedSearchParams?.tenant === 'string' && resolvedSearchParams.tenant.trim()
      ? resolvedSearchParams.tenant.trim()
      : undefined;

  // Fetch polls data - API now returns { data, totalCount }
  const pollsResult = await fetchEventPollsServer(
    tenantId ? { tenantId } : undefined
  );
  const polls = pollsResult.data;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
      <AdminPageShell maxWidth="5xl">
        <AdminNavigation
          tenantId={tenantId}
          contextLine="Interactive event polls for this tenant — create, edit, and review responses."
        />
        <AdminBreadcrumb
          accent="blue-cyan"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Poll Management', tone: 'cyan' },
          ]}
        />
        <AdminPageHero
          tone="sky-indigo"
          badges={[
            { label: 'Engagement', tone: 'cyan', uppercase: true },
            { label: `${pollsResult.totalCount ?? polls.length} polls`, tone: 'indigo' },
            ...(tenantId ? [{ label: `Tenant: ${tenantId}`, tone: 'teal' as const }] : []),
          ]}
          title="Poll Management"
          description="Create and manage interactive polls for your events, toggle availability, and inspect responses."
          actions={<AdminBackButton href="/admin" label="Back to Admin" />}
        />

        <AdminViewSectionCard
          title="Tenant Scope"
          subtitle="Filter polls by tenant or view all accessible tenants."
          tone={ADMIN_VIEW_TONES.sky}
          className="mb-6"
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          }
        >
          <AdminTenantFilterBar />
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Event Polls"
          subtitle="Create, edit, publish, and monitor interactive polls."
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          }
        >
          <PollManagementClient initialPolls={polls} />
        </AdminViewSectionCard>
      </AdminPageShell>
    </div>
  );
}
