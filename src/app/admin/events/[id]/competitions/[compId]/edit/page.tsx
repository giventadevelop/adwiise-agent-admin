import { safeAuth } from '@/lib/safe-auth';
import CompetitionAdminNav from '@/components/admin/competitions/CompetitionAdminNav';
import EventCompetitionForm from '@/components/admin/competitions/EventCompetitionForm';
import { fetchCompetitionByIdServer, fetchCompetitionDaysForEventServer } from '../../ApiServerActions';
import { notFound } from 'next/navigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminPageShell from '@/components/admin/AdminPageShell';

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
      <AdminBackButton href={`/admin/events/${eventId}/competitions/list`} label="Back to list" />
      <h1 className="text-3xl font-bold text-gray-900 mt-2 mb-6">Edit competition</h1>
      <CompetitionAdminNav eventId={eventId} />
      <EventCompetitionForm eventId={eventId} days={days} competition={competition} />
    </AdminPageShell>
  );
}
