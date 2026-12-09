import type { ReactNode } from 'react';

export interface CompetitionCtaPairProps {
  eventId: string | number;
  /** Show Competitions link (typically when event.isCompetitionEvent). */
  showCompetitions?: boolean;
  /** Show Results / winners link (typically past competition events). */
  showResults?: boolean;
  /** Base path prefix; default `/events`. */
  eventsBasePath?: string;
  /** Extra class on the outer band. */
  className?: string;
  /** Compact variant for event cards. */
  compact?: boolean;
  /** Optional click stopper for nested card links. */
  onLinkClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

function TrophyIcon() {
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.25}
        d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zm-2 4h14M9 4V3h6v1"
      />
    </svg>
  );
}

function ResultsIcon() {
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.25}
        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
      />
    </svg>
  );
}

/**
 * Competitions + Results CTA pair — real anchors so right-click / middle-click
 * open in a new tab works. Sites embed this on event detail and list cards.
 */
export default function CompetitionCtaPair({
  eventId,
  showCompetitions = true,
  showResults = false,
  eventsBasePath = '/events',
  className = '',
  compact = false,
  onLinkClick,
}: CompetitionCtaPairProps): ReactNode {
  if (!showCompetitions && !showResults) return null;

  const base = `${eventsBasePath}/${eventId}/competitions`;
  const bandClass = [
    'sf-competition-cta-band',
    compact ? 'sf-competition-cta-band--compact' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={bandClass} role="group" aria-label="Competition and results">
      {showCompetitions && (
        <a
          href={base}
          className="sf-competition-cta sf-competition-cta--competitions"
          title="Competitions"
          aria-label="Competitions"
          onClick={onLinkClick}
        >
          <TrophyIcon />
          <span>Competitions</span>
        </a>
      )}
      {showResults && (
        <a
          href={`${base}/winners`}
          className="sf-competition-cta sf-competition-cta--results"
          title="View results"
          aria-label="View results"
          onClick={onLinkClick}
        >
          <ResultsIcon />
          <span>View results</span>
        </a>
      )}
    </div>
  );
}
