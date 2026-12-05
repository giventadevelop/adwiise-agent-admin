import { getList, type SfBackend } from '../core/backend';
import type { SfTeamMember } from './types';

/** Active executive committee members in priority order (GET /api/executive-committee-team-members). */
export async function loadExecutiveTeam(backend: SfBackend): Promise<SfTeamMember[]> {
  const { items } = await getList<SfTeamMember>(backend, '/api/executive-committee-team-members', {
    'isActive.equals': true,
    sort: 'priorityOrder,asc',
    size: 200,
  });
  return items;
}

/** Expertise is stored as a JSON array or a comma-separated string. */
export function parseExpertise(expertise?: string | null): string[] {
  if (!expertise) return [];
  try {
    const parsed = JSON.parse(expertise);
    if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
  } catch {
    /* fall through to comma list */
  }
  return expertise.split(',').map((x) => x.trim()).filter(Boolean);
}

export const memberName = (m: SfTeamMember) => `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim();
export const memberRole = (m: SfTeamMember) => m.designation?.trim() || m.title?.trim() || '';
