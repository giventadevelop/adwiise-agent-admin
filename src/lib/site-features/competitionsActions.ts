'use server';

import {
  checkEligibilityServer,
  createBulkRegistrationsServer,
  createParticipantServer,
  createRegistrationServer,
  createTeamRegistrationServer,
  patchParticipantServer,
} from '@/app/events/[id]/competitions/ApiServerActions';
import type { EventCompetitionParticipantDTO } from '@/types';

export async function competitionCreateParticipantAction(payload: Record<string, unknown>) {
  return createParticipantServer(
    payload as Omit<EventCompetitionParticipantDTO, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>
  );
}

export async function competitionPatchParticipantAction(
  id: number,
  payload: Record<string, unknown>
) {
  return patchParticipantServer(id, payload as Partial<EventCompetitionParticipantDTO>);
}

export async function competitionCreateRegistrationAction(
  eventId: string,
  payload: Record<string, unknown>
) {
  return createRegistrationServer(
    eventId,
    payload as {
      competitionId: number;
      participantProfileId: number;
      feeAmount: number;
      effectiveCategory?: string;
    }
  );
}

export async function competitionCreateBulkRegistrationsAction(
  eventId: string,
  payloads: Record<string, unknown>[]
) {
  return createBulkRegistrationsServer(
    eventId,
    payloads as Array<{
      competitionId: number;
      participantProfileId: number;
      feeAmount: number;
      effectiveCategory?: string;
    }>
  );
}

export async function competitionCreateTeamRegistrationAction(
  eventId: string,
  payload: Record<string, unknown>
) {
  return createTeamRegistrationServer(
    eventId,
    payload as {
      competitionId: number;
      captainParticipantId: number;
      memberParticipantIds: number[];
      feeAmount: number;
      teamName: string;
      teamDisplayName?: string;
      effectiveCategory?: string;
    }
  );
}

export async function competitionCheckEligibilityAction(
  competitionId: number,
  participantProfileId: number
) {
  return checkEligibilityServer(competitionId, participantProfileId);
}
