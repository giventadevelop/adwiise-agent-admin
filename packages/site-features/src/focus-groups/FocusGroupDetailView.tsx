'use client';

import Link from 'next/link';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import FocusGroupJoinLeave from './FocusGroupJoinLeave';
import FocusGroupInterestForm from './FocusGroupInterestForm';
import { formatEventWhen } from './format';
import type { SfActionResult, SfFocusGroupDetail, SfFocusGroupInterestInput, SfInterestResult } from './types';

export interface FocusGroupDetailViewProps {
  detail: SfFocusGroupDetail;
  slug: string;
  join: (focusGroupId: number) => Promise<SfActionResult>;
  leave: (focusGroupId: number) => Promise<SfActionResult>;
  submitInterest: (input: SfFocusGroupInterestInput) => Promise<SfInterestResult>;
  basePath?: string;
  eventsBasePath?: string;
  signInPath?: string;
  signUpPath?: string;
}

export default function FocusGroupDetailView(props: FocusGroupDetailViewProps) {
  const { detail, slug, basePath = '/focus-groups', eventsBasePath = '/events' } = props;
  const { cn } = useSiteFeaturesUI();
  const { group, viewer, extras } = detail;
  const name = group.name || 'Focus Group';
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

  return (
    <div className={cn('root', 'sf-fg sf-fg-detail')} data-sf-part="focus-group-detail">
      {detail.coverUrl && (
        <figure className={cn('flyer', 'sf-fg-hero')}>
          <img src={detail.coverUrl} alt={`${name} cover`} className="sf-flyer-img" />
        </figure>
      )}

      <section className={cn('card', 'sf-fg-intro')} data-sf-part="focus-group-intro">
        <h1 className={cn('title')}>{name}</h1>
        <p className="sf-small sf-muted">{plural(detail.memberCount, 'member')}</p>
        <p className="sf-pre sf-fg-description">{detail.description || 'Details coming soon.'}</p>
        <FocusGroupJoinLeave
          focusGroupId={group.id}
          groupName={name}
          signedIn={viewer.signedIn}
          isActiveMember={viewer.isActiveMember}
          isPending={viewer.isPending}
          join={props.join}
          leave={props.leave}
          redirectUrl={`${basePath}/${slug}`}
          signInPath={props.signInPath}
          signUpPath={props.signUpPath}
        />
        {!viewer.signedIn && <FocusGroupInterestForm focusGroupId={group.id} groupName={name} submit={props.submitInterest} />}
      </section>

      {extras.announcements?.trim() && (
        <section className={cn('section')} data-sf-part="focus-group-announcements">
          <h2 className={cn('sectionHeading')}>Announcements</h2>
          <p className="sf-pre">{extras.announcements}</p>
        </section>
      )}

      {extras.meetingSchedule?.trim() && (
        <section className={cn('section')} data-sf-part="focus-group-schedule">
          <h2 className={cn('sectionHeading')}>Meeting schedule</h2>
          <p className="sf-pre">{extras.meetingSchedule}</p>
        </section>
      )}

      <section className={cn('section')} data-sf-part="focus-group-organisers">
        <h2 className={cn('sectionHeading')}>Contact organisers</h2>
        {detail.organisers.length > 0 ? (
          <ul className="sf-fg-people-list" role="list">
            {detail.organisers.map((p) => (
              <li key={p.key}>
                <span className="sf-strong">{p.displayName}</span>
                {p.role && <span className="sf-badge">{p.role}</span>}
                {p.email && <a href={`mailto:${p.email}`} className="sf-fg-email">{p.email}</a>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="sf-small sf-muted">Organisers have not been listed yet. Join the group or check back later.</p>
        )}
      </section>

      <section className={cn('section')} data-sf-part="focus-group-events">
        <h2 className={cn('sectionHeading')}>Upcoming events</h2>
        {detail.events.length > 0 ? (
          <ul className="sf-fg-event-grid" role="list">
            {detail.events.filter((e) => e.id != null).map((e) => (
              <li key={e.id!}>
                <Link href={`${eventsBasePath}/${e.id}`} className={cn('card', 'sf-fg-event-card')} aria-label={e.title ? `View event ${e.title}` : 'View event'}>
                  <span className="sf-xsmall sf-fg-when">{formatEventWhen(e)}</span>
                  <span className="sf-fg-event-title">{e.title}</span>
                  {(e.caption || e.description) && <span className="sf-small sf-muted sf-fg-clamp">{e.caption || e.description}</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sf-small sf-muted">No upcoming events linked to this focus group yet.</p>
        )}
      </section>

      <section className={cn('section')} data-sf-part="focus-group-members">
        <h2 className={cn('sectionHeading')}>Members</h2>
        <p className="sf-small sf-muted">
          {plural(detail.memberCount, 'member')}
          {!detail.showMemberGallery && detail.memberCount > 0 && ' · The member list is private; join the group to see names and photos.'}
        </p>
        {detail.showMemberGallery && detail.members.length > 0 && (
          <ul className="sf-fg-members" role="list">
            {detail.members.map((m) => (
              <li key={m.key}>
                <span className="sf-fg-avatar">{m.imageUrl ? <img src={m.imageUrl} alt="" loading="lazy" /> : m.displayName.charAt(0).toUpperCase()}</span>
                <span className="sf-xsmall sf-strong sf-fg-member-name">{m.displayName}</span>
                {m.role && m.role !== 'MEMBER' && <span className="sf-xsmall sf-muted">{m.role}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cn('section')} data-sf-part="focus-group-gallery">
        <h2 className={cn('sectionHeading')}>Gallery</h2>
        {detail.gallery.length > 0 ? (
          <ul className="sf-fg-gallery" role="list">
            {detail.gallery.map((g) => (
              <li key={g.key} className="sf-fg-gallery-item">
                <img src={g.fileUrl} alt={g.altText || g.title || `${name} gallery image`} loading="lazy" />
                {g.title && <span className="sf-xsmall sf-strong">{g.title}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="sf-small sf-muted">No gallery images yet.</p>
        )}
      </section>
    </div>
  );
}
