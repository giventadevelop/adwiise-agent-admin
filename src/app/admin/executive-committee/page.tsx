import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import ExecutiveCommitteeClient from './ExecutiveCommitteeClient';
import { fetchExecutiveCommitteeMembersPage } from './ApiServerActions';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default async function ExecutiveCommitteePage() {
  // Fix for Next.js 15+: await auth() before using
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  const PAGE_SIZE = 10;
  let members: Awaited<ReturnType<typeof fetchExecutiveCommitteeMembersPage>>['members'] = [];
  let totalCount = 0;
  try {
    const result = await Promise.race([
      fetchExecutiveCommitteeMembersPage(0, PAGE_SIZE),
      new Promise<{ members: typeof members; totalCount: number }>((resolve) =>
        setTimeout(() => {
          console.warn('[ExecutiveCommittee] Data fetch timeout after 25 seconds');
          resolve({ members: [], totalCount: 0 });
        }, 25000)
      ),
    ]);
    members = result.members;
    totalCount = result.totalCount;
  } catch (error) {
    console.error('Failed to fetch executive committee members:', error);
    members = [];
    totalCount = 0;
  }

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      {/* Admin Navigation */}
      <AdminNavigation currentPage="executive-committee" />

      <AdminBreadcrumb
        accent="indigo-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Executive Committee', tone: 'indigo' },
        ]}
      />

      <AdminPageHero
        tone="blue-indigo"
        className="mb-0"
        badges={[
          { label: 'Leadership', tone: 'indigo', uppercase: true },
          { label: `${totalCount} Member${totalCount === 1 ? '' : 's'}`, tone: 'blue' },
        ]}
        title="Executive Committee Management"
        description="Manage executive committee team members, their profiles, and roles. Add new members, update existing profiles, and organize team structure."
      />

      <AdminViewSectionCard
        title="Committee Members"
        subtitle="Add, edit, reorder, or remove executive committee profiles"
        tone={ADMIN_VIEW_TONES.blue}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        }
      >
        <ExecutiveCommitteeClient
          initialMembers={members}
          initialTotalCount={totalCount}
          initialPageSize={PAGE_SIZE}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
