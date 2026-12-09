import { CompetitionHub } from '@adwiise/site-features/event-competitions';
import { competitionsAdapter } from '@/lib/site-features/competitionsAdapter';
import '@adwiise/site-features/styles.css';

export default async function CompetitionsHubPage(props: {
  params: Promise<{ id: string }>;
}) {
  const params = await props.params;
  const eventId = params.id;

  const [settings, days, competitions, eventTitle] = await Promise.all([
    competitionsAdapter.loadSettings(eventId),
    competitionsAdapter.loadDays(eventId),
    competitionsAdapter.loadCompetitions(eventId),
    competitionsAdapter.loadEventTitle?.(eventId) ?? Promise.resolve('Event'),
  ]);

  return (
    <CompetitionHub
      eventId={eventId}
      eventTitle={eventTitle}
      settings={settings}
      competitions={competitions}
      days={days}
      registrationOpen={settings?.registrationOpen ?? false}
    />
  );
}