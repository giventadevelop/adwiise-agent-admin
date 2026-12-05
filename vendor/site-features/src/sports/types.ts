/**
 * Sports-team data shared by every sports-type satellite (reference: md-strikers).
 * Backend rows (team members, squads, leagues, matches, tournaments) and the public views
 * the package builds from them. Minimal on purpose: only the fields the public pages read.
 */
import type { SportProfileView } from './sportProfiles';

/** team_members row (players and staff of the club roster). */
export interface SfTeamMember {
  id: number | null;
  tenantId?: string;
  teamGroupId?: number | null;
  firstName?: string;
  lastName?: string;
  title?: string;
  designation?: string;
  bio?: string;
  profileImageUrl?: string;
  expertise?: string;
  joinDate?: string;
  isActive?: boolean;
  linkedinUrl?: string;
  twitterUrl?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  priorityOrder?: number;
  jerseyNumber?: number | null;
  position?: string;
  lineupSubtitle?: string;
  nationality?: string;
  dateOfBirth?: string;
  preferredFoot?: string;
  heightCm?: number | null;
  weightKg?: number | null;
  preferredName?: string;
  spokenLanguages?: string;
  bodyBuild?: string;
  clubName?: string;
  leagueDivision?: string;
  secondaryPositions?: string;
  seasonLabel?: string;
  seasonAppearances?: number | null;
  seasonGoals?: number | null;
  seasonAssists?: number | null;
  seasonMinutes?: number | null;
  seasonWins?: number | null;
  seasonDraws?: number | null;
  seasonLosses?: number | null;
  passAccuracyPct?: number | null;
  shotAccuracyPct?: number | null;
  topSpeedKmh?: number | null;
  careerAppearances?: number | null;
  careerGoals?: number | null;
  careerAssists?: number | null;
  gpa?: number | null;
  academicScore?: string;
  coachName?: string;
  coachEmail?: string;
  coachPhone?: string;
  /** JSON array of recent matches. */
  recentMatches?: string;
  /** JSON of per-sport profiles (see sportProfiles.ts). */
  sportProfiles?: string;
}

/** team_groups row (a squad: First Team, U15, Volleyball...). */
export interface SfTeamGroup {
  id: number | null;
  tenantId?: string;
  teamType?: string;
  categoryLabel?: string;
  name: string;
  slug?: string;
  description?: string;
  isActive?: boolean;
  displayOrder?: number;
}

/** team_group_memberships row (a member in a squad, with the squad's jersey and position). */
export interface SfTeamGroupMembership {
  id?: number | null;
  tenantId?: string;
  teamGroupId: number;
  teamMemberId: number;
  jerseyNumber?: number | null;
  position?: string;
  isActive?: boolean;
}

export interface SfLeague {
  id?: number | null;
  tenantId?: string;
  name: string;
  slug?: string;
  seasonLabel?: string;
  description?: string;
  logoUrl?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  isPublished?: boolean;
  showOnHomepage?: boolean;
  homepageDisplayOrder?: number | null;
  standingsSource?: string;
  pointsForWin?: number;
  pointsForDraw?: number;
  pointsForLoss?: number;
}

export interface SfLeagueClub {
  id?: number | null;
  tenantId?: string;
  leagueId: number;
  name: string;
  shortName?: string;
  logoUrl?: string;
  isHomeClub?: boolean;
  displayOrder?: number | null;
}

export interface SfLeagueMatch {
  id?: number | null;
  tenantId?: string;
  leagueId: number;
  homeClubId: number;
  awayClubId: number;
  playedAt?: string;
  venue?: string;
  homeScore?: number | null;
  awayScore?: number | null;
  status?: string;
  notes?: string;
}

/** One row of GET /api/leagues/{id}/standings-table (computed or manual). */
export interface SfLeagueStandingRow {
  leagueClubId: number;
  clubName: string;
  shortName?: string;
  logoUrl?: string;
  homeClub?: boolean;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  position?: number | null;
  source?: string;
}

/** last_matches row (homepage result and fixture cards). */
export interface SfLastMatch {
  id: number | null;
  tenantId?: string;
  homeLogoUrl: string;
  awayLogoUrl: string;
  matchDateLabel: string;
  homeScore: number;
  awayScore: number;
  leagueName: string;
  /** "Home vs Away". */
  title: string;
  matchKind?: 'PAST' | 'UPCOMING' | string;
  priorityOrder?: number;
  isActive?: boolean;
}

