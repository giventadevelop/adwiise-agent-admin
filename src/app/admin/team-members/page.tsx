import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import TeamMembersClient from './TeamMembersClient';
import { fetchTeamMembersPage } from './ApiServerActions';
import { fetchTeamGroups } from '../team-groups/ApiServerActions';

interface PageProps {
  searchParams: Promise<{ groupId?: string }>;
}

export default async function TeamMembersAdminPage({ searchParams }: PageProps) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const sp = await searchParams;
  const groupId = sp.groupId ? Number(sp.groupId) : undefined;
  const PAGE_SIZE = 10;

  let groups: Awaited<ReturnType<typeof fetchTeamGroups>> = [];
  let members: Awaited<ReturnType<typeof fetchTeamMembersPage>>['members'] = [];
  let totalCount = 0;

  try {
    const result = await Promise.race([
      Promise.all([
        fetchTeamGroups(),
        fetchTeamMembersPage(0, PAGE_SIZE, {
          teamGroupId: Number.isFinite(groupId) ? groupId : undefined,
        }),
      ]),
      new Promise<[typeof groups, { members: typeof members; totalCount: number }]>((resolve) =>
        setTimeout(() => {
          console.warn('[TeamMembers] Data fetch timeout after 25 seconds');
          resolve([[], { members: [], totalCount: 0 }]);
        }, 25000)
      ),
    ]);
    groups = result[0];
    members = result[1].members;
    totalCount = result[1].totalCount;
  } catch (error) {
    console.error('Failed to fetch team members:', error);
  }

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation currentPage="admin" />
      <AdminBreadcrumb
        accent="rose-amber"
        className="mb-6 mt-4"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Team groups', href: '/admin/team-groups', tone: 'violet' },
          {
            label: 'Team roster members',
            tone: 'rose',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ),
          },
        ]}
      />
      <AdminPageHero
        tone="amber-rose"
        title="Team roster members"
        description="Add players or band members with portraits, jersey numbers, and skills. Members belong to a team group. Use Tenant ID typeahead to filter by organization (optional — leave empty for default JWT tenant context)."
        badges={[
          { label: 'Rosters', tone: 'rose', uppercase: true },
          { label: `${totalCount} member${totalCount === 1 ? '' : 's'}`, tone: 'amber' },
          { label: `${groups.length} group${groups.length === 1 ? '' : 's'}`, tone: 'violet' },
        ]}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />
      <AdminViewSectionCard
        title="Roster members directory"
        subtitle="Search, filter by group, and manage player or band member profiles."
        tone={ADMIN_VIEW_TONES.rose}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        }
      >
        <TeamMembersClient
          initialMembers={members}
          initialGroups={groups}
          initialTotalCount={totalCount}
          initialPageSize={PAGE_SIZE}
          filterGroupId={Number.isFinite(groupId) ? groupId : undefined}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
