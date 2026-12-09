import {
  CompetitionSubpageLayout,
  PublishedWinnersView,
} from '@adwiise/site-features/event-competitions';
import { competitionsAdapter } from '@/lib/site-features/competitionsAdapter';
import '@adwiise/site-features/styles.css';

export default async function CompetitionWinnersPage(props: {
  params: Promise<{ id: string }>;
}) {
  const params = await props.params;
  const eventId = params.id;
  const [results, settings, eventTitle] = await Promise.all([
    competitionsAdapter.loadPublishedResults(eventId),
    competitionsAdapter.loadSettings(eventId),
    competitionsAdapter.loadEventTitle?.(eventId) ?? Promise.resolve('Event'),
  ]);

  return (
    <CompetitionSubpageLayout
      eventId={eventId}
      title="Official results"
      active="winners"
      registrationOpen={settings?.registrationOpen ?? false}
    >
      <PublishedWinnersView
        results={results}
        championEnabled={settings?.championEnabled}
        eventTitle={eventTitle}
      />
    </CompetitionSubpageLayout>
  );
}