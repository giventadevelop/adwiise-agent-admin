'use client';

import Link from 'next/link';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import EventSummary from './EventSummary';
import { statusBadge } from './rules';
import type { SfRegistrationEvent, SfRegistrationRecord } from './types';

export default function EventRegistrationSuccessView({
  event,
  eventId,
  flyerUrl,
  record,
  eventsBasePath,
}: {
  event: SfRegistrationEvent;
  eventId: number;
  flyerUrl?: string | null;
  record: SfRegistrationRecord | null;
  eventsBasePath: string;
}) {
  const { cn } = useSiteFeaturesUI();
  const a = record?.attendee;
  const badge = statusBadge(a?.registrationStatus);
  const name = [a?.firstName, a?.lastName].filter(Boolean).join(' ');

  return (
    <div className={cn('root', 'sf-event-registration')} data-sf-feature="event-registration-success">
      <div className="sf-container">
        <div className="sf-reg-layout">
          <EventSummary event={event} flyerUrl={flyerUrl} />
          <div className={cn('card', 'sf-card--page')}>
            <div className="sf-reg-done">
              <svg className="sf-status-icon sf-text-good" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h1 className={cn('title')}>{badge.tone === 'warn' ? 'Registration received' : "You're registered!"}</h1>
              <p className="sf-muted">
                {badge.tone === 'warn'
                  ? 'Thank you. The organizers will review your registration and confirm it.'
                  : `Thank you for registering for ${event.title}.`}
              </p>
            </div>

            {a && (
              <div className="sf-stack">
                <section className={cn('section')} data-sf-part="attendee">
                  <div className="sf-reg-guests-head">
                    <h2 className={cn('sectionHeading')}>Your registration</h2>
                    <span className={`sf-badge is-${badge.tone}`}>{badge.label}</span>
                  </div>
                  <dl className="sf-reg-facts">
                    {name && (<div><dt>Name</dt><dd>{name}</dd></div>)}
                    {a.email && (<div><dt>Email</dt><dd>{a.email}</dd></div>)}
                    {a.phone && (<div><dt>Phone</dt><dd>{a.phone}</dd></div>)}
                    {a.notes && (<div><dt>Notes</dt><dd className="sf-pre">{a.notes}</dd></div>)}
                  </dl>
                </section>

                {record && record.guests.length > 0 && (
                  <section className={cn('section')} data-sf-part="guests">
                    <h2 className={cn('sectionHeading')}>Guests ({record.guests.length})</h2>
                    <ul className="sf-file-list">
                      {record.guests.map((g, i) => (
                        <li key={g.id ?? i}>
                          <span className="sf-strong">{[g.firstName, g.lastName].filter(Boolean).join(' ')}</span>
                          {g.ageGroup && <span className="sf-muted sf-small">{g.ageGroup}</span>}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {record && record.attachments.length > 0 && (
                  <section className={cn('section')} data-sf-part="attachments">
                    <h2 className={cn('sectionHeading')}>Attachments</h2>
                    <ul className="sf-file-list">
                      {record.attachments.map((f, i) => (
                        <li key={f.id ?? i}>
                          <span className="sf-file-name">{f.originalFileName || f.fileName || f.title || 'Attachment'}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            <div className="sf-reg-links">
              <Link href={`${eventsBasePath}/${eventId}`} className="sf-button sf-button--primary">Back to event</Link>
              <Link href={eventsBasePath} className="sf-button sf-button--secondary">All events</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
