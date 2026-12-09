import 'server-only';
import { auth } from '@clerk/nextjs/server';
import type { EventCompetitionsAdapter } from '@adwiise/site-features/event-competitions';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import {
  fetchMyParticipantsServer,
  fetchMyRegistrationsForEventServer,
  fetchPublicCompetitionByIdServer,
  fetchPublicCompetitionDaysServer,
  fetchPublicCompetitionsServer,
  fetchPublicCompetitionSettingsServer,
  fetchPublicContentBlocksServer,
  fetchPublishedResultsServer,
} from '@/app/events/[id]/competitions/ApiServerActions';
import {
  competitionCheckEligibilityAction,
  competitionCreateBulkRegistrationsAction,
  competitionCreateParticipantAction,
  competitionCreateRegistrationAction,
  competitionCreateTeamRegistrationAction,
  competitionPatchParticipantAction,
} from './competitionsActions';

async function loadEventTitle(eventId: string): Promise<string> {
  try {
    const res = await fetchWithJwtRetry(`${getApiBaseUrl()}/api/event-details/${eventId}`, {
      cache: 'no-store',
    });
    if (!res.ok) return 'Event';
    const event = await res.json();
    return event?.title || 'Event';
  } catch {
    return 'Event';
  }
}

/** Connects shared event-competitions (@adwiise/site-features) to this site's JWT/Clerk backend. */
export const competitionsAdapter: EventCompetitionsAdapter = {
  loadSettings: fetchPublicCompetitionSettingsServer,
  loadDays: fetchPublicCompetitionDaysServer,
  loadCompetitions: fetchPublicCompetitionsServer,
  loadCompetitionById: fetchPublicCompetitionByIdServer,
  loadPublishedResults: fetchPublishedResultsServer,
  loadContentBlocks: fetchPublicContentBlocksServer,
  loadEventTitle,
  loadMyParticipants: fetchMyParticipantsServer,
  loadMyRegistrations: fetchMyRegistrationsForEventServer,
  getClerkUserId: async () => {
    const { userId } = await auth();
    return userId ?? null;
  },
  isSignInAvailable: () =>
    !!(
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
      process.env.AMPLIFY_NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
    ),
  registerActions: {
    createParticipant: competitionCreateParticipantAction,
    patchParticipant: competitionPatchParticipantAction,
    createRegistration: competitionCreateRegistrationAction,
    createBulkRegistrations: competitionCreateBulkRegistrationsAction,
    createTeamRegistration: competitionCreateTeamRegistrationAction,
    checkEligibility: competitionCheckEligibilityAction,
  },
};
