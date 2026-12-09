import { notFound } from 'next/navigation';
import { CompetitionDetailView } from '@adwiise/site-features/event-competitions';
import { competitionsAdapter } from '@/lib/site-features/competitionsAdapter';
import '@adwiise/site-features/styles.css';

export default async function CompetitionDetailPage(props: {
  params: Promise<{ id: string; compId: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const eventId = params.id;
  const fromRegister = searchParams.from === 'register';
  const base = `/events/${eventId}/competitions`;
  const compId = parseInt(params.compId, 10);

  if (Number.isNaN(compId)) notFound();

  const [competition, days, settings] = await Promise.all([
    competitionsAdapter.loadCompetitionById?.(compId) ?? Promise.resolve(null),
    competitionsAdapter.loadDays(eventId),
    competitionsAdapter.loadSettings(eventId),
  ]);

  if (!competition || competition.event?.id !== parseInt(eventId, 10)) {
    notFound();
  }

  const dayId = competition.competitionDay?.id;
  const day = dayId
    ? days.find((d) => d.id === dayId) ?? competition.competitionDay
    : null;

  return (
    <CompetitionDetailView
      eventId={eventId}
      competition={competition}
      day={day ?? null}
      settings={settings}
      registrationOpen={settings?.registrationOpen ?? false}
      fromRegister={fromRegister}
      backHref={fromRegister ? `${base}/register?step=competitions` : base}
      backLabel={fromRegister ? '← Back' : '← Competitions'}
    />
  );
}
