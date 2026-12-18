import { getAppUrl } from '@/lib/env';
import Link from 'next/link';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { appendAdminTenantFilter } from '@/app/admin/adminAccessServer';

async function fetchGroup(baseUrl: string, id: string) {
  try {
    const res = await fetch(`${baseUrl}/api/proxy/focus-groups/${id}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function fetchLinkedEvents(baseUrl: string, id: string) {
  try {
    const res = await fetch(`${baseUrl}/api/proxy/event-details?focusGroupId.equals=${id}&sort=startDate,desc`, { cache: 'no-store' });
    if (!res.ok) return [];
    return Array.isArray(await res.json()) ? await res.json() : [];
  } catch { return []; }
}

async function fetchAllEvents(baseUrl: string) {
  try {
    const params = new URLSearchParams({ sort: 'startDate,desc', page: '0', size: '100' });
    await appendAdminTenantFilter(params);
    const res = await fetch(`${baseUrl}/api/proxy/event-details?${params.toString()}`, { cache: 'no-store' });
    if (!res.ok) return [];
    return Array.isArray(await res.json()) ? await res.json() : [];
  } catch { return []; }
}

export default async function ManageGroupEventsPage({ params }: { params: { id: string } }) {
  const baseUrl = getAppUrl();
  const group = await fetchGroup(baseUrl, params.id);
  const linked = await fetchLinkedEvents(baseUrl, params.id);
  const all = await fetchAllEvents(baseUrl);
  const linkedIds = new Set(linked.map((e: any) => e.id));
  const candidates = all.filter((e: any) => !linkedIds.has(e.id));

  return (
    <div className="px-4 sm:px-8 pt-24 pb-8 max-w-5xl mx-auto">
      <AdminNavigation
        tenantId={group?.tenantId}
        contextLine="Events linked to this focus group."
      />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Focus Groups', href: '/admin/focus-groups', tone: 'violet' },
          { label: group?.name ?? `Group #${params.id}`, href: `/admin/focus-groups/${params.id}/edit`, tone: 'indigo' },
          { label: 'Events', tone: 'amber' },
        ]}
      />
      <AdminPageHero
        tone="amber-rose"
        badges={[
          { label: 'Focus group events', tone: 'amber', uppercase: true },
          { label: `${linked.length} linked`, tone: 'emerald' },
          { label: `${candidates.length} available`, tone: 'sky' },
        ]}
        title={`Manage Events for: ${group?.name ?? 'Focus Group'}`}
        description="Link or unlink events associated with this focus group."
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <AdminViewSectionCard
          title="Linked Events"
          subtitle={`${linked.length} event${linked.length === 1 ? '' : 's'} currently associated.`}
          tone={ADMIN_VIEW_TONES.amber}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        >
          <ul className="space-y-2.5">
            {linked.map((e: any) => (
              <li key={e.id} className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-sm">
                <span className="font-medium text-gray-900 truncate">{e.title}</span>
                <form action={`${baseUrl}/api/proxy/event-focus-groups`} method="post" className="flex-shrink-0">
                  <input type="hidden" name="_method" value="DELETE" />
                  <input type="hidden" name="eventId" value={e.id} />
                  <input type="hidden" name="focusGroupId" value={params.id} />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-100 hover:bg-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>Unlink</span>
                  </button>
                </form>
              </li>
            ))}
            {linked.length === 0 && (
              <li className="rounded-lg border border-dashed border-amber-300 bg-amber-50/40 px-4 py-6 text-center text-sm text-amber-800">
                No linked events yet.
              </li>
            )}
          </ul>
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Link New Event"
          subtitle="Select an available event to associate with this focus group."
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          }
        >
          <form action={`${baseUrl}/api/proxy/event-focus-groups`} method="post" className="flex flex-col sm:flex-row gap-3">
            <input type="hidden" name="focusGroupId" value={params.id} />
            <select
              name="eventId"
              className="border border-gray-400 rounded-xl px-3 py-2.5 text-sm flex-1 bg-white focus:border-teal-500 focus:ring-teal-500"
            >
              {candidates.map((e: any) => (
                <option key={e.id} value={e.id}>{e.title}</option>
              ))}
            </select>
            <button
              type="submit"
              className="flex-shrink-0 h-11 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 px-4"
            >
              <svg className="w-5 h-5 text-teal-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="font-semibold text-sm text-teal-800">Link Event</span>
            </button>
          </form>
        </AdminViewSectionCard>
      </div>
    </div>
  );
}
