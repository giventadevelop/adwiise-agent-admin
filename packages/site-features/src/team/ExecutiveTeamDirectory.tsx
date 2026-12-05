'use client';

import { useEffect, useRef, useState } from 'react';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import { memberName, memberRole, parseExpertise } from './data';
import type { SfTeamMember } from './types';

export interface ExecutiveTeamDirectoryProps {
  members: SfTeamMember[];
  heading?: string;
  intro?: string;
  pageSize?: number;
  /** Shown when a member has no photo or it fails to load. */
  placeholderImage?: string;
}

const BIO_PREVIEW = 160;

function Avatar({ member, placeholder, className }: { member: SfTeamMember; placeholder?: string; className: string }) {
  const [failed, setFailed] = useState(false);
  const src = !failed && member.profileImageUrl ? member.profileImageUrl : placeholder;
  return (
    <span className={className}>
      {src ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : <span aria-hidden="true">{memberName(member).charAt(0) || '?'}</span>}
    </span>
  );
}

/** Executive committee: cards with photo, role and bio, and a profile dialog. */
export default function ExecutiveTeamDirectory({ members, heading = 'Executive committee', intro, pageSize = 20, placeholderImage }: ExecutiveTeamDirectoryProps) {
  const { cn } = useSiteFeaturesUI();
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<SfTeamMember | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pages = Math.max(1, Math.ceil(members.length / pageSize));
  const shown = members.slice(page * pageSize, (page + 1) * pageSize);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <div className={cn('root', 'sf-team')} data-sf-part="executive-team">
      <div className="sf-team-head">
        <h2 className={cn('title')}>{heading}</h2>
        {intro && <p className="sf-muted">{intro}</p>}
      </div>

      {members.length === 0 ? (
        <div className={cn('card', 'sf-fg-empty')}>
          <p className="sf-strong">Team members information is temporarily unavailable.</p>
          <p className="sf-small sf-muted">Please check back later.</p>
        </div>
      ) : (
        <ul className="sf-team-grid" role="list">
          {shown.map((m, i) => {
            const bio = m.bio?.trim() || '';
            const skills = parseExpertise(m.expertise).slice(0, 4);
            return (
              <li key={m.id ?? i} className={cn('card', 'sf-team-card')} data-sf-part="team-member">
                <Avatar member={m} placeholder={placeholderImage} className="sf-team-photo" />
                <h3 className="sf-team-name">{memberName(m)}</h3>
                {memberRole(m) && <p className="sf-team-role">{memberRole(m)}</p>}
                {bio && <p className="sf-small sf-muted sf-team-bio">{bio.length <= BIO_PREVIEW ? bio : `${bio.slice(0, BIO_PREVIEW).trim()}…`}</p>}
                {skills.length > 0 && (
                  <ul className="sf-team-tags" role="list">
                    {skills.map((s) => <li key={s} className="sf-badge">{s}</li>)}
                  </ul>
                )}
                <button type="button" className="sf-button sf-team-more" onClick={() => setOpen(m)}>View profile</button>
              </li>
            );
          })}
        </ul>
      )}

      {members.length > pageSize && (
        <nav className="sf-fg-pager" aria-label="Team pages">
          <button type="button" className="sf-button" onClick={() => setPage((p) => p - 1)} disabled={page === 0}>Previous</button>
          <span className="sf-small">Page {page + 1} of {pages} · {members.length} members</span>
          <button type="button" className="sf-button" onClick={() => setPage((p) => p + 1)} disabled={page + 1 >= pages}>Next</button>
        </nav>
      )}

      <dialog ref={dialogRef} className={cn('card', 'sf-team-dialog')} onClose={() => setOpen(null)} aria-label={open ? memberName(open) : 'Profile'}>
        {open && (
          <div className="sf-stack">
            <div className="sf-team-dialog-head">
              <Avatar member={open} placeholder={placeholderImage} className="sf-team-photo sf-team-photo--lg" />
              <div>
                <h3 className={cn('title')}>{memberName(open)}</h3>
                {memberRole(open) && <p className="sf-team-role">{memberRole(open)}</p>}
                {open.title && open.designation && <p className="sf-small sf-muted">{open.title}</p>}
              </div>
              <button type="button" className="sf-team-close" onClick={() => setOpen(null)} aria-label="Close">×</button>
            </div>
            {open.bio && (
              <section>
                <h4 className="sf-subheading">About</h4>
                <p className="sf-pre">{open.bio}</p>
              </section>
            )}
            {parseExpertise(open.expertise).length > 0 && (
              <section>
                <h4 className="sf-subheading">Expertise</h4>
                <ul className="sf-team-tags" role="list">
                  {parseExpertise(open.expertise).map((s) => <li key={s} className="sf-badge">{s}</li>)}
                </ul>
              </section>
            )}
            {(open.email || open.linkedinUrl || open.twitterUrl || open.websiteUrl) && (
              <section>
                <h4 className="sf-subheading">Contact</h4>
                <ul className="sf-team-links" role="list">
                  {open.email && <li><a href={`mailto:${open.email}`}>{open.email}</a></li>}
                  {open.linkedinUrl && <li><a href={open.linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn</a></li>}
                  {open.twitterUrl && <li><a href={open.twitterUrl} target="_blank" rel="noopener noreferrer">X / Twitter</a></li>}
                  {open.websiteUrl && <li><a href={open.websiteUrl} target="_blank" rel="noopener noreferrer">Website</a></li>}
                </ul>
              </section>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
