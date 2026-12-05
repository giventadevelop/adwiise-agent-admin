/**
 * Public sports data for sports-type satellites (reference: md-strikers). Every list is limited to
 * the site's tenant; members and squads are active only; leagues are published only; a player of
 * another tenant, or an inactive one, is not found. Server-only: call from the site's server
 * components or 'use server' wrappers with the site's SfBackend.
 */
import type { SfBackend } from '../core/backend';
import { asList, buildQuery, type SfQuery } from '../core/backend';
import { publicPlayerName } from './names';
import {
  achievementCategoryLabel,
  ageLabel,
  finiteNumber,
  FIRST_TEAM_SLUG,
  footLabel,
  formatLongDate,
  groupAchievements,
  jerseyLabel,
  parseRecentMatches,
  parseSkills,
  playerDetailName,
  playerRole,
  toLastMatchCard,
  toPlayerCard,
  toRosterPlayer,
  toSquadCard,
} from './rules';
import { buildSportProfiles } from './sportProfiles';
import type {
  SfLastMatch,
  SfLastMatchCard,
  SfLeague,
  SfLeagueCatalogEntry,
  SfLeagueClub,
  SfLeagueMatch,
  SfLeagueStandingRow,
  SfLeagueTable,
  SfPlayerAchievement,
  SfPlayerCard,
  SfPlayerDetail,
  SfRosterPlayer,
  SfSquadCard,
  SfSquadMembership,
  SfSquadOption,
  SfTeamGroup,
  SfTeamGroupMembership,
  SfTeamMember,
  SfTournament,
} from './types';

async function list<T>(backend: SfBackend, path: string, params: SfQuery): Promise<{ items: T[]; total: number | null; ok: boolean }> {
  try {
    const res = await backend.request(`${path}${buildQuery({ 'tenantId.equals': backend.tenantId(), ...params })}`);
    if (!res.ok) return { items: [], total: null, ok: false };
    return { items: asList<T>(res.data), total: res.total, ok: true };
  } catch (error) {
    console.error(`[site-features/sports] GET ${path} failed`, error);
    return { items: [], total: null, ok: false };
  }
}

/* ---------- Roster and squads ---------- */

/** Active squads, by display order (team-page filter). */
export async function loadSquads(backend: SfBackend): Promise<SfSquadOption[]> {
  const { items } = await list<SfTeamGroup>(backend, '/api/team-groups', { 'isActive.equals': true, sort: 'displayOrder,asc', size: 100 });
  return items
    .filter((g) => g.id != null && g.name)
    .map((g) => ({ id: g.id as number, name: g.name, slug: g.slug?.trim() || '', categoryLabel: g.categoryLabel?.trim() || '' }));
}

/** Squad assignments used to filter the roster by squad. */
export async function loadSquadMemberships(backend: SfBackend): Promise<SfSquadMembership[]> {
  const { items } = await list<SfTeamGroupMembership>(backend, '/api/team-group-memberships', { size: 2000 });
  return items
    .filter((row) => row.teamMemberId != null && row.teamGroupId != null)
    .map((row) => ({
      teamMemberId: row.teamMemberId,
      teamGroupId: row.teamGroupId,
      jerseyNumber: row.jerseyNumber,
      position: row.position,
      isActive: row.isActive,
    }));
}

