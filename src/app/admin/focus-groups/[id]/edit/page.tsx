import { getAppUrl } from '@/lib/env';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import FocusGroupEditForm from './FocusGroupEditForm';
import { fetchAssociatedEvents } from './ApiServerActions';
import { updateFocusGroupDetailsServer } from '../../ApiServerActions';
import { composeFocusGroupDescription } from '@/lib/focusGroupExtras';
import type { FocusGroupDTO, EventDetailsDTO } from '@/types';

async function fetchGroup(baseUrl: string, id: string): Promise<FocusGroupDTO | null> {
  try {
    const res = await fetch(`${baseUrl}/api/proxy/focus-groups/${id}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export default async function EditFocusGroupPage({ params }: { params: { id: string } }) {
  const baseUrl = getAppUrl();
  const resolvedParams = typeof params.then === 'function' ? await params : params;
  const focusGroupId = Number(resolvedParams.id);
  const group = await fetchGroup(baseUrl, resolvedParams.id);

  // Fetch initial associated events for the table
  let initialEvents: EventDetailsDTO[] = [];
  let initialTotalCount = 0;
  try {
    const eventsData = await fetchAssociatedEvents(focusGroupId, 0, 10, 'startDate,desc');
    initialEvents = eventsData.events;
    initialTotalCount = eventsData.totalCount;
  } catch (err) {
    console.error('Failed to fetch initial associated events:', err);
    // Continue with empty events - component will handle loading
  }

  async function updateFocusGroup(formData: FormData) {
    'use server';
    const description = composeFocusGroupDescription(
      formData.get('description')?.toString() || '',
      {
        announcements: formData.get('announcements')?.toString() || '',
        meetingSchedule: formData.get('meetingSchedule')?.toString() || '',
        showMemberGalleryPublic:
          formData.getAll('showMemberGalleryPublic').some(
            (v) => String(v).toLowerCase() === 'true' || String(v).toLowerCase() === 'on'
          ),
      }
    );
    await updateFocusGroupDetailsServer({
      id: focusGroupId,
      name: formData.get('name')?.toString().trim() || undefined,
      slug: formData.get('slug')?.toString().trim() || undefined,
      description,
      coverImageUrl: formData.get('coverImageUrl')?.toString() || undefined,
      isActive: formData.getAll('isActive').some(v => String(v).toLowerCase() === 'true' || String(v).toLowerCase() === 'on'),
      tenantId: group?.tenantId,
    });
    redirect('/admin/focus-groups');
  }

  return (
    <div className="px-4 sm:px-8 pt-24 pb-8 max-w-5xl mx-auto">
      <AdminNavigation
        tenantId={group?.tenantId}
        contextLine="Edit this focus group’s details and associated events."
      />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Focus Groups', href: '/admin/focus-groups', tone: 'violet' },
          { label: group?.name || `Group #${focusGroupId}`, tone: 'indigo' },
        ]}
      />
      <AdminPageHero
        tone="violet-fuchsia"
        badges={[
          { label: 'Focus group', tone: 'violet', uppercase: true },
          ...(group?.isActive === false
            ? [{ label: 'Inactive', tone: 'amber' as const }]
            : group
              ? [{ label: 'Active', tone: 'emerald' as const }]
              : []),
          { label: `${initialTotalCount} linked events`, tone: 'indigo' },
        ]}
        title={group?.name ? `Edit Focus Group: ${group.name}` : 'Edit Focus Group'}
        description="Update group details, schedule, announcements, visibility, and associated events."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <AdminBackButton href="/admin/focus-groups" label="Back to Focus Groups" />
            <Link
              href={`/admin/focus-groups/${focusGroupId}/members`}
              className="flex-shrink-0 h-14 rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="Manage Members"
              aria-label="Manage Members"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-teal-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <span className="font-semibold text-teal-800">Members</span>
            </Link>
            <Link
              href={`/admin/focus-groups/${focusGroupId}/events`}
              className="flex-shrink-0 h-14 rounded-xl bg-amber-100 hover:bg-amber-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
              title="Manage Events"
              aria-label="Manage Events"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-amber-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="font-semibold text-amber-800">Events</span>
            </Link>
          </div>
        }
      />
      <AdminViewSectionCard
        title="Group Details & Associated Events"
        subtitle="Edit core metadata, cover image, and review linked events."
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        }
      >
        <FocusGroupEditForm
          group={group}
          focusGroupId={focusGroupId}
          updateFocusGroup={updateFocusGroup}
          initialEvents={initialEvents}
          initialTotalCount={initialTotalCount}
        />
      </AdminViewSectionCard>
    </div>
  );
}


