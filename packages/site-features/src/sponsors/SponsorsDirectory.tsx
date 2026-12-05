'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import { matchesSearch } from '../core/search';
import { sponsorSearchFields } from './data';
import SponsorContactLinks from './SponsorContactLinks';
import type { SfSponsor } from './types';

export interface SponsorsDirectoryProps {
  sponsors: SfSponsor[];
  basePath?: string;
  pageSize?: number;
}

/** Searchable, paged grid of the tenant's active sponsors. */
export default function SponsorsDirectory({ sponsors, basePath = '/sponsors', pageSize = 20 }: SponsorsDirectoryProps) {
  const { cn } = useSiteFeaturesUI();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => sponsors.filter((s) => matchesSearch(sponsorSearchFields(s), query)), [sponsors, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const shown = filtered.slice(current * pageSize, (current + 1) * pageSize);
  const goTo = (p: number) => {
    setPage(p);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className={cn('root', 'sf-fg', 'sf-sp')} data-sf-part="sponsors">
      <div className="sf-fg-search">
        <label htmlFor="sf-sp-search" className="sf-visually-hidden">Search sponsors</label>
        <input
          id="sf-sp-search"
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); }}
          placeholder="Search by name, company or type"
          className={cn('input')}
          autoComplete="off"
        />
        {query.trim() && (
          <p className="sf-small sf-muted">Showing {filtered.length} of {sponsors.length} sponsor{sponsors.length === 1 ? '' : 's'}</p>
        )}
      </div>

      {shown.length > 0 ? (
        <ul className="sf-fg-grid" role="list">
          {shown.map((s, i) => (
            <li key={s.id ?? `${s.name}-${i}`} className={cn('card', 'sf-fg-card', 'sf-sp-card')} data-sf-part="sponsor-card">
              <Link href={`${basePath}/${s.id}`} className="sf-fg-card-link">
                <div className="sf-fg-cover sf-sp-cover">
                  {s.bannerImageUrl || s.logoUrl ? (
                    <img src={(s.bannerImageUrl || s.logoUrl) as string} alt="" loading="lazy" />
                  ) : (
                    <span aria-hidden="true">{(s.name || '?').charAt(0)}</span>
                  )}
                  {s.type && <span className="sf-badge sf-sp-type">{s.type}</span>}
                </div>
                {s.companyName && s.companyName !== s.name && <p className="sf-xsmall sf-muted sf-sp-company">{s.companyName}</p>}
                <h3 className={cn('title', 'sf-fg-card-title')}>{s.name}</h3>
                {s.tagline && <p className="sf-fg-card-text sf-muted">{s.tagline}</p>}
              </Link>
              <div className="sf-sp-card-foot">
                <SponsorContactLinks sponsor={s} />
                <Link href={`${basePath}/${s.id}`} className="sf-button sf-sp-more">View sponsor details</Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className={cn('card', 'sf-fg-empty')}>
          <p className="sf-strong">{query.trim() ? 'No sponsors match your search.' : 'No sponsors yet.'}</p>
          <p className="sf-small sf-muted">
            {query.trim() ? 'Try a different search.' : 'Contact us to learn about sponsorship opportunities.'}
          </p>
        </div>
      )}

      {filtered.length > pageSize && (
        <nav className="sf-fg-pager" aria-label="Sponsor pages">
          <button type="button" className="sf-button" onClick={() => goTo(current - 1)} disabled={current === 0}>Previous</button>
          <span className="sf-small">Page {current + 1} of {pages} · {filtered.length} sponsors</span>
          <button type="button" className="sf-button" onClick={() => goTo(current + 1)} disabled={current + 1 >= pages}>Next</button>
        </nav>
      )}
    </div>
  );
}
