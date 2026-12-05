import { getList, getOne, todayIso, type SfBackend } from '../core/backend';
import { parseFocusGroupDescription } from './extras';
import type {
  SfFocusGroup,
  SfFocusGroupCard,
  SfFocusGroupDetail,
  SfFocusGroupEvent,
  SfFocusGroupMembership,
  SfFocusGroupPerson,
  SfGalleryItem,
} from './types';

interface ProfileRow {
  id?: number;
  firstName?: string | null;
  lastName?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  imageUrl?: string | null;
  profileImageUrl?: string | null;
}
interface MemberRow { id?: number; userProfileId?: number; user_profile_id?: number; role?: string | null; status?: string | null }
export interface LinkRow { id?: number; eventId?: number; event_id?: number; event?: { id?: number } }
interface MediaRow { id?: number; fileUrl?: string | null; title?: string | null; description?: string | null; altText?: string | null; eventMediaType?: string | null }

const personName = (p: ProfileRow | null, fallback: string) => {
  if (!p) return fallback;
  const first = p.firstName ?? p.first_name ?? '';
  const last = p.lastName ?? p.last_name ?? '';
  return [first, last].filter(Boolean).join(' ') || p.email || fallback;
};

/** The signed-in visitor's user_profile in this tenant. */
export async function loadProfileByUserId(backend: SfBackend, userId: string): Promise<ProfileRow | null> {
  const res = await backend
    .request<ProfileRow>(`/api/user-profiles/by-user/${encodeURIComponent(userId)}?tenantId.equals=${encodeURIComponent(backend.tenantId())}`)
    .catch(() => null);
  return res?.ok && res.data?.id ? res.data : null;
}

/** Event ids linked to a focus group through event_focus_groups (the source of truth). */
export async function loadLinkedEvents(backend: SfBackend, focusGroupId: number): Promise<LinkRow[]> {
  const { items } = await getList<LinkRow>(backend, '/api/event-focus-groups', { 'focusGroupId.equals': focusGroupId, size: 500 });
  return items;
}

const linkEventId = (l: LinkRow) => Number(l.eventId ?? l.event_id ?? l.event?.id) || 0;

async function loadEvents(
  backend: SfBackend,
  eventIds: number[],
  opts: { size: number; upcoming?: boolean; activeOnly?: boolean },
): Promise<SfFocusGroupEvent[]> {
  if (eventIds.length === 0) return [];
  const { items } = await getList<SfFocusGroupEvent>(backend, '/api/event-details', {
    'id.in': eventIds.join(','),
    'startDate.greaterThanOrEqual': opts.upcoming ? todayIso() : undefined,
    'isActive.equals': opts.activeOnly ? true : undefined,
    sort: 'startDate,asc',
    page: 0,
    size: opts.size,
  });
  return items;
}

/** /focus-groups: active groups by name, each with its next three linked events. */
export async function loadFocusGroups(backend: SfBackend, opts: { size?: number } = {}): Promise<{ groups: SfFocusGroupCard[]; total: number }> {
  const { items, total } = await getList<SfFocusGroup>(backend, '/api/focus-groups', {
    'isActive.equals': true,
    page: 0,
    size: opts.size ?? 50,
    sort: 'name,asc',
  });
  const groups = await Promise.all(
    items.map(async (g) => {
      const links = g.id ? await loadLinkedEvents(backend, g.id) : [];
      const ids = Array.from(new Set(links.map(linkEventId).filter(Boolean)));
      const events = await loadEvents(backend, ids, { size: 3, upcoming: true, activeOnly: true });
      return { ...g, description: parseFocusGroupDescription(g.description).description, events };
    }),
  );
  return { groups, total };
}

export async function loadFocusGroupBySlug(backend: SfBackend, slug: string): Promise<SfFocusGroup | null> {
  if (!slug) return null;
  const { items } = await getList<SfFocusGroup>(backend, '/api/focus-groups', { 'slug.equals': slug, size: 1 });
  return items[0] ?? null;
}

