'use client';

import Image from 'next/image';
import { formatInTimeZone } from 'date-fns-tz';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import type { SfRegistrationEvent } from './types';

function formatTime(time?: string | null): string {
  if (!time) return '';
  if (/AM|PM/i.test(time)) return time;
  const [h, m] = time.split(':');
  let hour = parseInt(h, 10);
  if (Number.isNaN(hour)) return time;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${hour}:${m} ${ampm}`;
}

function formatDate(date?: string | null, tz?: string | null): string {
  if (!date) return '';
  try {
    return formatInTimeZone(new Date(`${date}T12:00:00Z`), tz || 'America/New_York', 'EEEE, MMMM d, yyyy');
  } catch {
    return date;
  }
}

/** Flyer plus a short table of the event's title, date, time and place. */
export default function EventSummary({ event, flyerUrl }: { event: SfRegistrationEvent; flyerUrl?: string | null }) {
  const { cn, components } = useSiteFeaturesUI();
  const { LocationDisplay } = components;
  const time = [formatTime(event.startTime), formatTime(event.endTime)].filter(Boolean).join(' - ');
  return (
    <aside className="sf-reg-summary" data-sf-part="event-summary">
      {flyerUrl && (
        <div className="sf-reg-flyer">
          <Image src={flyerUrl} alt={event.title} width={640} height={400} className="sf-reg-flyer-img" />
        </div>
      )}
      <div className={cn('section')}>
        <h2 className={cn('sectionHeading')}>{event.title}</h2>
        <dl className="sf-reg-facts">
          {event.startDate && (
            <div>
              <dt>Date</dt>
              <dd>{formatDate(event.startDate, event.timezone)}</dd>
            </div>
          )}
          {time && (
            <div>
              <dt>Time</dt>
              <dd>{time}</dd>
            </div>
          )}
          {event.location && (
            <div>
              <dt>Location</dt>
              <dd>
                <LocationDisplay location={event.location} />
              </dd>
            </div>
          )}
        </dl>
        {event.description && <p className="sf-muted sf-small sf-pre">{event.description}</p>}
      </div>
    </aside>
  );
}
