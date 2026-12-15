/** last_matches row: a result (PAST) or fixture (UPCOMING) card shown on sports sites. */
export interface LastMatchDTO {
  id?: number | null;
  tenantId?: string;
  homeLogoUrl: string;
  awayLogoUrl: string;
  /** Shown as written, e.g. "December 19, 2026". Sites parse it as the match day. */
  matchDateLabel: string;
  homeScore: number;
  awayScore: number;
  leagueName: string;
  /** "Home vs Away": the site splits it into the two team names. */
  title: string;
  matchKind: 'PAST' | 'UPCOMING' | string;
  priorityOrder?: number | null;
  isActive?: boolean | null;
  /** Kickoff "19:30:00", local to timeZone. Null when only the date is known. */
  kickoffTime?: string | null;
  /** IANA time zone of the kickoff, e.g. America/New_York (EST/EDT follows the date). */
  timeZone?: string | null;
  createdAt?: string;
  updatedAt?: string;
}
