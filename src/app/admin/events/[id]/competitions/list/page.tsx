import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import CompetitionAdminHelpStrip from '@/components/admin/competitions/CompetitionAdminHelpStrip';
import EventCompetitionList from '@/components/admin/competitions/EventCompetitionList';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { fetchCompetitionsForEventServer } from '../ApiServerActions';

export default async function CompetitionListPage(props: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const { userId } = await safeAuth();
  if (!userId) return <div>You must be logged in.</div>;
  const params = typeof props.params.then === 'function' ? await props.params : props.params;
  const eventId = params.id;
  const competitions = await fetchCompetitionsForEventServer(eventId);

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminRecordTenantLabel />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Competitions', tone: 'indigo' },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        title="Competitions"
        description="Manage the catalog of contests, age groups, and judged categories for this event."
        badges={[
          { label: 'Catalog', tone: 'indigo', uppercase: true },
          { label: `${competitions.length} ${competitions.length === 1 ? 'competition' : 'competitions'}`, tone: 'teal' },
        ]}
        actions={
          <AdminBackButton href={`/admin/events/${eventId}/competitions/settings`} label="Back to Settings" />
        }
      />
      <CompetitionAdminHelpStrip
        title="Competitions catalog"
        summary="Catalog of contests for this event. Mouse over the question mark for details."
        help="This is the catalog of contests for this event — age groups, dance items, and other judged categories. Add or edit each competition here. Settings, schedule, registrations, and results are one click away in the buttons below."
      />
      <CompetitionAdminNav eventId={eventId} />
      <AdminViewSectionCard
        title="Competitions Catalog"
        subtitle="Add, edit, or review contests configured for this event"
        tone={ADMIN_VIEW_TONES.indigo}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
          </svg>
        }
      >
        <EventCompetitionList eventId={eventId} competitions={competitions} />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
