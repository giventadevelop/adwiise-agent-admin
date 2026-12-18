import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import AdminPageShell from '@/components/admin/AdminPageShell';
import type { RosterCatalogResource } from '@/types/rosterCatalog';
import { getCurrentAdminAccess } from '../../adminAccessServer';
import { fetchRosterCatalog } from '../ApiServerActions';
import RosterCatalogsClient from '../RosterCatalogsClient';

const TITLES: Record<string, string> = {
  'sports-categories': 'Sports categories',
  'achievement-categories': 'Achievement categories',
  'team-types': 'Team types',
};

export default async function RosterCatalogSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const title = TITLES[section];
  if (!title) notFound();

  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const access = await getCurrentAdminAccess();
  const [sports, achievements, teamTypes] = await Promise.all([
    fetchRosterCatalog('sports-categories').catch(() => []),
    fetchRosterCatalog('achievement-categories').catch(() => []),
    fetchRosterCatalog('team-types').catch(() => []),
  ]);

  const sectionTone =
    section === 'sports-categories'
      ? 'emerald'
      : section === 'achievement-categories'
      ? 'amber'
      : 'violet';
  const sectionCount =
    section === 'sports-categories'
      ? sports.length
      : section === 'achievement-categories'
      ? achievements.length
      : teamTypes.length;

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation
        currentPage="admin"
        contextLine={`${title} catalog entries used across tenants.`}
      />
      <AdminBreadcrumb
        accent="indigo-teal"
        className="mb-6 mt-4"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Roster catalogs', href: '/admin/roster-catalogs', tone: 'cyan' },
          { label: title, tone: sectionTone },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        title={title}
        description={`${title} catalog entries used across tenants.`}
        badges={[
          { label: 'Roster catalog', tone: 'cyan', uppercase: true },
          { label: `${sectionCount} entr${sectionCount === 1 ? 'y' : 'ies'}`, tone: sectionTone },
        ]}
        actions={<AdminBackButton href="/admin/roster-catalogs" label="Back to Roster catalogs" />}
      />
      <AdminViewSectionCard
        title={`${title} entries`}
        subtitle="Search, paginate, add, edit, and remove catalog entries."
        tone={ADMIN_VIEW_TONES[sectionTone]}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
        }
      >
        <RosterCatalogsClient
          initialSports={sports}
          initialAchievements={achievements}
          initialTeamTypes={teamTypes}
          canEditGlobal={access.isPlatformSuperAdmin}
          only={section as RosterCatalogResource}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
