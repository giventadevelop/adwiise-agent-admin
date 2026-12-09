export { default as CompetitionCtaPair } from './CompetitionCtaPair';
export type { CompetitionCtaPairProps } from './CompetitionCtaPair';

export { default as CompetitionHub } from './CompetitionHub';
export { default as CompetitionHubList } from './CompetitionHubList';
export { default as CompetitionCatalog } from './CompetitionCatalog';
export { default as CompetitionCatalogBrowse } from './CompetitionCatalogBrowse';
export { default as CompetitionDetailView } from './CompetitionDetailView';
export { default as CompetitionNav } from './CompetitionNav';
export { default as CompetitionSubpageLayout } from './CompetitionSubpageLayout';
export { default as CompetitionBackLink } from './CompetitionBackLink';
export { default as CompetitionPaginationFooter } from './CompetitionPaginationFooter';
export { default as RulesContent } from './RulesContent';
export { default as CompetitionAuthGate } from './CompetitionAuthGate';
export { default as PublishedWinnersView } from './PublishedWinnersView';
export { default as MyRegistrationsList } from './MyRegistrationsList';
export { default as RegistrationWizard } from './RegistrationWizard';
export { default as RegistrationCart } from './RegistrationCart';
export type { RegistrationCartCheckoutProps } from './RegistrationCart';
export { default as ParticipantProfileForm } from './ParticipantProfileForm';
export type { ParticipantFormValues } from './ParticipantProfileForm';
export { isYouthParticipantFormValid } from './ParticipantProfileForm';
export { default as ChildParticipantManager } from './ChildParticipantManager';
export { default as TeamRosterForm } from './TeamRosterForm';
export type { RosterMember } from './TeamRosterForm';
export { default as RegistrationActorStep } from './RegistrationActorStep';
export { default as CompetitionEligibilityBadge } from './CompetitionEligibilityBadge';
export type { CompetitionNavActive } from './CompetitionNav';

export type * from './types';
export {
  COMPETITION_LIST_PAGE_SIZE,
  COMPETITION_FETCH_ALL_PAGE_SIZE,
  formatCompetitionFee,
  DISCIPLINE_LABELS,
  PLACEMENT_LABELS,
  checkParticipantEligibility,
  computeAgeFromDob,
  getDefaultPointsForPlacement,
  competitionAudienceLabel,
  competitionTypeLabel,
  isGroupCompetition,
  sortCompetitionsByDisplayOrder,
  paginateSlice,
  totalPagesForCount,
  isResultsPodiumBlock,
  filterRulesPageBlocks,
  hasResultsPodiumBlock,
  disciplineToneClass,
} from './rules';
