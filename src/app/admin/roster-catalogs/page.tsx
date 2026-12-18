import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { getCurrentAdminAccess } from '../adminAccessServer';
import RosterCatalogsClient from './RosterCatalogsClient';
import { fetchRosterCatalog } from './ApiServerActions';

export default async function RosterCatalogsPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const access = await getCurrentAdminAccess();
  const [sports, achievements, teamTypes] = await Promise.all([
    fetchRosterCatalog('sports-categories').catch(() => []),
    fetchRosterCatalog('achievement-categories').catch(() => []),
    fetchRosterCatalog('team-types').catch(() => []),
  ]);

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation currentPage="admin" />
      <AdminBreadcrumb
        accent="blue-cyan"
        className="mb-6 mt-4"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          {
            label: 'Roster catalogs',
            tone: 'cyan',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            ),
          },
        ]}
      />
      <AdminPageHero
        tone="sky-indigo"
        title="Roster catalogs"
        description="Add a sport, achievement category, or team type for the selected organization. Shared rows are edited by a platform super admin and stay available to every tenant."
        badges={[
          { label: 'Catalogs', tone: 'cyan', uppercase: true },
          {
            label: access.isPlatformSuperAdmin ? 'Global edit enabled' : 'Tenant scope',
            tone: access.isPlatformSuperAdmin ? 'emerald' : 'sky',
          },
        ]}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />
      <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-4">
        <AdminViewStatTile
          label="Sports categories"
          value={String(sports.length)}
          hint="Manage sports tags and categories"
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
          href="/admin/roster-catalogs/sports-categories"
        />
        <AdminViewStatTile
          label="Achievement categories"
          value={String(achievements.length)}
          hint="Manage medal, title, and record types"
          tone="bg-amber-50 border-amber-300 text-amber-950"
          href="/admin/roster-catalogs/achievement-categories"
        />
        <AdminViewStatTile
          label="Team types"
          value={String(teamTypes.length)}
          hint="Manage team and group classifications"
          tone="bg-violet-50 border-violet-300 text-violet-950"
          href="/admin/roster-catalogs/team-types"
        />
      </div>
      <AdminViewSectionCard
        title="Catalog overview"
        subtitle="Each catalog has a manage page for search, paging, and add, edit, and remove."
        tone={ADMIN_VIEW_TONES.cyan}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        }
      >
        <RosterCatalogsClient
          initialSports={sports}
          initialAchievements={achievements}
          initialTeamTypes={teamTypes}
          canEditGlobal={access.isPlatformSuperAdmin}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
