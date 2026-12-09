'use client';

import React from 'react';
import type { SfEventCompetitionContentBlock } from './types';
import { filterRulesPageBlocks, hasResultsPodiumBlock } from './rules';

export interface RulesContentProps {
  blocks: SfEventCompetitionContentBlock[];
  /** When podium-only (or empty rules), link visitors to winners. */
  winnersHref?: string;
  LinkComponent?: React.ElementType;
}

export default function RulesContent({
  blocks,
  winnersHref,
  LinkComponent = 'a',
}: RulesContentProps) {
  const Link = LinkComponent;
  const rulesBlocks = filterRulesPageBlocks(blocks);
  const podiumOnly = rulesBlocks.length === 0 && hasResultsPodiumBlock(blocks);

  if (rulesBlocks.length === 0) {
    return (
      <div className="sf-competition-card sf-competition-rules-empty">
        <p className="sf-muted">
          {podiumOnly
            ? 'Official placements are published under View results — not on this page.'
            : 'No rules or info have been published yet.'}
        </p>
        {winnersHref && podiumOnly ? (
          <p className="sf-competition-rules-empty-cta">
            <Link href={winnersHref} className="sf-competition-inline-link">
              View results
            </Link>
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="sf-competition-rules-list">
      {rulesBlocks.map((b) => (
        <article key={b.id ?? `${b.blockType}-${b.sortOrder}`} className="sf-competition-card">
          {b.title ? <h2 className="sf-competition-rules-title">{b.title}</h2> : null}
          <div className="sf-competition-rules-body whitespace-pre-wrap">{b.bodyMarkdown}</div>
        </article>
      ))}
      {hasResultsPodiumBlock(blocks) && winnersHref ? (
        <p className="sf-muted sf-competition-rules-podium-hint">
          Looking for placements?{' '}
          <Link href={winnersHref} className="sf-competition-inline-link">
            View results
          </Link>
        </p>
      ) : null}
    </div>
  );
}
