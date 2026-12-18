import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import CompetitionAdminHelpStrip from '@/components/admin/competitions/CompetitionAdminHelpStrip';
import EventCompetitionDayList from '@/components/admin/competitions/EventCompetitionDayList';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { fetchCompetitionDaysForEventServer } from '../ApiServerActions';

export default async function CompetitionDaysPage(props: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const { userId } = await safeAuth();
  if (!userId) return <div>You must be logged in.</div>;
  const params = typeof props.params.then === 'function' ? await props.params : props.params;
  const eventId = params.id;
  const days = await fetchCompetitionDaysForEventServer(eventId);

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminRecordTenantLabel />
      <AdminBreadcrumb
        accent="blue-cyan"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Competitions', href: `/admin/events/${eventId}/competitions/list`, tone: 'indigo' },
          { label: 'Schedule Days', tone: 'cyan' },
        ]}
      />
      <AdminPageHero
        tone="sky-indigo"
        title="Schedule Days"
        description="Configure competition days displayed on public pages and attached to contests."
        badges={[
          { label: 'Schedule', tone: 'cyan', uppercase: true },
          { label: `${days.length} ${days.length === 1 ? 'day' : 'days'}`, tone: 'sky' },
        ]}
        actions={
          <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to Catalog" />
        }
      />
      <CompetitionAdminHelpStrip
        title="Competition schedule days"
        summary="Schedule competition days for this event."
        help="Schedule competition days for this event. Days appear on public competition pages and can be attached to individual contests in the catalog."
      />
      <CompetitionAdminNav eventId={eventId} />
      <AdminViewSectionCard
        title="Competition Schedule Days"
        subtitle="Add, edit, or reorder scheduled competition days"
        tone={ADMIN_VIEW_TONES.cyan}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        }
      >
        <EventCompetitionDayList eventId={eventId} initialDays={days} />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
