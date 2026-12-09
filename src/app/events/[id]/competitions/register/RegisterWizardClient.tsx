'use client';

import {
  RegistrationWizard,
  type EventCompetitionDayDTO,
  type EventCompetitionDTO,
  type EventCompetitionParticipantDTO,
  type EventCompetitionSettingsDTO,
  type EventCompetitionsRegisterActions,
  type RegistrationCartCheckoutProps,
} from '@adwiise/site-features/event-competitions';
import CompetitionStripeCheckout from '@/components/competitions/CompetitionStripeCheckout';

interface Props {
  eventId: string;
  settings: EventCompetitionSettingsDTO;
  competitions: EventCompetitionDTO[];
  days: EventCompetitionDayDTO[];
  clerkUserId: string;
  existingParticipants: EventCompetitionParticipantDTO[];
  userEmail?: string;
  preselectedCompetitionId?: number;
  initialStep?: string;
  actions: EventCompetitionsRegisterActions;
}

function renderCheckout(props: RegistrationCartCheckoutProps) {
  return (
    <CompetitionStripeCheckout
      eventId={props.eventId}
      registrationIds={props.registrationIds}
      email={props.email}
      amountCents={props.amountCents}
      returnUrl={props.returnUrl}
      enabled
    />
  );
}

export default function RegisterWizardClient(props: Props) {
  return <RegistrationWizard {...props} renderCheckout={renderCheckout} />;
}
