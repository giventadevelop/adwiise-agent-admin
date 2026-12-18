import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import CompetitionAdminHelpStrip from '@/components/admin/competitions/CompetitionAdminHelpStrip';
import CompetitionRegistrationAdminTable from '@/components/admin/competitions/CompetitionRegistrationAdminTable';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { fetchCompetitionRegistrationsForEventServer } from '../ApiServerActions';

export default async function CompetitionRegistrationsPage(props: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const { userId } = await safeAuth();
  if (!userId) return <div>You must be logged in.</div>;
  const params = typeof props.params.then === 'function' ? await props.params : props.params;
  const eventId = params.id;
  const registrations = await fetchCompetitionRegistrationsForEventServer(eventId);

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
          { label: 'Registrations', tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        title="Competition Registrations"
        description="Review and confirm participant sign-ups across competitions for this event."
        badges={[
          { label: 'Participants', tone: 'teal', uppercase: true },
          { label: `${registrations.length} ${registrations.length === 1 ? 'registration' : 'registrations'}`, tone: 'emerald' },
        ]}
        actions={
          <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to Catalog" />
        }
      />
      <CompetitionAdminHelpStrip
        title="Competition registrations"
        summary="Who signed up for each competition."
        help="Who signed up for each competition. Confirm or review registrations here, then add placements on the Results page."
      />
      <CompetitionAdminNav eventId={eventId} />
      <AdminViewSectionCard
        title="Participant Registrations"
        subtitle="Review status and entries for every competition"
        tone={ADMIN_VIEW_TONES.teal}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      >
        <CompetitionRegistrationAdminTable registrations={registrations} />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
