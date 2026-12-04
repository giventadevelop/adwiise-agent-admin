import type { EventDetailsDTO } from '@/types';

/**
 * True when buyers can pay this event offline (Zelle, Venmo, Cash App, cash, check):
 * payment flow Manual only, or Hybrid with manual payments turned on.
 */
export function isManualPaymentEvent(
  event?: Pick<EventDetailsDTO, 'paymentFlowMode' | 'manualPaymentEnabled'> | null,
): boolean {
  if (!event) return false;
  return (
    event.paymentFlowMode === 'MANUAL_ONLY' ||
    (event.paymentFlowMode === 'HYBRID' && event.manualPaymentEnabled === true)
  );
}

/** Admin page where an event's accepted manual payment methods and pay-to details are set. */
export function manualPaymentMethodsPath(eventId: string | number): string {
  return `/admin/events/${eventId}/manual-payment-methods`;
}
