'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { EventCompetitionResultDTO } from './types';
import { PLACEMENT_LABELS } from './rules';
import CompetitionPaginationFooter, {
  COMPETITION_LIST_PAGE_SIZE,
} from './CompetitionPaginationFooter';

interface Props {
  results: EventCompetitionResultDTO[];
  championEnabled?: boolean;
  eventTitle?: string;
}

function groupByCompetition(results: EventCompetitionResultDTO[]) {
  const map = new Map<string, EventCompetitionResultDTO[]>();
  for (const r of results) {
    const key = r.competition?.name ?? `Competition ${r.competition?.id ?? 'unknown'}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  }
  for (const [, items] of map) {
    items.sort((a, b) => (a.placement ?? 99) - (b.placement ?? 99));
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

function placementTone(placement?: number | null) {
  if (placement === 1) return 'gold';
  if (placement === 2) return 'silver';
  if (placement === 3) return 'bronze';
  return 'plain';
}

function placementMark(result: EventCompetitionResultDTO) {
  if (result.placement && result.placement > 0) return String(result.placement);
  return '·';
}

export default function PublishedWinnersView({ results, championEnabled, eventTitle }: Props) {
  const [page, setPage] = useState(0);

  if (results.length === 0) {
    return (
      <div className="mh-winners-empty rounded-2xl border border-dashed border-border bg-muted/40 px-6 py-12 text-center">
        <p className="mh-winners-empty-kicker text-xs font-caption uppercase tracking-wide text-primary mb-2">
          Official results
        </p>
        <h2 className="font-heading font-semibold text-xl text-foreground">
          Results are still being prepared
        </h2>
        <p className="text-muted-foreground mt-3 max-w-xl mx-auto">
          The judges&apos; list will appear here as soon as it is published
          {eventTitle ? ` for ${eventTitle}` : ''} — usually after the awards announcement. Check
          back shortly, or open the competitions hub for schedules and catalogs.
        </p>
        <CompetitionPaginationFooter
          page={0}
          pageSize={COMPETITION_LIST_PAGE_SIZE}
          totalCount={0}
          itemLabel="competitions"
          onPrev={() => {}}
          onNext={() => {}}
          emptyHint="Results not published yet"
        />
      </div>
    );
  }

  const grouped = groupByCompetition(results);
  const pageSize = COMPETITION_LIST_PAGE_SIZE;
  const totalCount = grouped.length;
  const pagedGroups = grouped.slice(page * pageSize, (page + 1) * pageSize);
  const championCandidate = championEnabled
    ? [...results].sort((a, b) => (b.pointsAwarded ?? 0) - (a.pointsAwarded ?? 0))[0]
    : null;

  return (
    <div className="mh-winners-archive space-y-10">
      <header className="mh-winners-archive-header">
        <p className="text-xs font-caption uppercase tracking-wide text-primary mb-1">Official results</p>
        <h2 className="font-heading font-semibold text-2xl text-foreground">
          {eventTitle ? `${eventTitle} — Results archive` : 'Results archive'}
        </h2>
        <p className="text-sm text-muted-foreground mt-2">
          Published placements for this event, grouped by competition. This page remains available
          as a historical record.
        </p>
      </header>

      {championCandidate && (championCandidate.pointsAwarded ?? 0) > 0 && (
        <section className="bg-gradient-to-br from-background via-muted to-background border border-border/30 rounded-3xl p-8 text-center sacred-shadow-lg">
          <p className="text-sm font-caption text-primary uppercase tracking-wide mb-2">Overall Champion</p>
          <h3 className="font-heading font-semibold text-2xl text-foreground">{championCandidate.displayName}</h3>
          {championCandidate.competition?.name && (
            <p className="text-muted-foreground mt-1">{championCandidate.competition.name}</p>
          )}
          <p className="text-sm font-medium text-primary mt-2">{championCandidate.pointsAwarded} points</p>
        </section>
      )}

      {pagedGroups.map(([compName, compResults]) => (
        <section key={compName} className="mh-winners-group" aria-labelledby={`winners-${compName}`}>
          <h3
            id={`winners-${compName}`}
            className="font-heading font-semibold text-xl text-foreground mb-4 border-b border-border pb-2"
          >
            {compName}
          </h3>
          <ol className="mh-winners-list space-y-3">
            {compResults.map((result) => (
              <li
                key={result.id ?? `${result.displayName}-${result.placement}`}
                className={`mh-winners-row mh-winners-row--${placementTone(result.placement)} flex gap-4 items-start bg-card rounded-xl sacred-shadow p-4 border border-border/40`}
              >
                <span
                  className="mh-winners-medal flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-heading font-bold text-lg"
                  aria-hidden="true"
                >
                  {placementMark(result)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-caption text-primary uppercase tracking-wide">
                    {result.placementLabel ||
                      (result.placement
                        ? PLACEMENT_LABELS[result.placement] ?? `#${result.placement}`
                        : 'Placement')}
                  </p>
                  <h4 className="font-heading font-semibold text-lg text-foreground">{result.displayName}</h4>
                  {result.prizeTitle ? (
                    <p className="text-sm font-medium text-foreground mt-1">{result.prizeTitle}</p>
                  ) : null}
                  {(result.pointsAwarded ?? 0) > 0 ? (
                    <p className="text-xs text-muted-foreground mt-1">{result.pointsAwarded} pts</p>
                  ) : null}
                  {(result.winnerPhotoUrl || result.workPhotoUrl) && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {result.winnerPhotoUrl ? (
                        <div className="relative w-28 h-28 rounded-lg overflow-hidden bg-muted border border-border">
                          <Image
                            src={result.winnerPhotoUrl}
                            alt={result.displayName}
                            fill
                            className="object-contain"
                            sizes="112px"
                            unoptimized
                          />
                        </div>
                      ) : null}
                      {result.workPhotoUrl ? (
                        <div className="relative w-28 h-28 rounded-lg overflow-hidden bg-muted border border-border">
                          <Image
                            src={result.workPhotoUrl}
                            alt={`${result.displayName} winning work`}
                            fill
                            className="object-contain"
                            sizes="112px"
                            unoptimized
                          />
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <CompetitionPaginationFooter
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        itemLabel="competitions"
        onPrev={() => setPage((p) => Math.max(0, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
    </div>
  );
}
