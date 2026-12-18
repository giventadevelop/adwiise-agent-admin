import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import EventCompetitionForm from '@/components/admin/competitions/EventCompetitionForm';
import { fetchCompetitionByIdServer, fetchCompetitionDaysForEventServer } from '../../ApiServerActions';
import { notFound } from 'next/navigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default async function EditCompetitionPage(props: {
  params: Promise<{ id: string; compId: string }> | { id: string; compId: string };
}) {
  const { userId } = await safeAuth();
  if (!userId) return <div>You must be logged in.</div>;
  const params = typeof props.params.then === 'function' ? await props.params : props.params;
  const eventId = params.id;
  const compId = parseInt(params.compId, 10);
  const [competition, days] = await Promise.all([
    fetchCompetitionByIdServer(compId),
    fetchCompetitionDaysForEventServer(eventId),
  ]);
  if (!competition) notFound();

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
          { label: 'Edit Competition', tone: 'blue' },
        ]}
      />
      <AdminPageHero
        tone="sky-indigo"
        title="Edit Competition"
        description="Update competition settings, eligibility rules, fees, and schedule day assignment."
        badges={[
          { label: 'Editor', tone: 'blue', uppercase: true },
          { label: `ID ${compId}`, tone: 'sky' },
        ]}
        actions={
          <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to list" />
        }
      />
      <CompetitionAdminNav eventId={eventId} />
      <AdminViewSectionCard
        title="Competition Details"
        subtitle="Modify contest configuration and save your changes"
        tone={ADMIN_VIEW_TONES.blue}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        }
      >
        <EventCompetitionForm eventId={eventId} days={days} competition={competition} />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
