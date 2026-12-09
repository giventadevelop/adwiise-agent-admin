import {
  CompetitionSubpageLayout,
  RulesContent,
} from '@adwiise/site-features/event-competitions';
import { competitionsAdapter } from '@/lib/site-features/competitionsAdapter';
import '@adwiise/site-features/styles.css';
import '@/styles/site-features-theme.css';

export default async function CompetitionRulesPage(props: {
  params: Promise<{ id: string }>;
}) {
  const params = await props.params;
  const eventId = params.id;
  const [blocks, settings] = await Promise.all([
    competitionsAdapter.loadContentBlocks?.(eventId) ?? Promise.resolve([]),
    competitionsAdapter.loadSettings(eventId),
  ]);

  return (
    <CompetitionSubpageLayout
      eventId={eventId}
      title="Rules & information"
      active="rules"
      registrationOpen={settings?.registrationOpen ?? false}
      contentClassName="max-w-4xl"
    >
      <RulesContent
        blocks={blocks}
        winnersHref={`/events/${eventId}/competitions/winners`}
      />
    </CompetitionSubpageLayout>
  );
}
