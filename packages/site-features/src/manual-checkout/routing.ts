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
