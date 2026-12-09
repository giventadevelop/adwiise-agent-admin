import {
  CompetitionCatalogBrowse,
  CompetitionSubpageLayout,
} from '@adwiise/site-features/event-competitions';
import { competitionsAdapter } from '@/lib/site-features/competitionsAdapter';
import '@adwiise/site-features/styles.css';

export default async function CompetitionCatalogPage(props: {
  params: Promise<{ id: string }>;
}) {
  const params = await props.params;
  const eventId = params.id;

  const [settings, competitions, days] = await Promise.all([
    competitionsAdapter.loadSettings(eventId),
    competitionsAdapter.loadCompetitions(eventId),
    competitionsAdapter.loadDays(eventId),
  ]);

  return (
    <CompetitionSubpageLayout
      eventId={eventId}
      title="Catalogs"
      active="catalog"
      registrationOpen={settings?.registrationOpen ?? false}
      contentClassName="max-w-5xl"
    >
      <CompetitionCatalogBrowse
        eventId={eventId}
        competitions={competitions}
        days={days}
        registrationOpen={settings?.registrationOpen ?? false}
      />
    </CompetitionSubpageLayout>
  );
}