import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import EventCompetitionForm from '@/components/admin/competitions/EventCompetitionForm';
import { fetchCompetitionDaysForEventServer } from '../../ApiServerActions';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default async function NewCompetitionPage(props: {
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
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Competitions', href: `/admin/events/${eventId}/competitions/list`, tone: 'indigo' },
          { label: 'Add Competition', tone: 'emerald' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        title="Add Competition"
        description="Create a new competition entry and optionally attach it to a schedule day."
        badges={[
          { label: 'New', tone: 'emerald', uppercase: true },
          { label: `${days.length} schedule ${days.length === 1 ? 'day' : 'days'}`, tone: 'teal' },
        ]}
        actions={
          <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to list" />
        }
      />
      <CompetitionAdminNav eventId={eventId} />
      <AdminViewSectionCard
        title="Competition Details"
        subtitle="Fill in the contest configuration, rules, and schedule assignment"
        tone={ADMIN_VIEW_TONES.emerald}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        }
      >
        <EventCompetitionForm eventId={eventId} days={days} />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
