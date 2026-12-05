import { getList, getOne, type SfBackend } from '../core/backend';
import type { SfSponsor, SfSponsorDetail, SfSponsorMedia } from './types';

/** Fields the public sponsor search looks in (same list on every site). */
export function sponsorSearchFields(s: SfSponsor): Array<string | number | null | undefined> {
  return [s.searchText, s.name, s.companyName, s.tagline, s.description, s.type, s.id];
}

/** Active sponsors of the site's tenant, by priorityRanking. */
export async function loadSponsors(backend: SfBackend, max = 500): Promise<SfSponsor[]> {
  const { items } = await getList<SfSponsor>(backend, '/api/event-sponsors', {
    'isActive.equals': true,
    sort: 'priorityRanking,asc',
    size: max,
  });
  return items;
}

/** One active sponsor of this tenant, or null (another tenant's id is treated as not found). */
export async function loadSponsor(backend: SfBackend, id: string | number): Promise<SfSponsor | null> {
  const n = Number(id);
  if (!Number.isFinite(n) || n <= 0) return null;
  const sponsor = await getOne<SfSponsor>(backend, `/api/event-sponsors/${n}`);
  if (!sponsor) return null;
  if (sponsor.tenantId && sponsor.tenantId !== backend.tenantId()) return null;
  if (sponsor.isActive === false) return null;
  return sponsor;
}

/** Sponsor plus its banner and gallery media. */
export async function loadSponsorDetail(backend: SfBackend, id: string | number): Promise<SfSponsorDetail | null> {
  const sponsor = await loadSponsor(backend, id);
  if (!sponsor?.id) return null;
  const { items } = await getList<SfSponsorMedia>(backend, '/api/event-medias', {
    'sponsorId.equals': sponsor.id,
    sort: 'priorityRanking,asc',
    size: 100,
  });
  const media = items.filter((m) => m.fileUrl?.trim());
  const banner = media.find((m) => m.eventMediaType === 'SPONSOR_BANNER');
  const bannerUrl = banner?.fileUrl?.trim() || sponsor.bannerImageUrl?.trim() || null;
  const gallery = media.filter((m) => m.eventMediaType !== 'SPONSOR_BANNER' && m.fileUrl !== bannerUrl);
  return { sponsor, bannerUrl, gallery };
}

export function websiteHref(url?: string | null): string | null {
  const u = url?.trim();
  if (!u) return null;
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}
