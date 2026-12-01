/**
 * Site archetype for tenant_organization.site_type
 */
/** Organization site type. Codes come from the retailer_type catalog. */
export type TenantSiteType = string;

export type ProfileWritingType = 'ORIGINAL' | 'REPUBLISHED' | 'EXTERNAL_LINK';
export type ProfileWritingStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type ProfileAchievementCategory = 'AWARD' | 'HONOR' | 'SPEAKING' | 'EDUCATION' | 'OTHER';
export type ProfileMediaKind = 'DOCUMENT' | 'VIDEO' | 'PODCAST' | 'PRESS' | 'OTHER';
export type ProfileServiceCategory =
  | 'TAX'
  | 'FINANCIAL'
  | 'LEGAL'
  | 'CONSULTING'
  | 'COACHING'
  | 'TECHNOLOGY'
  | 'HEALTHCARE'
  | 'EDUCATION'
  | 'CREATIVE'
  | 'SPORTS'
  | 'OTHER';
export type ProfileServicePriceUnit = 'HOUR' | 'SESSION' | 'PROJECT' | 'MONTH' | 'YEAR' | 'CUSTOM';

export interface PublicProfileDTO {
  id?: number | null;
  tenantId: string;
  displayName: string;
  tagline?: string;
  headline?: string;
  bioMarkdown?: string;
  profileImageUrl?: string;
  coverImageUrl?: string;
  location?: string;
  languages?: string;
  publicSlug?: string;
  contactEmail?: string;
  contactFormEnabled?: boolean;
  /** Calendly / booking page URL for collaboration CTA */
  bookingUrl?: string;
  /** Who hosts bookingUrl. Empty is detected from the link (calendly.com, cal.com) or kept as a plain link. */
  bookingProvider?: BookingProvider | '' | null;
  /** How the site shows the booking page. */
  bookingDisplayMode?: BookingDisplayMode | null;
  linkedinUrl?: string;
  twitterUrl?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  websiteUrl?: string;
  cvDocumentUrl?: string;
  metaTitle?: string;
  metaDescription?: string;
  isPublished?: boolean;
  ownerUserProfileId?: number | null;
  /** profile_pack code (ATHLETE, PHOTOGRAPHER, ...). Empty is the generic profile. */
  profilePackCode?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProfileWritingDTO {
  id?: number | null;
  tenantId: string;
  title: string;
  slug?: string;
  excerpt?: string;
  body?: string;
  featuredImageUrl?: string;
  writingType?: ProfileWritingType;
  externalUrl?: string;
  publicationName?: string;
  publishedAt?: string;
  status?: ProfileWritingStatus;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProfileAchievementDTO {
  id?: number | null;
  tenantId: string;
  title: string;
  description?: string;
  achievementDate?: string;
  category?: ProfileAchievementCategory;
  /** Shared achievement_category row (medal, title, record...) */
  achievementCategoryId?: number | null;
  competitionName?: string;
  /** Short result such as Gold, 1st, Finalist, 10.21 s */
  resultLabel?: string;
  location?: string;
  issuer?: string;
  url?: string;
  /** Badge, certificate, or photo URL (varchar 1024 in DB) */
  imageUrl?: string;
  displayOrder?: number;
  isFeatured?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProfileAffiliationDTO {
  id?: number | null;
  tenantId: string;
  organizationName: string;
  role?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  logoUrl?: string;
  url?: string;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProfileMediaAssetDTO {
  id?: number | null;
  tenantId: string;
  title: string;
  description?: string;
  /** Cover / preview image for the download card (varchar 1024 in DB) */
  coverImageUrl?: string;
  fileUrl: string;
  fileType?: string;
  /** Semantic kind for talks strip vs downloads (DOCUMENT default) */
  mediaKind?: ProfileMediaKind;
  fileSizeBytes?: number;
  displayOrder?: number;
  isDownloadable?: boolean;
  requiresEmail?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Case-study / project card for personal profile homepage */
export interface ProfileProjectDTO {
  id?: number | null;
  tenantId: string;
  title: string;
  slug?: string;
  summary?: string;
  coverImageUrl?: string;
  role?: string;
  /** JSON object or array of metric labels/values, e.g. [{"label":"Users","value":"10k"}] */
  outcomeMetricsJson?: string;
  projectUrl?: string;
  clientName?: string;
  projectDate?: string;
  /** Gallery album holding this project's photos */
  galleryAlbumId?: number | null;
  displayOrder?: number;
  isFeatured?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Season or career number on a personal profile site (athlete pack) */
export interface ProfileStatDTO {
  id?: number | null;
  tenantId: string;
  publicProfileId: number;
  sportsCategoryId?: number | null;
  /** e.g. 2025-26 or Career */
  seasonLabel?: string;
  statLabel: string;
  statValue: string;
  displayOrder?: number;
  isFeatured?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Row of the profile_pack catalog */
export interface ProfilePackDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  hint?: string | null;
  siteTypeCode?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}

export interface ProfileOutcomeMetric {
  label: string;
  value: string;
}

/** Professional service offered by a PERSONAL_PROFILE / HYBRID individual */
export interface ProfileServiceDTO {
  id?: number | null;
  tenantId: string;
  title: string;
  slug?: string;
  summary?: string;
  description?: string;
  category?: ProfileServiceCategory;
  coverImageUrl?: string;
  priceFrom?: number | null;
  priceUnit?: ProfileServicePriceUnit | null;
  currency?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  displayOrder?: number;
  isFeatured?: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type ProfileAudienceContactSource =
  | 'SUBSCRIBE_FORM'
  | 'CONTACT_FORM'
  | 'CSV_IMPORT'
  | 'GATED_DOWNLOAD'
  | 'ADMIN_MANUAL'
  | 'BOOKING';

export type ProfileAudienceContactOptInStatus = 'OPTED_IN' | 'OPTED_OUT' | 'PENDING';

export interface ProfileAudienceContactDTO {
  id?: number | null;
  tenantId: string;
  publicProfileId: number;
  email: string;
  firstName?: string;
  lastName?: string;
  source: ProfileAudienceContactSource;
  optInStatus: ProfileAudienceContactOptInStatus;
  unsubscribeToken?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type BookingProvider = 'CALENDLY' | 'CAL_COM' | 'GOOGLE' | 'MICROSOFT' | 'OTHER';
export type BookingDisplayMode = 'BUTTON' | 'INLINE' | 'POPUP';
export type ProfileAppointmentStatus = 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';

/** An appointment booked with the site owner (copied from the owner's Calendly, or typed in the admin). */
export interface ProfileAppointmentDTO {
  id?: number | null;
  tenantId: string;
  publicProfileId?: number | null;
  profileServiceId?: number | null;
  audienceContactId?: number | null;
  source?: 'CALENDLY' | 'ADMIN_MANUAL';
  status?: ProfileAppointmentStatus;
  externalEventUri?: string | null;
  externalInviteeUri?: string | null;
  eventTypeUri?: string | null;
  eventTypeName?: string | null;
  inviteeName?: string | null;
  inviteeEmail: string;
  inviteePhone?: string | null;
  startAt: string;
  endAt: string;
  inviteeTimeZone?: string | null;
  locationType?: string | null;
  locationValue?: string | null;
  /** JSON [{"question":"...","answer":"..."}] */
  answersJson?: string | null;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  rescheduleUrl?: string | null;
  cancelUrl?: string | null;
  ownerNotes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** The owner's Calendly connection. The token is never returned. */
export interface ProfileBookingIntegrationDTO {
  id?: number | null;
  tenantId: string;
  publicProfileId?: number | null;
  provider: 'CALENDLY';
  status: 'CONNECTED' | 'ERROR' | 'DISCONNECTED';
  accountEmail?: string | null;
  accountTimeZone?: string | null;
  externalUserUri?: string | null;
  externalOrganizationUri?: string | null;
  webhookSubscriptionUri?: string | null;
  lastSyncedAt?: string | null;
  lastError?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProfileAudienceBulkImportResultDTO {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
}

export const TENANT_SITE_TYPE_LABELS: Record<string, string> = {
  EVENT_ORG: 'Event organization',
  SPORTS_TEAM: 'Sports team',
  MUSIC_BAND: 'Music band',
  CHURCH_ORG: 'Church / organization',
  PERSONAL_PROFILE: 'Personal profile / portfolio',
  HYBRID: 'Hybrid (profile + events)',
  RETAIL: 'Retail',
  SCHOOL: 'School',
  GAS_STATION: 'Gas station (AI COO)',
  GAS_STATION_ENT: 'Gas station enterprise',
  LIQUOR_STORE: 'Liquor store',
  DUNKIN_DONUTS: 'Dunkin',
  SEVEN_ELEVEN: 'Seven-Eleven',
  RESTAURANT: 'Restaurant',
  CLINIC: 'Clinic',
};
