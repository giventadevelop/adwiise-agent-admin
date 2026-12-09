'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { EventCompetitionDTO, EventCompetitionDayDTO } from './types';
import { disciplineToneClass, DISCIPLINE_LABELS, formatCompetitionFee } from './rules';
import CompetitionPaginationFooter, {
  COMPETITION_LIST_PAGE_SIZE,
} from './CompetitionPaginationFooter';

interface Props {
  eventId: string;
  competitions: EventCompetitionDTO[];
  days: EventCompetitionDayDTO[];
  registrationOpen?: boolean;
}

function IconCalendar() {
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M17 20h5v-2a4 4 0 00-4-4h-1M9 20H4v-2a4 4 0 014-4h1m4-4a4 4 0 11-8 0 4 4 0 018 0zm6 0a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  );
}

function IconClock() {
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function IconAge() {
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
      />
    </svg>
  );
}

function IconGrade() {
  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422A12.083 12.083 0 0121 15.5c0 2.485-4.03 4.5-9 4.5s-9-2.015-9-4.5c0-1.003.39-1.94 1.07-2.747L12 14z"
      />
    </svg>
  );
}

export default function CompetitionCatalogBrowse({
  eventId,
  competitions,
  days,
  registrationOpen = false,
}: Props) {
  const [page, setPage] = useState(0);
  const dayMap = new Map(days.map((d) => [d.id, d]));
  const pageSize = COMPETITION_LIST_PAGE_SIZE;
  const totalCount = competitions.length;
  const paged = competitions.slice(page * pageSize, (page + 1) * pageSize);
  const base = `/events/${eventId}/competitions`;

  return (
    <div className="sf-competition-catalog">
      {registrationOpen && (
        <div>
          <Link
            href={`${base}/register`}
            className="sf-competition-catalog-register-cta"
            aria-label="Register for competitions"
          >
            Register Here
          </Link>
        </div>
      )}

      {totalCount === 0 ? (
        <p className="sf-competition-catalog-empty">Competitions will be listed here soon.</p>
      ) : (
        <ul className="sf-competition-catalog-grid">
          {paged.map((c) => {
            const tone = disciplineToneClass(c.disciplineCode);
            const discipline = c.disciplineCode
              ? DISCIPLINE_LABELS[c.disciplineCode] ?? c.disciplineCode
              : c.track || null;
            const dayId = c.competitionDay?.id;
            const day = dayId ? dayMap.get(dayId) ?? c.competitionDay : null;
            const fee = Number(c.feeAmount) || 0;
            const detailHref = `${base}/${c.id}`;
            const isTeam = c.competitionType === 'GROUP';

            return (
              <li
                key={c.id}
                className={`sf-competition-catalog-card sf-competition-catalog-card--${tone}`}
              >
                <div className="sf-competition-catalog-chips">
                  {discipline && (
                    <span className={`sf-competition-chip sf-competition-chip--${tone}`}>
                      {discipline}
                    </span>
                  )}
                  <span
                    className={`sf-competition-chip ${
                      isTeam ? 'sf-competition-chip--team' : 'sf-competition-chip--individual'
                    }`}
                  >
                    {isTeam ? 'Team' : 'Individual'}
                  </span>
                  {c.divisionLabel && (
                    <span className="sf-competition-chip sf-competition-chip--division">
                      {c.divisionLabel}
                    </span>
                  )}
                </div>

                <div className="sf-competition-catalog-header">
                  <h3 className="sf-competition-catalog-title">{c.name}</h3>
                  <span className="sf-competition-catalog-fee">{formatCompetitionFee(fee)}</span>
                </div>

                {c.description && (
                  <p className="sf-competition-catalog-desc">{c.description}</p>
                )}

                <dl className="sf-competition-catalog-meta">
                  {day && (
                    <div className="sf-competition-catalog-meta-item">
                      <dt className="sf-competition-catalog-meta-label">
                        <IconCalendar />
                        Schedule
                      </dt>
                      <dd className="sf-competition-catalog-meta-value">
                        {day.dayLabel}
                        {day.eventDate ? ` · ${day.eventDate}` : ''}
                        {day.venueName ? ` @ ${day.venueName}` : ''}
                      </dd>
                    </div>
                  )}
                  {(c.minAge != null || c.maxAge != null) && (
                    <div className="sf-competition-catalog-meta-item">
                      <dt className="sf-competition-catalog-meta-label">
                        <IconAge />
                        Age range
                      </dt>
                      <dd className="sf-competition-catalog-meta-value">
                        {c.minAge ?? '—'} to {c.maxAge ?? '—'}
                      </dd>
                    </div>
                  )}
                  {(c.minGrade != null || c.maxGrade != null) && (
                    <div className="sf-competition-catalog-meta-item">
                      <dt className="sf-competition-catalog-meta-label">
                        <IconGrade />
                        Grade range
                      </dt>
                      <dd className="sf-competition-catalog-meta-value">
                        {c.minGrade ?? '—'} to {c.maxGrade ?? '—'}
                      </dd>
                    </div>
                  )}
                  {c.timeLimitMinutes != null && (
                    <div className="sf-competition-catalog-meta-item">
                      <dt className="sf-competition-catalog-meta-label">
                        <IconClock />
                        Time limit
                      </dt>
                      <dd className="sf-competition-catalog-meta-value">
                        {c.timeLimitMinutes} minutes
                      </dd>
                    </div>
                  )}
                  {isTeam && (
                    <div className="sf-competition-catalog-meta-item">
                      <dt className="sf-competition-catalog-meta-label">
                        <IconUsers />
                        Team size
                      </dt>
                      <dd className="sf-competition-catalog-meta-value">
                        {c.minGroupSize ?? 1}–{c.maxGroupSize ?? '∞'} members
                      </dd>
                    </div>
                  )}
                </dl>

                {c.rulesMarkdown && (
                  <div className="sf-competition-catalog-rules">
                    <p className="sf-competition-catalog-rules-title">Rules</p>
                    <p className="sf-competition-catalog-rules-body">{c.rulesMarkdown}</p>
                  </div>
                )}

                <div className="sf-competition-catalog-actions">
                  <Link
                    href={detailHref}
                    className="sf-competition-catalog-action sf-competition-catalog-action--primary"
                    aria-label={`View details for ${c.name}`}
                  >
                    View details
                  </Link>
                  {registrationOpen && (
                    <Link
                      href={`${base}/register`}
                      className="sf-competition-catalog-action sf-competition-catalog-action--secondary"
                      aria-label={`Register for competitions (${c.name})`}
                    >
                      Register
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CompetitionPaginationFooter
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        itemLabel="competitions"
        onPrev={() => setPage((p) => Math.max(0, p - 1))}
        onNext={() => setPage((p) => p + 1)}
        emptyHint="Competitions will be listed here soon"
      />
    </div>
  );
}