/** Active members, by priority order (raw rows, each member once). */
export async function loadTeamMembers(backend: SfBackend, size = 500): Promise<SfTeamMember[]> {
  const { items } = await list<SfTeamMember>(backend, '/api/team-members', { 'isActive.equals': true, sort: 'priorityOrder,asc', size });
  const seen = new Set<number>();
  return items.filter((m) => {
    if (m.id == null || seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
}

/** Every active member once, as roster cards. The team page filters this list by squad membership. */
export async function loadRoster(backend: SfBackend): Promise<SfRosterPlayer[]> {
  return (await loadTeamMembers(backend, 500)).map(toRosterPlayer);
}

/** Members with a photo and a title, with season and career numbers (homepage strip). */
export async function loadPlayerCards(backend: SfBackend, size = 100): Promise<SfPlayerCard[]> {
  return (await loadTeamMembers(backend, size))
    .filter((m) => m.profileImageUrl?.trim() && m.title?.trim())
    .map(toPlayerCard);
}

/** Members of one squad (by slug, default "first-team") that have a photo, as carousel cards. */
export async function loadSquadCards(backend: SfBackend, squadSlug: string = FIRST_TEAM_SLUG): Promise<SfSquadCard[]> {
  const groups = await list<SfTeamGroup>(backend, '/api/team-groups', { 'slug.equals': squadSlug, 'isActive.equals': true, size: 1 });
  const group = groups.items[0];
  if (!group?.id) return [];
  const { items } = await list<SfTeamMember>(backend, '/api/team-members', {
    'teamGroupId.equals': group.id,
    'isActive.equals': true,
    sort: 'priorityOrder,asc',
    size: 100,
  });
  return items.filter((m) => m.profileImageUrl?.trim()).map((m, i) => toSquadCard(m, i));
}

/** One player of this tenant with achievements, recent matches and sport profiles; null when not found. */
export async function loadPlayer(backend: SfBackend, id: number): Promise<SfPlayerDetail | null> {
  if (!Number.isFinite(id)) return null;
  const tenantId = backend.tenantId();
  let member: SfTeamMember | null = null;
  try {
    const res = await backend.request<SfTeamMember>(`/api/team-members/${id}`);
    member = res.ok ? res.data : null;
  } catch {
    member = null;
  }
  if (!member?.id || member.tenantId !== tenantId || member.isActive === false) return null;

  const [achievementRows, categoryRows] = await Promise.all([
    list<{ id?: number; title?: string; description?: string; achievementDate?: string; category?: string; issuer?: string }>(
      backend,
      '/api/team-member-achievements',
      { 'teamMemberId.equals': member.id, sort: 'displayOrder,asc', size: 100 },
    ),
    // Categories are global plus per-tenant; the tenant's own label wins.
    (async () => {
      try {
        const res = await backend.request(`/api/achievement-categories${buildQuery({ size: 500, sort: 'sortOrder,asc' })}`);
        return res.ok ? asList<{ code?: string; label?: string; tenantId?: string | null }>(res.data) : [];
      } catch {
        return [];
      }
    })(),
  ]);
  const categoryLabels = new Map<string, string>();
  for (const row of categoryRows) {
    const code = row.code?.trim();
    const label = row.label?.trim();
    if (!code || !label) continue;
    if (!categoryLabels.has(code) || row.tenantId === tenantId) categoryLabels.set(code, label);
  }
  const achievements: SfPlayerAchievement[] = achievementRows.items
    .filter((row) => row.id != null && row.title?.trim())
    .map((row) => {
      const category = row.category?.trim() || '';
      return {
        id: row.id as number,
        title: row.title!.trim(),
        description: row.description?.trim() || '',
        achievementDate: formatLongDate(row.achievementDate),
        category,
        categoryLabel: categoryLabels.get(category) || achievementCategoryLabel(category),
        issuer: row.issuer?.trim() || '',
      };
    });

  const links = [
    member.instagramUrl?.trim() ? { label: 'Instagram', href: member.instagramUrl.trim() } : null,
    member.linkedinUrl?.trim() ? { label: 'LinkedIn', href: member.linkedinUrl.trim() } : null,
    member.twitterUrl?.trim() ? { label: 'X', href: member.twitterUrl.trim() } : null,
    member.websiteUrl?.trim() ? { label: 'Website', href: member.websiteUrl.trim() } : null,
  ].filter((link): link is { label: string; href: string } => link != null);

  const heightCm = finiteNumber(member.heightCm);
  const weightKg = finiteNumber(member.weightKg);
  const gpa = finiteNumber(member.gpa);
  const fullName = [member.firstName, member.lastName].map((p) => p?.trim()).filter(Boolean).join(' ');
  const position = member.position?.trim() || '';
  const jersey = jerseyLabel(member);
  const skills = parseSkills(member.expertise);
  const matches = parseRecentMatches(member.recentMatches);
  const season = {
    seasonLabel: member.seasonLabel?.trim() || '',
    seasonAppearances: finiteNumber(member.seasonAppearances),
    seasonGoals: finiteNumber(member.seasonGoals),
    seasonAssists: finiteNumber(member.seasonAssists),
    seasonMinutes: finiteNumber(member.seasonMinutes),
    seasonWins: finiteNumber(member.seasonWins),
    seasonDraws: finiteNumber(member.seasonDraws),
    seasonLosses: finiteNumber(member.seasonLosses),
    passAccuracy: finiteNumber(member.passAccuracyPct),
    shotAccuracy: finiteNumber(member.shotAccuracyPct),
    topSpeedKmh: finiteNumber(member.topSpeedKmh),
    careerAppearances: finiteNumber(member.careerAppearances),
    careerGoals: finiteNumber(member.careerGoals),
    careerAssists: finiteNumber(member.careerAssists),
  };
  const shared = {
    preferredFoot: footLabel(member.preferredFoot),
    bodyBuild: member.bodyBuild?.trim() || '',
    leagueDivision: member.leagueDivision?.trim() || '',
    dateOfBirth: formatLongDate(member.dateOfBirth),
    spokenLanguages: member.spokenLanguages?.trim() || '',
    gpaLabel: gpa != null ? gpa.toFixed(2) : '',
    academicScore: member.academicScore?.trim() || '',
    coachName: member.coachName?.trim() || '',
    coachPhone: member.coachPhone?.trim() || '',
  };

  return {
    id: member.id,
    name: playerDetailName(member),
    givenName: member.firstName?.trim() || '',
    familyName: member.lastName?.trim() || '',
    fullName: fullName && member.firstName?.trim().toLowerCase() !== 'player' ? fullName : playerDetailName(member),
    preferredName: member.preferredName?.trim() || '',
    role: playerRole(member),
    position,
    jersey,
    imageUrl: member.profileImageUrl?.trim() || '',
    bio: member.bio?.trim() || '',
    skills,
    nationality: member.nationality?.trim() || '',
    ageLabel: ageLabel(member.dateOfBirth),
    heightLabel: heightCm != null ? `${(heightCm / 100).toFixed(2)} m` : '',
    weightLabel: weightKg != null ? `${weightKg} kg` : '',
    clubName: member.clubName?.trim() || '',
    secondaryPositions: member.secondaryPositions?.trim() || '',
    coachEmail: member.coachEmail?.trim() || '',
    joinDate: formatLongDate(member.joinDate),
    ...season,
    ...shared,
    links,
    achievements,
    achievementGroups: groupAchievements(achievements),
    matches,
    sports: buildSportProfiles(member.sportProfiles, {
      position,
      secondaryPositions: member.secondaryPositions?.trim() || '',
      jersey,
      ...season,
      seasonWins: season.seasonWins,
      seasonLosses: season.seasonLosses,
      seasonDraws: season.seasonDraws,
      ...shared,
      role: playerRole(member),
      skills,
      matches,
    }),
  };
}

/* ---------- Leagues ---------- */

async function leagues(backend: SfBackend, params: SfQuery): Promise<SfLeague[]> {
  const { items } = await list<SfLeague>(backend, '/api/leagues', { 'isPublished.equals': true, ...params });
  return items.filter((l) => l.id != null && l.slug);
}

/** Published leagues, by homepage display order. */
export function loadPublishedLeagues(backend: SfBackend): Promise<SfLeague[]> {
  return leagues(backend, { sort: 'homepageDisplayOrder,asc', size: 100 });
}

/** A published league of this tenant by slug; null when missing or unpublished. */
export async function loadLeagueBySlug(backend: SfBackend, slug: string): Promise<SfLeague | null> {
  if (!slug) return null;
  return (await leagues(backend, { 'slug.equals': slug, size: 1 }))[0] ?? null;
}

/** Standings table (computed from matches or entered by hand, as the league is set up). */
export async function loadLeagueStandings(backend: SfBackend, leagueId: number): Promise<SfLeagueStandingRow[]> {
  try {
    const res = await backend.request(`/api/leagues/${leagueId}/standings-table`);
    return res.ok ? asList<SfLeagueStandingRow>(res.data) : [];
  } catch {
    return [];
  }
}

export async function loadLeagueClubs(backend: SfBackend, leagueId: number): Promise<SfLeagueClub[]> {
  return (await list<SfLeagueClub>(backend, '/api/league-clubs', { 'leagueId.equals': leagueId, sort: 'displayOrder,asc', size: 100 })).items;
}

/** League fixtures and results, oldest first. */
export async function loadLeagueMatches(backend: SfBackend, leagueId: number): Promise<SfLeagueMatch[]> {
  return (await list<SfLeagueMatch>(backend, '/api/league-matches', { 'leagueId.equals': leagueId, sort: 'playedAt,asc', size: 200 })).items;
}

/** Leagues flagged for the homepage, each with its table. */
export async function loadHomepageLeagueTables(backend: SfBackend): Promise<SfLeagueTable[]> {
  const rows = await leagues(backend, { 'showOnHomepage.equals': true, sort: 'homepageDisplayOrder,asc', size: 20 });
  return Promise.all(rows.map(async (league) => ({ league, rows: await loadLeagueStandings(backend, league.id as number) })));
}

/** Every published league with its clubs, matches and table (leagues page). */
export async function loadLeagueCatalog(backend: SfBackend): Promise<SfLeagueCatalogEntry[]> {
  const rows = await loadPublishedLeagues(backend);
  return Promise.all(
    rows.map(async (league) => {
      const id = league.id as number;
      const [clubs, matches, table] = await Promise.all([
        loadLeagueClubs(backend, id),
        loadLeagueMatches(backend, id),
        loadLeagueStandings(backend, id),
      ]);
      return { league, clubs, matches, rows: table };
    }),
  );
}

/* ---------- Results and fixtures ---------- */

/** Active result and fixture cards (PAST and UPCOMING), by priority order, up to `maxRows`. */
export async function loadLastMatches(backend: SfBackend, maxRows = 400): Promise<SfLastMatchCard[]> {
  const pageSize = 100;
  const rows: SfLastMatch[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let page = 0; page < 10 && rows.length < maxRows && rows.length < total; page += 1) {
    const res = await list<SfLastMatch>(backend, '/api/last-matches', { 'isActive.equals': true, sort: 'priorityOrder,asc', page, size: pageSize });
    if (!res.ok) break;
    if (res.total != null) total = res.total;
    rows.push(...res.items);
    if (res.items.length < pageSize) break;
  }
  return rows.map(toLastMatchCard).filter((c): c is SfLastMatchCard => c != null);
}

/* ---------- Tournaments ---------- */

/** Published tournaments, newest first. */
export async function loadPublishedTournaments(backend: SfBackend): Promise<SfTournament[]> {
  return (await list<SfTournament>(backend, '/api/tenant-tournaments', { 'isPublished.equals': true, sort: 'id,desc', size: 50 })).items;
}

/** A published tournament by slug; null when missing or unpublished. */
export async function loadTournamentBySlug(backend: SfBackend, slug: string): Promise<SfTournament | null> {
  if (!slug) return null;
  const row = (await list<SfTournament>(backend, '/api/tenant-tournaments', { 'slug.equals': slug, size: 1 })).items[0];
  return row && row.isPublished !== false ? row : null;
}

/** The tournament for the header menu, when the tenant turned the menu on (tenant settings showHeaderTournament). */
export async function loadFeaturedTournament(backend: SfBackend): Promise<SfTournament | null> {
  const settings = await list<{ showHeaderTournament?: boolean | null }>(backend, '/api/tenant-settings', { size: 1 });
  if (settings.items[0]?.showHeaderTournament !== true) return null;
  return (await loadPublishedTournaments(backend)).find((t) => t.showInHeader) || null;
}

export { publicPlayerName };
