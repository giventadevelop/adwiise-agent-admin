/** Shared competition DTOs for @adwiise/site-features (no hub imports). */

export type SfCompetitionAudienceMode = 'PUBLIC' | 'MEMBERS_ONLY' | 'INVITE_ONLY' | string;
export type CompetitionAudienceMode = SfCompetitionAudienceMode;
export type SfCompetitionRegistrationMode = string;
export type SfCompetitionResultsDisplayMode = string;
export type SfCompetitionType = 'INDIVIDUAL' | 'GROUP' | string;
export type SfCompetitionEligibleAudience =
  | 'OPEN'
  | 'YOUTH_ONLY'
  | 'ADULT_ONLY'
  | 'MEMBERS_ONLY'
  | string;
export type CompetitionEligibleAudience = SfCompetitionEligibleAudience;
export type SfCompetitionDisciplineCode = string;
export type SfCompetitionParticipantType = 'ADULT' | 'CHILD' | string;
export type SfCompetitionRegistrationStatus = string;
export type SfRegistrationActorMode = 'SELF' | 'CHILD' | 'TEAM' | string;
export type RegistrationActorMode = SfRegistrationActorMode;

export interface SfEventCompetitionSettings {
  id?: number | null;
  tenantId?: string;
  audienceMode: SfCompetitionAudienceMode;
  registrationMode: SfCompetitionRegistrationMode;
  registrationDeadline?: string | null;
  registrationOpen: boolean;
  allowTicketSales: boolean;
  pointsFirst: number;
  pointsSecond: number;
  pointsThird: number;
  pointsFourth?: number;
  defaultMaxPlacements?: number;
  championEnabled: boolean;
  championExcludeGroupPoints: boolean;
  championMaxCategory?: number | null;
  resultsDisplayMode?: SfCompetitionResultsDisplayMode | null;
  eligibilityText?: string | null;
  event?: { id?: number | null; title?: string | null };
}
export type EventCompetitionSettingsDTO = SfEventCompetitionSettings;

export interface SfEventCompetitionDay {
  id?: number | null;
  tenantId?: string;
  dayLabel: string;
  eventDate: string;
  venueName: string;
  venueAddress?: string | null;
  sortOrder: number;
  notes?: string | null;
}
export type EventCompetitionDayDTO = SfEventCompetitionDay;

export interface SfEventCompetition {
  id?: number | null;
  tenantId?: string;
  name: string;
  description?: string | null;
  competitionType: SfCompetitionType;
  eligibleAudience: SfCompetitionEligibleAudience;
  categoryCode?: string | null;
  divisionLabel?: string | null;
  track?: string | null;
  feeAmount: number;
  maxParticipants?: number | null;
  minGroupSize?: number | null;
  maxGroupSize?: number | null;
  timeLimitMinutes?: number | null;
  requiresSoundtrack: boolean;
  judgmentCriteriaJson?: string | null;
  disciplineCode?: SfCompetitionDisciplineCode | null;
  minAge?: number | null;
  maxAge?: number | null;
  minGrade?: number | null;
  maxGrade?: number | null;
  maxPlacements?: number | null;
  registrationDeadline?: string | null;
  rulesMarkdown?: string | null;
  requiresTeamName?: boolean;
  displayOrder: number;
  isActive: boolean;
  event?: { id?: number | null };
  competitionDay?: SfEventCompetitionDay;
}
export type EventCompetitionDTO = SfEventCompetition;

export interface SfEventCompetitionParticipant {
  id?: number | null;
  tenantId?: string;
  participantType: SfCompetitionParticipantType;
  clerkUserId: string;
  firstName: string;
  lastName: string;
  displayName?: string | null;
  dateOfBirth?: string | null;
  currentGrade?: number | null;
  schoolName?: string | null;
  phone?: string | null;
  email?: string | null;
  isActive: boolean;
}
export type EventCompetitionParticipantDTO = SfEventCompetitionParticipant;

export interface SfEventCompetitionRegistration {
  id?: number | null;
  tenantId?: string;
  registrationStatus: SfCompetitionRegistrationStatus;
  feeAmount: number;
  effectiveCategory?: string | null;
  teamName?: string | null;
  teamDisplayName?: string | null;
  createdAt?: string;
  competition?: SfEventCompetition;
  participantProfile?: SfEventCompetitionParticipant;
}
export type EventCompetitionRegistrationDTO = SfEventCompetitionRegistration;

export interface SfEventCompetitionResult {
  id?: number | null;
  tenantId?: string;
  displayName: string;
  placement?: number | null;
  placementLabel?: string | null;
  prizeTitle?: string | null;
  prizeDetails?: string | null;
  pointsAwarded: number;
  winnerPhotoUrl?: string | null;
  workPhotoUrl?: string | null;
  notes?: string | null;
  isPublished: boolean;
  competition?: SfEventCompetition;
}
export type EventCompetitionResultDTO = SfEventCompetitionResult;

export interface SfEventCompetitionContentBlock {
  id?: number | null;
  tenantId?: string;
  blockType: string;
  title?: string | null;
  bodyMarkdown: string;
  sortOrder: number;
}
export type EventCompetitionContentBlockDTO = SfEventCompetitionContentBlock;

export interface SfCompetitionEligibilityCheck {
  eligible: boolean;
  reasons: string[];
}
export type CompetitionEligibilityCheckDTO = SfCompetitionEligibilityCheck;

/** Mutations the site adapter must provide for the registration wizard. */
export interface EventCompetitionsRegisterActions {
  createParticipant: (payload: Record<string, unknown>) => Promise<SfEventCompetitionParticipant>;
  patchParticipant: (
    id: number,
    payload: Record<string, unknown>
  ) => Promise<SfEventCompetitionParticipant>;
  createRegistration: (
    eventId: string,
    payload: Record<string, unknown>
  ) => Promise<SfEventCompetitionRegistration>;
  createBulkRegistrations: (
    eventId: string,
    payloads: Record<string, unknown>[]
  ) => Promise<SfEventCompetitionRegistration[]>;
  createTeamRegistration: (
    eventId: string,
    payload: Record<string, unknown>
  ) => Promise<SfEventCompetitionRegistration>;
  checkEligibility?: (
    competitionId: number,
    participantProfileId: number
  ) => Promise<SfCompetitionEligibilityCheck>;
}

export interface EventCompetitionsAdapter {
  loadSettings: (eventId: string) => Promise<SfEventCompetitionSettings | null>;
  loadDays: (eventId: string) => Promise<SfEventCompetitionDay[]>;
  loadCompetitions: (eventId: string) => Promise<SfEventCompetition[]>;
  loadCompetitionById?: (compId: number) => Promise<SfEventCompetition | null>;
  loadPublishedResults: (eventId: string) => Promise<SfEventCompetitionResult[]>;
  loadContentBlocks?: (eventId: string) => Promise<SfEventCompetitionContentBlock[]>;
  loadEventTitle?: (eventId: string) => Promise<string>;
  loadMyParticipants?: (clerkUserId: string) => Promise<SfEventCompetitionParticipant[]>;
  loadMyRegistrations?: (
    eventId: string,
    clerkUserId: string
  ) => Promise<SfEventCompetitionRegistration[]>;
  getClerkUserId?: () => Promise<string | null>;
  /** True when the site can send visitors to a working sign-in flow (e.g. Clerk key present). */
  isSignInAvailable?: () => boolean | Promise<boolean>;
  registerActions?: EventCompetitionsRegisterActions;
}
