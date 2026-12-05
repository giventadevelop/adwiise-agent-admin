import { redirect } from 'next/navigation';
import type { SfEventDetails } from '../types';

/**
 * True when an event takes manual payments only (Zelle, Venmo, Cash App, cash, check).
 * Sites redirect their card checkout to the manual checkout for these events, so a buyer
 * never sees card or wallet payment options for them, whichever link they followed.
 */
export function isManualOnlyEvent(event?: Pick<SfEventDetails, 'paymentFlowMode'> | null): boolean {
  return event?.paymentFlowMode === 'MANUAL_ONLY';
}

/** Path of the shared manual checkout for an event. */
export function manualCheckoutPath(eventId: string | number, eventsBasePath = '/events'): string {
  return `${eventsBasePath}/${eventId}/manual-checkout`;
}

/**
 * Server helper for a site's card-checkout routes (tickets, checkout): when the event is
 * manual-only, redirect to the shared manual checkout before any card or wallet UI renders.
 * Use it from a server layout or page. A failed event lookup is ignored so the route's
 * own error handling still runs.
 */
export async function redirectIfManualOnly(
  eventId: string,
  loadEvent: (eventId: string) => Promise<{ event?: Pick<SfEventDetails, 'paymentFlowMode'> | null }>,
  eventsBasePath = '/events',
): Promise<void> {
  let manualOnly = false;
  try {
    const { event } = await loadEvent(eventId);
    manualOnly = isManualOnlyEvent(event);
  } catch {
    manualOnly = false;
  }
  if (manualOnly) {
    redirect(manualCheckoutPath(eventId, eventsBasePath));
  }
}
