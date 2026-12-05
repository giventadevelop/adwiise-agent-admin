import { unstable_noStore } from 'next/cache';
import type { Metadata } from 'next';
import StatusPanel from '../manual-checkout/StatusPanel';
import type { SfBackend } from '../core/backend';
import { loadSponsor, loadSponsorDetail, loadSponsors } from './data';
import SponsorsDirectory from './SponsorsDirectory';
import SponsorDetailView from './SponsorDetailView';

export interface SponsorsOptions {
  basePath?: string;
  pageSize?: number;
}

type IdParams = Promise<{ id: string }> | { id: string };

/** Body of /sponsors. The site keeps its own hero around it. */
export async function SponsorsList({ backend, options }: { backend: SfBackend; options?: SponsorsOptions }) {
  unstable_noStore();
  const sponsors = await loadSponsors(backend);
  return <SponsorsDirectory sponsors={sponsors} basePath={options?.basePath} pageSize={options?.pageSize} />;
}

/** /sponsors/[id], shared by every satellite. */
export async function SponsorDetailPage({ params, backend, options }: { params: IdParams; backend: SfBackend; options?: SponsorsOptions }) {
  unstable_noStore();
  const { id } = await params;
  const base = options?.basePath ?? '/sponsors';
  const detail = await loadSponsorDetail(backend, id);
  if (!detail) {
    return (
      <StatusPanel
        tone="neutral"
        title="Sponsor Not Found"
        message="We couldn't find this sponsor. It may no longer be active."
        actions={[{ href: base, label: 'All Sponsors', variant: 'primary' }]}
      />
    );
  }
  return <SponsorDetailView detail={detail} basePath={base} />;
}

/** generateMetadata for /sponsors/[id]. */
export async function sponsorMetadata(backend: SfBackend, params: IdParams): Promise<Metadata> {
  const { id } = await params;
  const s = await loadSponsor(backend, id).catch(() => null);
  if (!s) return { title: 'Sponsor' };
  const title = s.name || 'Sponsor';
  const description = (s.tagline || s.description || `${title}, a partner supporting our community.`).slice(0, 160);
  const image = s.bannerImageUrl?.trim() || s.logoUrl?.trim() || undefined;
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
  };
}
