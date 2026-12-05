/**
 * Pure sports rules (safe in client and server code): names, labels, achievement grouping,
 * recent-match parsing and the row-to-view mapping every sports site uses.
 */
import { publicPlayerName } from './names';
import { rosterSportRoles } from './sportProfiles';
import type {
  SfAchievementGroup,
  SfLastMatch,
  SfLastMatchCard,
  SfPlayerAchievement,
  SfPlayerCard,
  SfPlayerMatch,
  SfRosterPlayer,
  SfSquadCard,
  SfTeamMember,
} from './types';

/** Slug of the squad shown in the homepage carousel. */
export const FIRST_TEAM_SLUG = 'first-team';

export function finiteNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function jerseyLabel(member: Pick<SfTeamMember, 'jerseyNumber'>): string {
  return member.jerseyNumber != null && Number.isFinite(member.jerseyNumber) ? String(member.jerseyNumber) : '';
}

/** Designation first, then the lineup subtitle. */
export function playerRole(member: Pick<SfTeamMember, 'designation' | 'lineupSubtitle'>): string {
  return member.designation?.trim() || member.lineupSubtitle?.trim() || '';
}

/** Full name for the player page; falls back to the preferred or public name for import placeholders. */
export function playerDetailName(member: SfTeamMember): string {
  const first = member.firstName?.trim() || '';
  const last = member.lastName?.trim() || '';
  const full = [first, last].filter(Boolean).join(' ');
  if (full && first.toLowerCase() !== 'player') return full;
  return member.preferredName?.trim() || publicPlayerName(member);
}

/** Skills from team_members.expertise: a JSON array or a comma / pipe separated list. */
export function parseSkills(raw?: string | null): string[] {
  if (!raw?.trim()) return [];
  if (raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((item) => String(item).trim()).filter(Boolean);
    } catch {
      return [raw.trim()];
    }
  }
  return raw
    .split(/[,|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function footLabel(value?: string | null): string {
  if (value === 'LEFT') return 'Left';
  if (value === 'RIGHT') return 'Right';
  if (value === 'BOTH') return 'Both';
  return '';
}

/** "March 4, 2024" from YYYY-MM-DD; '' when missing or invalid. */
export function formatLongDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/** "04 Mar 2024" from YYYY-MM-DD. */
export function formatShortMatchDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/** "17 years" from the date of birth; '' outside 1-79. */
export function ageLabel(value?: string | null, now: Date = new Date()): string {
  if (!value) return '';
  const dob = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return '';
  let age = now.getFullYear() - dob.getFullYear();
  const monthDelta = now.getMonth() - dob.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age > 0 && age < 80 ? `${age} years` : '';
}

/** Recent matches from team_members.recentMatches (JSON array); rows without an opponent are dropped. */
export function parseRecentMatches(raw?: string | null): SfPlayerMatch[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const row = item as Record<string, unknown>;
      const opponent = String(row.opponent || '').trim();
      if (!opponent) return [];
      const result = String(row.result || '').trim().toUpperCase();
      return [
        {
          dateLabel: formatShortMatchDate(String(row.date || '')),
          opponent,
          competition: String(row.competition || '').trim(),
          home: row.home !== false,
          homeScore: finiteNumber(row.homeScore) ?? 0,
          awayScore: finiteNumber(row.awayScore) ?? 0,
          result: result === 'WIN' || result === 'LOSS' || result === 'DRAW' ? result : '',
          goals: finiteNumber(row.goals) ?? 0,
          assists: finiteNumber(row.assists) ?? 0,
          minutes: finiteNumber(row.minutes) ?? 0,
          passAccuracy: finiteNumber(row.passAccuracy),
          kickoff: String(row.kickoff || '').trim(),
        },
      ];
    });
  } catch {
    return [];
  }
}

/** Roster card for the team page. */
export function toRosterPlayer(member: SfTeamMember): SfRosterPlayer {
  const position = member.position?.trim() || '';
  const jersey = jerseyLabel(member);
  return {
    id: member.id as number,
    name: publicPlayerName(member),
    givenName: member.firstName?.trim() || '',
    familyName: member.lastName?.trim() || '',
    role: playerRole(member),
    position,
    jersey,
    imageUrl: member.profileImageUrl?.trim() || '',
    primaryGroupId: member.teamGroupId ?? null,
    sportRoles: rosterSportRoles(member.sportProfiles, { position, jersey }),
  };
}

