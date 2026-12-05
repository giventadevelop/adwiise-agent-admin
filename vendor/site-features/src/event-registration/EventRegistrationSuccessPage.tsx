import { unstable_noStore } from 'next/cache';
import StatusPanel from '../manual-checkout/StatusPanel';
import EventRegistrationSuccessView from './EventRegistrationSuccessView';
import type { SfRegistrationEvent, SfRegistrationRecord } from './types';

export interface EventRegistrationSuccessAdapter {
  loadEvent: (eventId: string) => Promise<{ status: number; event?: SfRegistrationEvent | null }>;
  loadFlyerUrl?: (eventId: string) => Promise<string | null>;
  /** Server side: the attendee with guests and attachment names, or null. */
  loadRegistration: (attendeeId: string) => Promise<SfRegistrationRecord | null>;
}

export interface EventRegistrationSuccessPageProps {
  params: Promise<{ id: string }> | { id: string };
  searchParams: Promise<{ attendeeId?: string }> | { attendeeId?: string };
  adapter: EventRegistrationSuccessAdapter;
  options?: { eventsBasePath?: string };
}

/** /events/[id]/register/success, shared by every satellite. */
export default async function EventRegistrationSuccessPage({ params, searchParams, adapter, options }: EventRegistrationSuccessPageProps) {
  unstable_noStore();
  const { id } = await params;
  const { attendeeId } = await searchParams;
  const base = options?.eventsBasePath ?? '/events';

  const { event } = await adapter.loadEvent(id).catch(() => ({ status: 500, event: null }));
  if (!event) {
    return (
      <StatusPanel
        tone="neutral"
        title="Event Not Found"
        message="Event not found. Please check the event link."
        actions={[{ href: base, label: 'View All Events', variant: 'primary' }]}
      />
    );
  }

  const [flyerUrl, record] = await Promise.all([
    adapter.loadFlyerUrl ? adapter.loadFlyerUrl(id).catch(() => null) : Promise.resolve(null),
    attendeeId && /^\d+$/.test(attendeeId)
      ? adapter.loadRegistration(attendeeId).catch(() => null)
      : Promise.resolve(null),
  ]);

  return <EventRegistrationSuccessView event={event} eventId={Number(id)} flyerUrl={flyerUrl} record={record} eventsBasePath={base} />;
}
