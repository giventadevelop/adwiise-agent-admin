'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import { matchesSearch } from '../core/search';
import { formatEventWhen } from './format';
import type { SfFocusGroupCard } from './types';

export interface FocusGroupsDirectoryProps {
  groups: SfFocusGroupCard[];
  basePath?: string;
  eventsBasePath?: string;
  pageSize?: number;
}

/** Searchable, paged grid of focus groups with each group's next events. */
export default function FocusGroupsDirectory({ groups, basePath = '/focus-groups', eventsBasePath = '/events', pageSize = 20 }: FocusGroupsDirectoryProps) {
  const { cn } = useSiteFeaturesUI();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const filtered = useMemo(
    () => groups.filter((g) => matchesSearch([g.searchText, g.name, g.slug, g.description, g.id], query)),
    [groups, query],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const shown = filtered.slice(current * pageSize, (current + 1) * pageSize);
  const groupHref = (g: SfFocusGroupCard) => `${basePath}/${encodeURIComponent(g.slug || String(g.id))}`;

  return (
    <div className={cn('root', 'sf-fg')} data-sf-part="focus-groups">
      <div className="sf-fg-search">
        <label htmlFor="sf-fg-search" className="sf-visually-hidden">Search focus groups</label>
        <input
          id="sf-fg-search"
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); }}
          placeholder="Search focus groups"
          className={cn('input')}
          autoComplete="off"
        />
        {query.trim() && (
          <p className="sf-small sf-muted">Showing {filtered.length} of {groups.length} group{groups.length === 1 ? '' : 's'}</p>
        )}
      </div>

      {shown.length > 0 ? (
        <ul className="sf-fg-grid" role="list">
          {shown.map((g) => (
            <li key={g.id} className={cn('card', 'sf-fg-card')} data-sf-part="focus-group-card">
              <Link href={groupHref(g)} className="sf-fg-card-link">
                <div className="sf-fg-cover">
                  {g.coverImageUrl ? <img src={g.coverImageUrl} alt="" loading="lazy" /> : <span aria-hidden="true">{(g.name || '?').charAt(0)}</span>}
                </div>
                <h3 className={cn('title', 'sf-fg-card-title')}>{g.name}</h3>
                <p className="sf-fg-card-text sf-muted">{g.description || 'No description provided.'}</p>
              </Link>
              <div className="sf-fg-card-events">
                <h4 className="sf-fg-events-heading">Upcoming events</h4>
                {g.events.length > 0 ? (
                  <ul role="list">
                    {g.events.slice(0, 3).map((e) => (
                      <li key={e.id ?? e.title ?? ''}>
                        <Link href={`${eventsBasePath}/${e.id}`} className="sf-fg-event-link">
                          <span className="sf-xsmall sf-muted">{formatEventWhen(e)}</span>
                          <span className="sf-fg-event-title">{e.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="sf-xsmall sf-muted">No upcoming events</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className={cn('card', 'sf-fg-empty')}>
          <p className="sf-strong">{query.trim() ? 'No focus groups match your search.' : 'No focus groups yet.'}</p>
          {query.trim() && <p className="sf-small sf-muted">Try a different search.</p>}
        </div>
      )}

      {filtered.length > pageSize && (
        <nav className="sf-fg-pager" aria-label="Focus group pages">
          <button type="button" className="sf-button" onClick={() => setPage(current - 1)} disabled={current === 0}>Previous</button>
          <span className="sf-small">Page {current + 1} of {pages} · {filtered.length} groups</span>
          <button type="button" className="sf-button" onClick={() => setPage(current + 1)} disabled={current + 1 >= pages}>Next</button>
        </nav>
      )}
    </div>
  );
}