/** Carousel card; the number falls back to the list position (01, 02...). */
export function toSquadCard(member: SfTeamMember, index: number, fallbackRole = 'First Team'): SfSquadCard {
  const num = member.jerseyNumber != null && Number.isFinite(member.jerseyNumber) ? String(member.jerseyNumber) : String(index + 1);
  return {
    img: member.profileImageUrl?.trim() || '',
    num: num.padStart(2, '0'),
    name: publicPlayerName(member),
    role: member.lineupSubtitle?.trim() || member.designation?.trim() || fallbackRole,
  };
}

export function toPlayerCard(member: SfTeamMember): SfPlayerCard {
  const stat = (v: number | null | undefined) => (v != null && Number.isFinite(v) ? v : null);
  return {
    id: member.id as number,
    title: publicPlayerName(member),
    designation: member.designation?.trim() || '',
    profileImageUrl: member.profileImageUrl?.trim() || '',
    position: member.position?.trim() || '',
    jerseyNumber: stat(member.jerseyNumber),
    seasonLabel: member.seasonLabel?.trim() || '',
    seasonAppearances: stat(member.seasonAppearances),
    seasonGoals: stat(member.seasonGoals),
    seasonAssists: stat(member.seasonAssists),
    careerAppearances: stat(member.careerAppearances),
    careerGoals: stat(member.careerGoals),
    careerAssists: stat(member.careerAssists),
  };
}

const ACHIEVEMENT_SECTIONS: Record<string, { heading: string; order: number }> = {
  MEDAL: { heading: 'Medals', order: 1 },
  TROPHY: { heading: 'Trophies', order: 2 },
  RECOGNITION: { heading: 'Recognition', order: 3 },
  HONOR: { heading: 'Recognition', order: 3 },
  AWARD: { heading: 'Awards', order: 4 },
  CAP: { heading: 'Caps', order: 5 },
  OTHER: { heading: 'Other', order: 9 },
};

/** "Medal" for MEDAL; unknown codes become title case ("YOUTH_CAP" -> "Youth Cap"). */
export function achievementCategoryLabel(code: string): string {
  const labels: Record<string, string> = {
    MEDAL: 'Medal',
    TROPHY: 'Trophy',
    RECOGNITION: 'Recognition',
    HONOR: 'Honor',
    AWARD: 'Award',
    CAP: 'Cap',
    OTHER: 'Other',
  };
  if (labels[code]) return labels[code];
  if (!code) return '';
  return code
    .toLowerCase()
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Medals, trophies, recognition, awards, caps, then the rest. */
export function groupAchievements(items: SfPlayerAchievement[]): SfAchievementGroup[] {
  const groups = new Map<string, SfAchievementGroup & { order: number }>();
  for (const item of items) {
    const known = ACHIEVEMENT_SECTIONS[item.category];
    const heading = known?.heading || item.categoryLabel || 'Other';
    const order = known?.order ?? 8;
    const existing = groups.get(heading);
    if (existing) existing.items.push(item);
    else groups.set(heading, { heading, order, items: [item] });
  }
  return [...groups.values()].sort((a, b) => a.order - b.order).map(({ heading, items }) => ({ heading, items }));
}

/** Team names from last_matches.title written as "Home vs Away". */
export function splitMatchTitle(title: string): [string, string] {
  const parts = title.split(/\s+vs\.?\s+/i);
  return parts.length === 2 ? [parts[0].trim(), parts[1].trim()] : ['', ''];
}

/** Result / fixture card; null when a logo, title or date is missing. */
export function toLastMatchCard(m: SfLastMatch): SfLastMatchCard | null {
  if (m.id == null || !m.homeLogoUrl || !m.awayLogoUrl || !m.title || !m.matchDateLabel) return null;
  const [homeName, awayName] = splitMatchTitle(m.title.trim());
  return {
    id: m.id,
    home: m.homeLogoUrl.trim(),
    away: m.awayLogoUrl.trim(),
    date: m.matchDateLabel.trim(),
    score: [String(m.homeScore), String(m.awayScore)],
    league: m.leagueName?.trim() || '',
    title: m.title.trim(),
    homeName,
    awayName,
    matchKind: (m.matchKind || 'PAST').toUpperCase() === 'UPCOMING' ? 'UPCOMING' : 'PAST',
  };
}

/** Header menu label for a tournament: its short label, else its title. */
export function tournamentMenuLabel(t: { title?: string | null; shortLabel?: string | null }): string {
  return (t.shortLabel || t.title || '').trim();
}
