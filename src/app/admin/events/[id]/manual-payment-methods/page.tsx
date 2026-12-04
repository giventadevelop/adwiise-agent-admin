import { fetchEventDetailsServer } from '@/app/admin/ApiServerActions';
import type { EventManualPaymentMethodDTO } from '@/types';
import { fetchEventManualPaymentMethodsServer } from './ApiServerActions';
import EventManualPaymentMethodsClient from './EventManualPaymentMethodsClient';

export const dynamic = 'force-dynamic';

export default async function EventManualPaymentMethodsPage({
  params,
}: {
  params: { id: string } | Promise<{ id: string }>;
}) {
  const { id } = await params;
  const eventId = Number(id);
  const event = Number.isFinite(eventId) && eventId > 0 ? await fetchEventDetailsServer(eventId).catch(() => null) : null;

  let initialMethods: EventManualPaymentMethodDTO[] = [];
  let loadError: string | null = null;
  if (event) {
    try {
      initialMethods = await fetchEventManualPaymentMethodsServer(eventId, event.tenantId);
    } catch (err) {
      loadError = err instanceof Error ? err.message : 'Failed to load manual payment methods.';
    }
  }

  return (
    <EventManualPaymentMethodsClient
      eventId={eventId}
      event={event}
      initialMethods={initialMethods}
      loadError={loadError}
    />
  );
}
