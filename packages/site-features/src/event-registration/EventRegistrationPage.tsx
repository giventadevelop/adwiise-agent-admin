import { redirect } from 'next/navigation';
import { unstable_noStore } from 'next/cache';
import StatusPanel from '../manual-checkout/StatusPanel';
import EventRegistrationForm, { type EventRegistrationOptions } from './EventRegistrationForm';
import { externalRegistrationUrl } from './rules';
import type { SfRegisterResult, SfRegistrationEvent, SfRegistrationInput, SfRegistrationPrefill } from './types';

export interface EventRegistrationAdapter {
  /** Server side: the event, with the HTTP status of the lookup. */
  loadEvent: (eventId: string) => Promise<{ status: number; event?: SfRegistrationEvent | null }>;
  /** Server side: flyer or hero image for the summary panel. */
  loadFlyerUrl?: (eventId: string) => Promise<string | null>;
  /** Server side: the signed-in visitor's details, or null for a guest. */
  loadPrefill?: () => Promise<SfRegistrationPrefill | null>;
  /** A 'use server' action: saves the attendee and guests; the site adds its tenant. */
  register: (input: SfRegistrationInput) => Promise<SfRegisterResult>;
  /** A 'use server' action: uploads one attachment (fields: file, attendeeId, eventId). */
  uploadAttachment?: (form: FormData) => Promise<{ ok: boolean; error?: string }>;
}

export interface EventRegistrationPageProps {
  params: Promise<{ id: string }> | { id: string };
  adapter: EventRegistrationAdapter;
  options?: EventRegistrationOptions;
}

function isRedirectError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'digest' in error &&
    String((error as { digest?: unknown }).digest).startsWith('NEXT_REDIRECT');
}

/** /events/[id]/register, shared by every satellite. */
export default async function EventRegistrationPage({ params, adapter, options }: EventRegistrationPageProps) {
  unstable_noStore();
  const { id } = await params;
  const base = options?.eventsBasePath ?? '/events';

  try {
    const { status, event } = await adapter.loadEvent(id);
    if (status === 404 || (!event && status >= 200 && status < 300)) {
      return (
        <StatusPanel
          tone="neutral"
          title="Event Not Found"
          message="We couldn't find the event you're looking for. It may have been removed or the link may be incorrect."
          actions={[
            { href: base, label: 'Browse All Events', variant: 'primary' },
            { href: '/', label: 'Return to Home' },
          ]}
        />
      );
    }
    if (!event || status < 200 || status >= 300) throw new Error(`Failed to fetch event: ${status}`);

    const external = externalRegistrationUrl(event);
    if (external) redirect(external);

    const [flyerUrl, prefill] = await Promise.all([
      adapter.loadFlyerUrl ? adapter.loadFlyerUrl(id).catch(() => null) : Promise.resolve(null),
      adapter.loadPrefill ? adapter.loadPrefill().catch(() => null) : Promise.resolve(null),
    ]);

    return (
      <EventRegistrationForm
        event={event}
        eventId={Number(id)}
        flyerUrl={flyerUrl}
        prefill={prefill}
        register={adapter.register}
        uploadAttachment={adapter.uploadAttachment}
        options={options}
      />
    );
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error('[sf/event-registration] Error loading the registration page:', error);
    return (
      <StatusPanel
        tone="error"
        title="Unable to Load Registration"
        message="We're having trouble loading this registration page. This might be a temporary issue."
        hint="If the problem persists, please contact the organizers or try again later."
        actions={[
          { href: `${base}/${id}/register`, label: 'Try Again', variant: 'primary' },
          { href: `${base}/${id}`, label: 'Return to Event' },
          { href: base, label: 'Browse All Events', variant: 'quiet' },
        ]}
      />
    );
  }
}