/** tenant_tournaments row. */
export interface SfTournament {
  id?: number;
  title: string;
  shortLabel?: string | null;
  editionYear?: number | null;
  slug: string;
  showInHeader?: boolean;
  status: 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | string;
  startDate?: string | null;
  endDate?: string | null;
  isPublished?: boolean;
  welcomeText?: string | null;
  aboutText?: string | null;
  detailsText?: string | null;
  ageGroupLabel?: string | null;
  chiefGuestName?: string | null;
  chiefGuestImageUrl?: string | null;
  heroImageUrl?: string | null;
  fixturesImageUrl?: string | null;
  registrationEmail?: string | null;
  externalResultsUrl?: string | null;
  externalResultsLabel?: string | null;
  legacyPageUrl?: string | null;
  winnerName?: string | null;
  runnerUpName?: string | null;
  thirdPlaceName?: string | null;
}

/* ---------- Public views built by the package ---------- */

export interface SfRosterPlayer {
  id: number;
  name: string;
  givenName: string;
  familyName: string;
  role: string;
  position: string;
  jersey: string;
  imageUrl: string;
  /** Primary squad on the member row. Used when membership rows are missing. */
  primaryGroupId?: number | null;
  /** Sports this player is listed in, with the position played in each one. */
  sportRoles?: { id: string; label: string; position: string; jersey: string }[];
}

export interface SfSquadOption {
  id: number;
  name: string;
  slug: string;
  categoryLabel: string;
}

export interface SfSquadMembership {
  teamMemberId: number;
  teamGroupId: number;
  jerseyNumber?: number | null;
  position?: string;
  isActive?: boolean;
}

/** A squad card for a carousel: photo, two-digit number, name and role. */
export interface SfSquadCard {
  img: string;
  num: string;
  name: string;
  role: string;
}

export interface SfPlayerAchievement {
  id: number;
  title: string;
  description: string;
  achievementDate: string;
  category: string;
  categoryLabel: string;
  issuer: string;
}

export interface SfAchievementGroup {
  heading: string;
  items: SfPlayerAchievement[];
}

export interface SfPlayerMatch {
  dateLabel: string;
  opponent: string;
  competition: string;
  home: boolean;
  homeScore: number;
  awayScore: number;
  result: string;
  goals: number;
  assists: number;
  minutes: number;
  passAccuracy: number | null;
  kickoff: string;
}

export interface SfPlayerDetail extends SfRosterPlayer {
  fullName: string;
  preferredName: string;
  bio: string;
  skills: string[];
  nationality: string;
  dateOfBirth: string;
  ageLabel: string;
  spokenLanguages: string;
  preferredFoot: string;
  heightLabel: string;
  weightLabel: string;
  bodyBuild: string;
  clubName: string;
  leagueDivision: string;
  secondaryPositions: string;
  seasonLabel: string;
  seasonAppearances: number | null;
  seasonGoals: number | null;
  seasonAssists: number | null;
  seasonMinutes: number | null;
  seasonWins: number | null;
  seasonDraws: number | null;
  seasonLosses: number | null;
  passAccuracy: number | null;
  shotAccuracy: number | null;
  topSpeedKmh: number | null;
  careerAppearances: number | null;
  careerGoals: number | null;
  careerAssists: number | null;
  gpaLabel: string;
  academicScore: string;
  coachName: string;
  coachEmail: string;
  coachPhone: string;
  joinDate: string;
  links: { label: string; href: string }[];
  achievements: SfPlayerAchievement[];
  achievementGroups: SfAchievementGroup[];
  matches: SfPlayerMatch[];
  sports: SportProfileView[];
}

/** Player card with season and career numbers (homepage roster strip). */
export interface SfPlayerCard {
  id: number;
  title: string;
  designation: string;
  profileImageUrl: string;
  position: string;
  jerseyNumber: number | null;
  seasonLabel: string;
  seasonAppearances: number | null;
  seasonGoals: number | null;
  seasonAssists: number | null;
  careerAppearances: number | null;
  careerGoals: number | null;
  careerAssists: number | null;
}

export interface SfLastMatchCard {
  id: number;
  /** Home logo URL. */
  home: string;
  /** Away logo URL. */
  away: string;
  date: string;
  score: [string, string];
  league: string;
  title: string;
  homeName: string;
  awayName: string;
  matchKind: 'PAST' | 'UPCOMING';
}

export interface SfLeagueTable {
  league: SfLeague;
  rows: SfLeagueStandingRow[];
}

export interface SfLeagueCatalogEntry extends SfLeagueTable {
  clubs: SfLeagueClub[];
  matches: SfLeagueMatch[];
}
