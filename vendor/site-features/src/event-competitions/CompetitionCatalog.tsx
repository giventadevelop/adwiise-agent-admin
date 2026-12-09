'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { EventCompetitionDTO, EventCompetitionDayDTO, EventCompetitionParticipantDTO } from './types';
import { formatCompetitionFee } from './rules';
import { checkParticipantEligibility, DISCIPLINE_LABELS } from './rules';
import CompetitionEligibilityBadge from './CompetitionEligibilityBadge';
import CompetitionPaginationFooter, {
  COMPETITION_LIST_PAGE_SIZE,
} from './CompetitionPaginationFooter';

interface Props {
  competitions: EventCompetitionDTO[];
  days: EventCompetitionDayDTO[];
  selectedIds: number[];
  onToggle: (competitionId: number, feeAmount: number) => void;
  activeParticipant?: EventCompetitionParticipantDTO | null;
  eventId?: string;
}

export default function CompetitionCatalog({
  competitions,
  days,
  selectedIds,
  onToggle,
  activeParticipant,
  eventId,
}: Props) {
  const [page, setPage] = useState(0);
  const dayMap = new Map(days.map((d) => [d.id, d]));
  const pageSize = COMPETITION_LIST_PAGE_SIZE;
  const totalCount = competitions.length;
  const paged = competitions.slice(page * pageSize, (page + 1) * pageSize);

  const grouped = paged.reduce<Record<string, EventCompetitionDTO[]>>((acc, c) => {
    const dayId = c.competitionDay?.id;
    const key = dayId ? String(dayId) : 'unscheduled';
    if (!acc[key]) acc[key] = [];
    acc[key].push(c);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([dayKey, items]) => {
        const day = dayKey !== 'unscheduled' ? dayMap.get(parseInt(dayKey, 10)) : null;
        return (
          <section key={dayKey} className="bg-card rounded-lg sacred-shadow p-4">
            {day && (
              <h3 className="font-heading font-semibold text-lg mb-3">
                {day.dayLabel} — {day.eventDate}
                {day.venueName ? ` @ ${day.venueName}` : ''}
              </h3>
            )}
            <ul className="space-y-3">
              {items.map((comp) => {
                const id = comp.id!;
                const { eligible } = checkParticipantEligibility(comp, activeParticipant);
                const canSelect = !activeParticipant || eligible;
                const checked = selectedIds.includes(id) && canSelect;
                const discipline = comp.disciplineCode
                  ? DISCIPLINE_LABELS[comp.disciplineCode] ?? comp.disciplineCode
                  : null;
                return (
                  <li
                    key={id}
                    className={`flex items-start gap-3 p-3 rounded-lg border-2 transition-colors ${
                      checked
                        ? 'border-primary bg-primary/5'
                        : canSelect
                          ? 'border-border'
                          : 'border-border opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canSelect}
                      onChange={() => {
                        if (!canSelect) return;
                        onToggle(id, Number(comp.feeAmount) || 0);
                      }}
                      className="mt-1 disabled:cursor-not-allowed"
                      title={canSelect ? undefined : 'Not eligible for this competition'}
                      aria-label={canSelect ? undefined : 'Not eligible for this competition'}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap justify-between gap-2 items-start">
                        <div>
                          <span className="font-semibold text-foreground">{comp.name}</span>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {discipline && (
                              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs">
                                {discipline}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs">
                              {comp.competitionType === 'GROUP' ? 'Team' : 'Individual'}
                            </span>
                            {activeParticipant && (
                              <CompetitionEligibilityBadge
                                competition={comp}
                                participant={activeParticipant}
                                compact
                              />
                            )}
                          </div>
                        </div>
                        <span className="font-semibold text-primary">
                          {formatCompetitionFee(Number(comp.feeAmount) || 0)}
                        </span>
                      </div>
                      {comp.divisionLabel && (
                        <p className="text-sm text-muted-foreground">{comp.divisionLabel}</p>
                      )}
                      {comp.description && (
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{comp.description}</p>
                      )}
                      {eventId && comp.id && (
                        <Link
                          href={`/events/${eventId}/competitions/${comp.id}?from=register`}
                          className="inline-flex items-center mt-2 px-3 py-1.5 text-xs font-semibold border-2 border-border rounded-lg text-primary hover:border-primary hover:bg-primary/5 reverent-transition"
                          onClick={(e) => e.stopPropagation()}
                        >
                          View details
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <CompetitionPaginationFooter
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        itemLabel="competitions"
        onPrev={() => setPage((p) => Math.max(0, p - 1))}
        onNext={() => setPage((p) => p + 1)}
        emptyHint="No competitions available to register"
      />
    </div>
  );
}
