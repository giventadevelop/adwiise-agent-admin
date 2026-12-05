/** Public fields of an event sponsor (backend EventSponsorsDTO). */
export interface SfSponsor {
  id?: number;
  tenantId?: string;
  name: string;
  type?: string | null;
  searchText?: string | null;
  companyName?: string | null;
  tagline?: string | null;
  description?: string | null;
  websiteUrl?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  logoUrl?: string | null;
  heroImageUrl?: string | null;
  bannerImageUrl?: string | null;
  isActive?: boolean | null;
  priorityRanking?: number | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  twitterUrl?: string | null;
  linkedinUrl?: string | null;
  youtubeUrl?: string | null;
  tiktokUrl?: string | null;
}

export interface SfSponsorMedia {
  id?: number;
  title?: string | null;
  altText?: string | null;
  fileUrl?: string | null;
  contentType?: string | null;
  eventMediaType?: string | null;
}

export interface SfSponsorDetail {
  sponsor: SfSponsor;
  /** SPONSOR_BANNER media first, then sponsor.bannerImageUrl. */
  bannerUrl: string | null;
  /** Sponsor media without the banner. */
  gallery: SfSponsorMedia[];
}
