import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import TeamGroupsClient from './TeamGroupsClient';
import { fetchTeamGroupsPage } from './ApiServerActions';

export default async function TeamGroupsAdminPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const PAGE_SIZE = 10;
  let groups: Awaited<ReturnType<typeof fetchTeamGroupsPage>>['groups'] = [];
  let totalCount = 0;
  try {
    const result = await Promise.race([
      fetchTeamGroupsPage(0, PAGE_SIZE),
      new Promise<{ groups: typeof groups; totalCount: number }>((resolve) =>
        setTimeout(() => {
          console.warn('[TeamGroups] Data fetch timeout after 25 seconds');
          resolve({ groups: [], totalCount: 0 });
        }, 25000)
      ),
    ]);
    groups = result.groups;
    totalCount = result.totalCount;
  } catch (error) {
    console.error('Failed to fetch team groups:', error);
    groups = [];
    totalCount = 0;
  }

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation currentPage="admin" />
      <AdminBreadcrumb
        accent="indigo-violet"
        className="mb-6 mt-4"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          {
            label: 'Team groups',
            tone: 'violet',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            ),
          },
        ]}
      />
      <AdminPageHero
        tone="violet-fuchsia"
        title="Team groups"
        description="Manage squads and bands shown on the homepage carousel. Each group has its own roster members. Use Tenant ID typeahead to filter by organization (optional — leave empty for default JWT tenant context)."
        badges={[
          { label: 'Rosters', tone: 'violet', uppercase: true },
          { label: `${totalCount} total`, tone: 'fuchsia' },
        ]}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />
      <AdminViewSectionCard
        title="Manage team groups"
        subtitle="Browse, filter, add, edit, and remove squads and bands."
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      >
        <TeamGroupsClient
          initialGroups={groups}
          initialTotalCount={totalCount}
          initialPageSize={PAGE_SIZE}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
