import type {
  CompetitionEligibleAudience,
  EventCompetitionDTO,
  EventCompetitionParticipantDTO,
  SfEventCompetition,
  SfEventCompetitionContentBlock,
} from './types';

/** Client pagination page size for competition list UIs (matches admin footer rule). */
export const COMPETITION_LIST_PAGE_SIZE = 20;

/** Backend fetch-all chunk size when paging until x-total-count is exhausted. */
export const COMPETITION_FETCH_ALL_PAGE_SIZE = 100;

export const DISCIPLINE_LABELS: Record<string, string> = {
  SONG: 'Song',
  SPEECH: 'Speech',
  DANCE: 'Dance',
  MUSIC: 'Music',
  SPORTS: 'Sports',
  ART: 'Art',
  PAINTING: 'Painting',
  OTHER: 'Other',
};

/** CSS modifier for catalog card/chip accents (e.g. `art` → `--art`). */
export function disciplineToneClass(disciplineCode?: string | null): string {
  const code = (disciplineCode || 'OTHER').toLowerCase();
  const known = ['song', 'speech', 'dance', 'music', 'sports', 'art', 'painting', 'other'];
  return known.includes(code) ? code : 'other';
}

export const PLACEMENT_LABELS: Record<number, string> = {
  1: '1st Place',
  2: '2nd Place',
  3: '3rd Place',
  4: '4th Place',
};

export function formatCompetitionFee(
  amount: number | null | undefined,
  currency = 'USD'
): string {
  const n = typeof amount === 'number' && !Number.isNaN(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function competitionAudienceLabel(audience: string | null | undefined): string {
  if (!audience) return 'Open';
  const a = audience.toUpperCase();
  if (a.includes('MEMBER')) return 'Members';
  if (a.includes('INVITE')) return 'Invite only';
  if (a.includes('PUBLIC')) return 'Public';
  return audience;
}

export function competitionTypeLabel(type: string | null | undefined): string {
  if (!type) return 'Competition';
  const t = type.toUpperCase();
  if (t === 'GROUP') return 'Group';
  if (t === 'INDIVIDUAL') return 'Individual';
  return type;
}

export function isGroupCompetition(
  c: Pick<SfEventCompetition, 'competitionType'> | null | undefined
): boolean {
  return (c?.competitionType || '').toUpperCase() === 'GROUP';
}

export function sortCompetitionsByDisplayOrder(
  items: SfEventCompetition[]
): SfEventCompetition[] {
  return [...items].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export function paginateSlice<T>(
  items: T[],
  pageZeroBased: number,
  pageSize = COMPETITION_LIST_PAGE_SIZE
): T[] {
  const start = Math.max(0, pageZeroBased) * pageSize;
  return items.slice(start, start + pageSize);
}

export function totalPagesForCount(
  totalCount: number,
  pageSize = COMPETITION_LIST_PAGE_SIZE
): number {
  return Math.max(1, Math.ceil(Math.max(0, totalCount) / pageSize));
}

export function computeAgeFromDob(dateOfBirth: string | null | undefined): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

/** Client-side eligibility preview (backend is authoritative). */
export function checkParticipantEligibility(
  competition: EventCompetitionDTO,
  participant: EventCompetitionParticipantDTO | null | undefined
): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!participant) {
    return { eligible: false, reasons: ['Select a participant profile first.'] };
  }

  const eligibleAudience: CompetitionEligibleAudience = competition.eligibleAudience;
  const pType = participant.participantType;

  if (eligibleAudience === 'YOUTH_ONLY' && pType !== 'CHILD') {
    reasons.push('This competition is for youth participants only.');
  }
  if (eligibleAudience === 'ADULT_ONLY' && pType !== 'ADULT') {
    reasons.push('This competition is for adult participants only.');
  }

  const age = computeAgeFromDob(participant.dateOfBirth);
  if (competition.minAge != null && age != null && age < competition.minAge) {
    reasons.push(`Minimum age is ${competition.minAge}.`);
  }
  if (competition.maxAge != null && age != null && age > competition.maxAge) {
    reasons.push(`Maximum age is ${competition.maxAge}.`);
  }
  if (
    competition.minGrade != null &&
    participant.currentGrade != null &&
    participant.currentGrade < competition.minGrade
  ) {
    reasons.push(`Minimum grade is ${competition.minGrade}.`);
  }
  if (
    competition.maxGrade != null &&
    participant.currentGrade != null &&
    participant.currentGrade > competition.maxGrade
  ) {
    reasons.push(`Maximum grade is ${competition.maxGrade}.`);
  }

  if (
    competition.competitionType === 'GROUP' &&
    pType === 'ADULT' &&
    eligibleAudience === 'YOUTH_ONLY'
  ) {
    reasons.push('Team captain must register youth team members for this competition.');
  }

  return { eligible: reasons.length === 0, reasons };
}

export function getDefaultPointsForPlacement(
  placement: number,
  settings: {
    pointsFirst: number;
    pointsSecond: number;
    pointsThird: number;
    pointsFourth?: number;
  }
): number {
  switch (placement) {
    case 1:
      return settings.pointsFirst;
    case 2:
      return settings.pointsSecond;
    case 3:
      return settings.pointsThird;
    case 4:
      return settings.pointsFourth ?? 0;
    default:
      return 0;
  }
}

/**
 * Content blocks that store winners podium JSON (`RESULTS_PODIUM`).
 * Belong on the winners/results page — not Rules & info.
 */
export function isResultsPodiumBlock(
  block: Pick<SfEventCompetitionContentBlock, 'blockType' | 'title'>
): boolean {
  const type = (block.blockType || '').toUpperCase();
  if (type === 'RESULTS_PODIUM') return true;
  const title = (block.title || '').trim().toLowerCase();
  return title === 'official placements' || title.includes('results podium');
}

/** Blocks safe to show on the Rules & info page (excludes podium JSON). */
export function filterRulesPageBlocks(
  blocks: SfEventCompetitionContentBlock[]
): SfEventCompetitionContentBlock[] {
  return blocks.filter((b) => !isResultsPodiumBlock(b));
}

export function hasResultsPodiumBlock(
  blocks: SfEventCompetitionContentBlock[]
): boolean {
  return blocks.some(isResultsPodiumBlock);
}
