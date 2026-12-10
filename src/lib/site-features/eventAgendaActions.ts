'use server';

import { loadEventAgenda } from '@adwiise/site-features/event-agenda';
import type { SfEventAgenda } from '@adwiise/site-features/event-agenda';
import { sfBackend } from './backend';

/** Hub wrapper: loads published agenda items + flyer for an event via the shared package. */
export async function loadEventAgendaAction(eventId: number): Promise<SfEventAgenda> {
  return loadEventAgenda(sfBackend(), eventId);
}
