import Link from 'next/link';
import AdminRecordMissing from '@/components/admin/AdminRecordMissing';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminNavigation from '@/components/AdminNavigation';
import RemoveMemberButton from './RemoveMemberButton';
import AddMemberForm from './AddMemberForm';
import UpdateMemberForm from './UpdateMemberForm';
import {
  fetchFocusGroupByIdServer,
  fetchFocusGroupMembersServer,
  fetchUserProfileByIdServer,
  type UserProfileSummary,
} from './ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

const DEFAULT_PAGE_SIZE = 20;

/** Always fetch fresh member list (no cache) so newly joined members appear. */
export const dynamic = 'force-dynamic';

function getProfileId(m: Record<string, unknown>): number | null {
  const raw = m.userProfileId;
  if (raw == null) return null;
  if (typeof raw === 'object' && raw !== null && 'id' in raw) return Number((raw as { id: unknown }).id);
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

export default async function ManageGroupMembersPage(
  props: {
    params: Promise<{ id: string }> | { id: string };
    searchParams?: Promise<{ page?: string; size?: string }> | { page?: string; size?: string };
  }
) {
  const params = await Promise.resolve(props.params);
  const rawSearch = props.searchParams;
  const searchParams: { page?: string; size?: string } =
    rawSearch && typeof (rawSearch as Promise<unknown>).then === 'function'
      ? await (rawSearch as Promise<{ page?: string; size?: string }>)
      : (rawSearch as { page?: string; size?: string }) ?? {};
  const page = Math.max(0, parseInt(searchParams.page ?? '0', 10) || 0);
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams?.size ?? String(DEFAULT_PAGE_SIZE), 10) || DEFAULT_PAGE_SIZE));
  const focusGroupId = Number(params.id);

  const group = await fetchFocusGroupByIdServer(params.id);
  if (!group) {
    return (
      <AdminRecordMissing
        title="This focus group is no longer available"
        message={`Focus group #${params.id} was deleted, or this link is out of date. Go back to the focus group list.`}
        backHref="/admin/focus-groups"
        backLabel="Back to Focus Groups"
      />
    );
  }
  const { members, totalCount } = await fetchFocusGroupMembersServer(params.id, page, pageSize);

  const uniqueProfileIds = Array.from(
    new Set(members.map((m) => getProfileId(m)).filter((id): id is number => id != null))
  );
  const profileResults = await Promise.all(uniqueProfileIds.map((id) => fetchUserProfileByIdServer(id)));
  const profileMap = new Map<number, UserProfileSummary>();
  profileResults.forEach((p) => {
    if (p) profileMap.set(p.id, p);
  });

  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const displayPage = page + 1;
  const startItem = totalCount > 0 ? page * pageSize + 1 : 0;
  const endItem = totalCount > 0 ? page * pageSize + Math.min(pageSize, totalCount - page * pageSize) : 0;
  const isPrevDisabled = page === 0;
  const isNextDisabled = page >= totalPages - 1;
  const prevHref = `/admin/focus-groups/${params.id}/members?page=${Math.max(0, page - 1)}&size=${pageSize}`;
  const nextHref = `/admin/focus-groups/${params.id}/members?page=${Math.min(totalPages - 1, page + 1)}&size=${pageSize}`;

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation
        tenantId={group?.tenantId}
        contextLine="Members of this focus group — roles and status."
      />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Focus Groups', href: '/admin/focus-groups', tone: 'violet' },
          { label: typeof group?.name === 'string' && group.name ? group.name : `Group #${params.id}`, href: `/admin/focus-groups/${params.id}/edit`, tone: 'indigo' },
          { label: 'Members', tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        badges={[
          { label: 'Focus group members', tone: 'teal', uppercase: true },
          { label: `${totalCount} members`, tone: 'indigo' },
          ...(group?.tenantId ? [{ label: `Tenant: ${group.tenantId}`, tone: 'sky' as const }] : []),
        ]}
        title={`Manage Members for: ${group?.name ?? 'Focus Group'}`}
        description="Search for an existing user by name or email, then set role and status. Use ORGANISER or EXECUTIVE for Contact Organisers on the public page. Status ACTIVE means they count as current members."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <AdminBackButton href="/admin/focus-groups" label="Back to Focus Groups" />
            <Link
              href={`/admin/focus-groups/${params.id}/edit`}
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="Edit Group"
              aria-label="Edit Group"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Edit Group</span>
            </Link>
          </div>
        }
      />

      <AdminViewSectionCard
        title="Add Member"
        subtitle="Find an existing user profile and assign their group role and status."
        tone={ADMIN_VIEW_TONES.emerald}
        className="mb-8"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
          </svg>
        }
      >
        <AddMemberForm focusGroupId={focusGroupId} />
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Members"
        subtitle={`Showing ${startItem} to ${endItem} of ${totalCount} member${totalCount === 1 ? '' : 's'}.`}
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        }
      >
        <div className="flex flex-wrap items-center justify-end gap-2 mb-4">
          <Link
            href={`/admin/focus-groups/${params.id}/members`}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-100 hover:bg-teal-200 px-3 py-1.5 text-sm text-teal-800 font-semibold transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Refresh list</span>
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">First Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {members.map((m: Record<string, unknown>) => {
                const profileId = getProfileId(m);
                const profile = profileId != null ? profileMap.get(profileId) : null;
                const memberId = Number(m.id);
                return (
                  <tr key={String(m.id)} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-sm text-gray-900">{profile?.firstName ?? '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{profile?.lastName ?? '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{profile?.email ?? '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{String(m.role || '').toUpperCase()}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{String(m.status || '').toUpperCase()}</td>
                    <td className="px-4 py-3 text-right text-sm">
                      <div className="inline-flex flex-wrap items-center gap-2 justify-end">
                        <AdminLabeledIconButton
                          label="View"
                          intent="view"
                          size="sm"
                          href={profileId != null ? `/admin/manage-usage?profileId=${profileId}` : '/admin/manage-usage'}
                        />
                        {memberId > 0 && (
                          <UpdateMemberForm
                            memberId={memberId}
                            focusGroupId={focusGroupId}
                            initialRole={String(m.role || 'MEMBER')}
                            initialStatus={String(m.status || 'ACTIVE')}
                          />
                        )}
                        {memberId > 0 && <RemoveMemberButton memberId={memberId} />}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {members.length === 0 && (
                <tr><td className="px-4 py-8 text-sm text-gray-500 text-center" colSpan={6}>No members found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-8">
          <div className="flex justify-between items-center">
            <Link
              href={prevHref}
              className={`px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md ${isPrevDisabled ? 'pointer-events-none bg-blue-100 border-blue-300 text-blue-500 cursor-not-allowed' : ''}`}
              title="Previous Page"
              aria-label="Previous Page"
              aria-disabled={isPrevDisabled}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </Link>
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm font-bold text-blue-700">
                Page <span className="text-blue-600">{displayPage}</span> of <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>
            <Link
              href={nextHref}
              className={`px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md ${isNextDisabled ? 'pointer-events-none bg-blue-100 border-blue-300 text-blue-500 cursor-not-allowed' : ''}`}
              title="Next Page"
              aria-label="Next Page"
              aria-disabled={isNextDisabled}
            >
              <span>Next</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
          <div className="text-center mt-3">
            {totalCount > 0 ? (
              <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                <span className="text-sm text-gray-700">
                  Showing <span className="font-bold text-blue-600">{startItem}</span> to <span className="font-bold text-blue-600">{endItem}</span> of <span className="font-bold text-blue-600">{totalCount}</span> members
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-sm font-medium text-orange-700">No members found</span>
                <span className="text-sm text-orange-600">[No members in this focus group]</span>
              </div>
            )}
          </div>
        </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
