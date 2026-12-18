import { safeAuth } from '@/lib/safe-auth';
import { fetchEventDetailsServer } from '@/app/admin/ApiServerActions';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import CompetitionAdminHelpStrip from '@/components/admin/competitions/CompetitionAdminHelpStrip';
import EventCompetitionSettingsForm from '@/components/admin/competitions/EventCompetitionSettingsForm';
import { fetchCompetitionSettingsForEventServer } from '../ApiServerActions';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default async function CompetitionSettingsPage(props: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const { userId } = await safeAuth();
  if (!userId) return <div>You must be logged in.</div>;

  const params = typeof props.params.then === 'function' ? await props.params : props.params;
  const eventId = params.id;
  const [event, settings] = await Promise.all([
    fetchEventDetailsServer(Number(eventId)),
    fetchCompetitionSettingsForEventServer(eventId),
  ]);

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminRecordTenantLabel tenantId={event?.tenantId} />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: event?.title || `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Competitions', href: `/admin/events/${eventId}/competitions/list`, tone: 'indigo' },
          { label: 'Settings', tone: 'fuchsia' },
        ]}
      />
      <AdminPageHero
        tone="violet-fuchsia"
        title={`Competition Settings${event?.title ? ` — ${event.title}` : ''}`}
        description="Configure scoring, eligibility rules, and how placements appear on the public event page."
        badges={[
          { label: 'Configuration', tone: 'violet', uppercase: true },
          ...(event?.title ? [{ label: event.title, tone: 'fuchsia' as const }] : []),
        ]}
        actions={
          <>
            <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to Catalog" />
            <AdminBackButton href={`/admin/events/${eventId}`} label="Back to Event" />
          </>
        }
      />
      <CompetitionAdminHelpStrip
        title="Competition settings"
        summary="Scoring, eligibility, and how results appear on the public event page."
        help="Scoring, eligibility, and how placements display on the public event page. After saving settings, open the Competitions catalog to add age groups or categories, then enter Results when judging is complete."
      />
      <CompetitionAdminNav eventId={eventId} />
      <AdminViewSectionCard
        title="Competition Configuration"
        subtitle="Update global competition preferences for this event"
        tone={ADMIN_VIEW_TONES.violet}
        className="mt-6"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      >
        <EventCompetitionSettingsForm eventId={eventId} initialSettings={settings} />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