async function loadGallery(backend: SfBackend, links: LinkRow[], coverUrl: string | null, groupName: string): Promise<SfGalleryItem[]> {
  const byKey = new Map<string, SfGalleryItem>();
  if (coverUrl) byKey.set(coverUrl, { key: 'cover', fileUrl: coverUrl, title: `${groupName} cover`, altText: `${groupName} cover` });
  const push = (m: MediaRow) => {
    if (!m?.fileUrl) return;
    const type = String(m.eventMediaType || '').toUpperCase();
    if (type.includes('OFFICIAL') || type.includes('DOCUMENT')) return;
    if (byKey.has(m.fileUrl)) return;
    byKey.set(m.fileUrl, { key: String(m.id ?? m.fileUrl), fileUrl: m.fileUrl, title: m.title, description: m.description, altText: m.altText });
  };
  // 1) Media tagged to this group's event links.
  const tagged = await Promise.all(
    links
      .filter((l) => l.id && linkEventId(l))
      .map((l) =>
        getList<MediaRow>(backend, '/api/event-medias', {
          'eventId.equals': linkEventId(l),
          'eventFocusGroupId.equals': l.id,
          'isEventManagementOfficialDocument.equals': false,
          sort: 'updatedAt,desc',
          page: 0,
          size: 500,
        }),
      ),
  );
  tagged.forEach((r) => r.items.forEach(push));
  // 2) Public media of up to 12 linked events.
  const ids = Array.from(new Set(links.map(linkEventId).filter(Boolean))).slice(0, 12);
  const pub = await Promise.all(
    ids.map((eventId) =>
      getList<MediaRow>(backend, '/api/event-medias', {
        'eventId.equals': eventId,
        'isPublic.equals': true,
        'isEventManagementOfficialDocument.equals': false,
        sort: 'updatedAt,desc',
        size: 24,
      }),
    ),
  );
  pub.forEach((r) => r.items.forEach(push));
  return Array.from(byKey.values()).slice(0, 37);
}

async function loadPeople(backend: SfBackend, rows: MemberRow[], fallback: string, withEmail: boolean): Promise<SfFocusGroupPerson[]> {
  return Promise.all(
    rows.map(async (m, idx) => {
      const profileId = Number(m.userProfileId ?? m.user_profile_id) || 0;
      const p = profileId ? await getOne<ProfileRow>(backend, `/api/user-profiles/${profileId}`) : null;
      return {
        key: String(m.id ?? `${profileId}-${idx}`),
        displayName: personName(p, fallback),
        role: m.role ?? null,
        email: withEmail ? p?.email ?? null : null,
        imageUrl: p?.imageUrl ?? p?.profileImageUrl ?? null,
      };
    }),
  );
}

/** /focus-groups/[slug]: everything the detail page shows, for the given visitor. */
export async function loadFocusGroupDetail(backend: SfBackend, slug: string, userId: string | null): Promise<SfFocusGroupDetail | null> {
  const group = await loadFocusGroupBySlug(backend, slug);
  if (!group?.id) return null;
  const id = group.id;
  const name = group.name || 'Focus Group';
  const { description, extras } = parseFocusGroupDescription(group.description);
  const coverUrl = typeof group.coverImageUrl === 'string' && group.coverImageUrl.trim() ? group.coverImageUrl.trim() : null;

  const [links, count, profile] = await Promise.all([
    loadLinkedEvents(backend, id),
    getList<MemberRow>(backend, '/api/focus-group-members', { 'focusGroupId.equals': id, 'status.equals': 'ACTIVE', page: 0, size: 1 }),
    userId ? loadProfileByUserId(backend, userId) : Promise.resolve(null),
  ]);

  let membership: SfFocusGroupMembership | null = null;
  if (profile?.id) {
    const { items } = await getList<MemberRow>(backend, '/api/focus-group-members', {
      'focusGroupId.equals': id,
      'userProfileId.equals': profile.id,
      size: 1,
    });
    if (items[0]?.id) membership = { id: items[0].id, status: items[0].status ?? null, role: items[0].role ?? null };
  }
  const isPending = membership?.status === 'PENDING';
  const isActiveMember = !!membership && !isPending && (!membership.status || membership.status === 'ACTIVE');
  const showMemberGallery = extras.showMemberGalleryPublic === true || isActiveMember;

  const eventIds = Array.from(new Set(links.map(linkEventId).filter(Boolean)));
  const [events, gallery, organiserRows, memberRows] = await Promise.all([
    loadEvents(backend, eventIds, { size: 24, upcoming: true }),
    loadGallery(backend, links, coverUrl, name),
    getList<MemberRow>(backend, '/api/focus-group-members', { 'focusGroupId.equals': id, 'role.in': ['EXECUTIVE', 'ORGANISER'], size: 50 }),
    showMemberGallery
      ? getList<MemberRow>(backend, '/api/focus-group-members', { 'focusGroupId.equals': id, 'status.equals': 'ACTIVE', page: 0, size: 48, sort: 'createdAt,asc' })
      : Promise.resolve({ items: [] as MemberRow[], total: 0 }),
  ]);
  const [organisers, members] = await Promise.all([
    loadPeople(backend, organiserRows.items, 'Organiser', isActiveMember),
    loadPeople(backend, memberRows.items, 'Member', false),
  ]);

  return {
    group,
    description,
    extras,
    coverUrl,
    memberCount: count.total,
    events,
    gallery,
    organisers,
    members,
    showMemberGallery,
    viewer: { signedIn: !!userId, membership, isActiveMember, isPending },
  };
}
