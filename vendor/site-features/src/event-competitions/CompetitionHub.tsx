import Link from 'next/link';
import type {
  EventCompetitionDTO,
  EventCompetitionDayDTO,
  EventCompetitionSettingsDTO,
} from './types';
import CompetitionBackLink from './CompetitionBackLink';
import CompetitionHubList from './CompetitionHubList';
import CompetitionNav from './CompetitionNav';

interface Props {
  eventId: string;
  eventTitle: string;
  settings: EventCompetitionSettingsDTO | null;
  competitions: EventCompetitionDTO[];
  days: EventCompetitionDayDTO[];
  registrationOpen: boolean;
}

export default function CompetitionHub({
  eventId,
  eventTitle,
  settings,
  competitions,
  days,
  registrationOpen,
}: Props) {
  const activeCompetitions = competitions.filter((c) => c.isActive !== false);
  const catalogHref = `/events/${eventId}/competitions/catalog`;
  const winnersHref = `/events/${eventId}/competitions/winners`;

  return (
    <div className="sf-competition-page sf-container pt-[calc(var(--header-bar-height,6.5rem)+1.5rem)] space-y-10">
      <div>
        <CompetitionBackLink href={`/events/${eventId}`}>← Back to {eventTitle}</CompetitionBackLink>
        <h1 className="font-heading font-semibold text-3xl text-foreground mt-4">Competitions</h1>
        {settings?.eligibilityText ? (
          <p className="font-body text-muted-foreground mt-2 max-w-3xl">{settings.eligibilityText}</p>
        ) : (
          <p className="font-body text-muted-foreground mt-2 max-w-3xl">
            Browse the competitions for this event, open the full catalog, or view published results.
          </p>
        )}
      </div>

      <CompetitionNav eventId={eventId} active="hub" registrationOpen={registrationOpen} />

      {days.length > 0 && (
        <section className="bg-card rounded-lg sacred-shadow p-6">
          <h2 className="font-heading font-semibold text-xl mb-4">Schedule</h2>
          <ul className="space-y-3">
            {days.map((day) => (
              <li key={day.id} className="border-b border-border pb-3 last:border-0">
                <p className="font-semibold">{day.dayLabel}</p>
                <p className="text-sm text-muted-foreground">
                  {day.eventDate}
                  {day.venueName ? ` · ${day.venueName}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-card rounded-lg sacred-shadow p-6" aria-labelledby="competition-list-heading">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
          <div>
            <h2 id="competition-list-heading" className="font-heading font-semibold text-xl">
              Competition list
            </h2>
            <p className="text-muted-foreground text-sm mt-1">
              {activeCompetitions.length > 0
                ? `${activeCompetitions.length} competition${activeCompetitions.length === 1 ? '' : 's'} listed for this event.`
                : 'No competitions have been published for this event yet.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={catalogHref}
              className="inline-flex px-6 py-3 bg-primary text-primary-foreground font-semibold rounded-xl reverent-hover cursor-pointer"
            >
              Open catalogs
            </Link>
            <Link
              href={winnersHref}
              className="inline-flex px-6 py-3 border-2 border-border rounded-xl font-semibold reverent-hover cursor-pointer"
            >
              View results
            </Link>
            {registrationOpen && (
              <Link
                href={`/events/${eventId}/competitions/register`}
                className="inline-flex px-6 py-3 border-2 border-border rounded-xl font-semibold reverent-hover cursor-pointer"
              >
                Register here
              </Link>
            )}
          </div>
        </div>

        <CompetitionHubList
          eventId={eventId}
          competitions={activeCompetitions}
          catalogHref={catalogHref}
        />
      </section>
    </div>
  );
}
