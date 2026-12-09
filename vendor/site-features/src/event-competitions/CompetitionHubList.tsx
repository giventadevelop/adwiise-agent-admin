'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { EventCompetitionDTO } from './types';
import CompetitionPaginationFooter, {
  COMPETITION_LIST_PAGE_SIZE,
} from './CompetitionPaginationFooter';

interface Props {
  eventId: string;
  competitions: EventCompetitionDTO[];
  catalogHref: string;
}

function formatFee(amount: number | null | undefined): string | null {
  if (amount == null || Number.isNaN(Number(amount))) return null;
  const n = Number(amount);
  if (n <= 0) return 'Free';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export default function CompetitionHubList({ eventId, competitions, catalogHref }: Props) {
  const [page, setPage] = useState(0);
  const totalCount = competitions.length;
  const pageSize = COMPETITION_LIST_PAGE_SIZE;
  const paged = competitions.slice(page * pageSize, (page + 1) * pageSize);

  if (totalCount === 0) {
    return (
      <>
        <div className="rounded-xl border border-dashed border-border bg-muted/40 px-4 py-8 text-center">
          <p className="font-heading font-semibold text-foreground">Catalog not published yet</p>
          <p className="text-sm text-muted-foreground mt-2 max-w-xl mx-auto">
            Competition entries will appear here once they are added for this event. You can still
            check Rules &amp; info, or View results if winners have already been published.
          </p>
        </div>
        <CompetitionPaginationFooter
          page={0}
          pageSize={pageSize}
          totalCount={0}
          itemLabel="competitions"
          onPrev={() => {}}
          onNext={() => {}}
          emptyHint="No competitions published for this event yet"
        />
      </>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border border border-border rounded-xl overflow-hidden">
        {paged.map((comp) => {
          const fee = formatFee(comp.feeAmount);
          const detailHref =
            comp.id != null ? `/events/${eventId}/competitions/${comp.id}` : catalogHref;
          const meta = [comp.divisionLabel, comp.categoryCode, comp.track, fee].filter(Boolean);

          return (
            <li key={comp.id ?? comp.name}>
              <Link
                href={detailHref}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-4 hover:bg-muted/50 transition-colors duration-200 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">{comp.name}</p>
                  {meta.length > 0 ? (
                    <p className="text-sm text-muted-foreground mt-0.5">{meta.join(' · ')}</p>
                  ) : null}
                </div>
                <span className="text-sm font-semibold text-primary shrink-0">View details →</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <CompetitionPaginationFooter
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        itemLabel="competitions"
        onPrev={() => setPage((p) => Math.max(0, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />
    </>
  );
}
