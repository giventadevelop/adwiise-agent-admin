import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import EventCompetitionForm from '@/components/admin/competitions/EventCompetitionForm';
import { fetchCompetitionDaysForEventServer } from '../../ApiServerActions';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminPageShell from '@/components/admin/AdminPageShell';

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
      <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to list" />
      <h1 className="text-3xl font-bold text-gray-900 mt-2 mb-6">Add competition</h1>
      <CompetitionAdminNav eventId={eventId} />
      <EventCompetitionForm eventId={eventId} days={days} />
    </AdminPageShell>
  );
}
