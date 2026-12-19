import type { TenantSiteType } from '@/types/profileSite';

/** Per-tenant website/domain summary derived from satellite_domain. */
export interface TenantWebsiteSummaryDTO {
  tenantId: string;
  hostname?: string | null;
  domain?: string | null;
  displayName?: string | null;
  enabled?: boolean | null;
}

/**
 * DTO for tenant organization details.
 * Matches backend OpenAPI schema.
 */
export interface TenantOrganizationDTO {
  id?: number;
  /** Super admin suspension for every tenant ID this organization owns. See src/lib/tenantSuspension. */
  websiteSuspended?: boolean | null;
  dashboardSuspended?: boolean | null;
  suspensionReason?: string | null;
  suspendedAt?: string | null;
  /** Website tenant ids stored on tenant_settings for this organization. */
  websiteTenantIds?: string[];
  /** Per-tenant website domain summaries derived from satellite_domain. */
  websiteSites?: TenantWebsiteSummaryDTO[];
  /** @deprecated Organizations no longer store a tenant id. Present only on older responses. */
  tenantId?: string;
  organizationName: string;
  /** Website hostname. Null when the organization does not have one. Unique when set. */
  domain?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  logoUrl?: string;
  contactEmail: string;
  contactPhone?: string;
  /** Person to reach at this organization. Pending means the name has not been entered yet. */
  contactPersonName: string;
  subscriptionPlan?: string;
  subscriptionStatus?: string;
  subscriptionStartDate?: string; // YYYY-MM-DD
  subscriptionEndDate?: string;   // YYYY-MM-DD
  monthlyFeeUsd?: number | null;
  /** ORGANIZATION bills every website once. PER_TENANT bills each website on its own. */
  billingScope?: 'ORGANIZATION' | 'PER_TENANT' | null;
  stripeCustomerId?: string;
  /** Stripe subscription id for the tenant platform subscription (gas station billing) */
  stripeSubscriptionId?: string | null;
  isActive?: boolean;
  description?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  stateProvince?: string | null;
  zipCode?: string | null;
  country?: string | null;
  websiteUrl?: string | null;
  /** Product archetype. Shops use RETAIL. The pack is retailerTypeCode. */
  /**
   * Display-only: product archetype from linked tenant_settings (not persisted on organization).
   */
  siteType?: TenantSiteType;
  /** Shop pack when website site_type is RETAIL: GAS_STATION, LIQUOR_STORE, DUNKIN_DONUTS, SEVEN_ELEVEN, RESTAURANT, or CLINIC. */
  retailerTypeCode?: string;
  /** Optional size-band override. Empty means the band is computed from the location count. */
  retailerSizeBandCode?: string;
  /** Optional theme/template variant within a site_type */
  siteTemplateVersion?: string;
  /** Client organization that owns this website. Empty when this row is the client. */
  parentOrganizationId?: number | null;
  createdAt: string; // ISO date-time
  updatedAt: string; // ISO date-time
}

/**
 * DTO for tenant settings.
 * Matches backend OpenAPI schema.
 */
export interface TenantSettingsDTO {
  id?: number;
  tenantId: string;
  /** Product archetype for this website (per tenant_id). */
  siteType?: TenantSiteType;
  /** Super admin suspension for this one tenant ID. See src/lib/tenantSuspension. */
  websiteSuspended?: boolean | null;
  dashboardSuspended?: boolean | null;
  suspensionReason?: string | null;
  suspendedAt?: string | null;
  /**
   * Super admin feature switches (see src/lib/tenantFeatureSwitches.ts). Missing (undefined) while the
   * backend or database does not have the columns yet.
   */
  facilityRentalsEnabled?: boolean | null;
  guestCheckoutEnabled?: boolean | null;
  /** Git repository URL for the project that belongs to this tenant. Empty when no dedicated repo exists. */
  repositoryUrl?: string | null;
  /** Local project folder path or folder name for this tenant. */
  repositoryProjectFolder?: string | null;
  allowUserRegistration?: boolean;
  requireAdminApproval?: boolean;
  enableWhatsappIntegration?: boolean;
  enableEmailMarketing?: boolean;
  whatsappApiKey?: string;
  emailProviderConfig?: string;
  maxEventsPerMonth?: number;
  maxAttendeesPerEvent?: number;
  enableGuestRegistration?: boolean;
  maxGuestsPerAttendee?: number;
  defaultEventCapacity?: number;
  platformFeePercentage?: number;
  customCss?: string;
  customJs?: string;
  showEventsSectionInHomePage?: boolean;
  showTeamMembersSectionInHomePage?: boolean;
  showSponsorsSectionInHomePage?: boolean;
  showAssociateOrBusinessPartnersSectionInHomePage?: boolean | null;
  showLeagueStandingsSectionInHomePage?: boolean;
  showHeaderLeagues?: boolean;
  showNewsAdvertisements?: boolean;
  isMembershipSubscriptionEnabled?: boolean;
  /** Stripe account for membership payments: PLATFORM (ours) or TENANT (the tenant's own). */
  membershipStripeAccountMode?: 'PLATFORM' | 'TENANT';
  // Enhanced WhatsApp Integration Fields
  whatsappPhoneNumber?: string;
  twilioAccountSid?: string;
  /** Write-only: a new token to save (stored encrypted). The API never returns it; see twilioAuthTokenSet. */
  twilioAuthToken?: string;
  /** Read-only: a Twilio auth token is saved for this tenant. */
  twilioAuthTokenSet?: boolean;
  /** WhatsApp number that sends, e.g. whatsapp:+15558394609 (own account), or a platform sender. */
  twilioWhatsappFrom?: string;
  /** PLATFORM = shared platform sender, TENANT = this tenant's own Twilio account. */
  whatsappSenderMode?: 'PLATFORM' | 'TENANT';
  /** Read-only: last successful Test connection with the tenant's own account. */
  whatsappCredentialsVerifiedAt?: string | null;
  enableWhatsappNotifications?: boolean;
  enableWhatsappMarketing?: boolean;
  whatsappDefaultTemplate?: string;
  whatsappMaxMessagesPerDay?: number;
  whatsappRateLimit?: number;
  whatsappWebhookUrl?: string;
  whatsappWebhookToken?: string;
  emailFooterHtmlUrl?: string; // S3 URL for email footer HTML file
  emailHeaderImageUrl?: string; // S3 URL for email header image
  /** Shared facility-rentals campus hero (all spaces); emails/page fall back here. */
  facilityRentalsHeroImageUrl?: string;
  logoImageUrl?: string; // S3 URL for tenant logo image
  primaryColor?: string;
  secondaryColor?: string;
  /** Ordered tenant default hero image URLs (parsed from JSON when returned by API). */
  defaultHeroImageUrls?: string[];
  /** JSON array string of default hero URLs (backend column). */
  defaultHeroImageUrlsJson?: string;
  defaultHeroDisplayMode?: 'slideshow' | 'random' | 'single';
  /** When true, tenant default slides append after event hero images in the homepage carousel. */
  defaultHeroIncludeWithEvents?: boolean;
  /** Max tenant default slides on homepage when slides are marked active (1-6). */
  defaultHeroMaxDisplayCount?: number;
  /** When true, upcoming events with hero media appear in the homepage hero slideshow. */
  displayEventHeroImages?: boolean;
  /**
   * Homepage edge-cache busting counter. Admin "Refresh cache records" bumps this
   * so clients refetch homepage payloads (see homepageCacheKeys helpers).
   */
  homepageCacheVersion?: number;
  /** When true, render Google AdSense ad regions on this tenant's public site */
  enableGoogleAdsense?: boolean;
  /** AdSense publisher ID (ca-pub-...) */
  googleAdsensePublisherId?: string;
  /** JSON map of layout region id → ad slot id */
  googleAdsensePlacementsJson?: string;
  // Personal profile homepage section flags (PERSONAL_PROFILE / HYBRID site types)
  showPublicProfileHeroSection?: boolean;
  showProfileWritingsSection?: boolean;
  showProfileAchievementsSection?: boolean;
  showProfileAffiliationsSection?: boolean;
  showProfileMediaDownloadsSection?: boolean;
  showProfileContactSection?: boolean;
  showProfileProjectsSection?: boolean;
  showProfileServicesSection?: boolean;
  showProfileFamilySection?: boolean;
  showProfilePortfolioSection?: boolean;
  showProfileStatsSection?: boolean;
  showProfileBookingSection?: boolean;
  // Header menu visibility (null = app default: legacy items ON; news/downloads/links/services/catalogs OFF)
  showHeaderHome?: boolean | null;
  showHeaderAbout?: boolean | null;
  showHeaderEvents?: boolean | null;
  showHeaderFeatures?: boolean | null;
  showHeaderCalendar?: boolean | null;
  showHeaderGallery?: boolean | null;
  showHeaderContact?: boolean | null;
  showHeaderNews?: boolean | null;
  showHeaderDownloads?: boolean | null;
  showHeaderLinks?: boolean | null;
  showHeaderServices?: boolean | null;
  showHeaderAchievements?: boolean | null;
  showHeaderAffiliations?: boolean | null;
  showHeaderAssociateOrBusinessPartners?: boolean | null;
  showHeaderClientTestimonials?: boolean | null;
  showHeaderProjects?: boolean | null;
  showHeaderFamily?: boolean | null;
  showHeaderBooking?: boolean | null;
  /** When true, public header may show the featured published tournament. Sports tenants. */
  showHeaderTournament?: boolean | null;
  // Gas station COO module (GAS_STATION site type)
  /** Master on/off for the gas station admin module for this tenant */
  enableGasStationModule?: boolean;
  /** Base URL of the external AI engine deployment (invoked server-side only) */
  gasAiEngineBaseUrl?: string;
  /** Secrets-manager reference to the AI engine API key (never the raw key) */
  gasAiEngineApiKeyRef?: string;
  /** Token the AI engine presents on write-back callbacks */
  gasAiEngineWebhookToken?: string;
  /** Local hour (0-23) the morning brief is expected/delivered */
  gasDailyBriefHourLocal?: number;
  enableRetailModule?: boolean;
  enableVcard?: boolean;
  retailAiEngineBaseUrl?: string;
  retailAiEngineApiKeyRef?: string;
  retailAiEngineWebhookToken?: string;
  retailDailyBriefHourLocal?: number;
  // Contact fields for this tenant ID (website): email, phone and postal address
  /** @deprecated v2.0 — canonical source is tenant_organization; read fallback only */
  description?: string | null;
  /** Postal address for this tenant ID. The organization address lives on tenant_organization. */
  addressLine1?: string;
  addressLine2?: string;
  city?: string | null;
  phoneNumber?: string;
  zipCode?: string;
  country?: string;
  stateProvince?: string;
  email?: string;
  /** Public name for this tenant ID. */
  tenantName?: string;
  /** Public WhatsApp link, for example https://api.whatsapp.com/send?phone=9188934773 */
  whatsappUrl?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  youtubeUrl?: string;
  tiktokUrl?: string;
  /** Registrar name, domain, name servers, and URL or domain forwarding notes. */
  registrarNotes?: string | null;
  createdAt: string; // ISO date-time
  updatedAt: string; // ISO date-time
  tenantOrganization?: TenantOrganizationDTO;
}

/**
 * Form DTO for tenant organization creation/editing.
 * Omits fields that are auto-generated or supplied by the system.
 */
export type TenantOrganizationFormDTO = Omit<TenantOrganizationDTO, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Form DTO for tenant settings creation/editing.
 * Omits fields that are auto-generated or supplied by the system.
 */
export type TenantSettingsFormDTO = Omit<TenantSettingsDTO, 'id' | 'createdAt' | 'updatedAt' | 'tenantOrganization'> & {
  /** Required when creating settings. The website tenant id is entered separately. */
  organizationId?: number;
};

/**
 * Filter options for tenant organization list
 */
export interface TenantOrganizationFilters {
  search?: string;
  /** Partial match on tenantId (tenantId.contains) — used by typeahead. */
  tenantIdContains?: string;
  /** When set, scopes list to this tenant (tenantId.equals). */
  tenantId?: string;
  subscriptionStatus?: string;
  isActive?: boolean;
  sortBy?: 'organizationName' | 'createdAt' | 'subscriptionStatus';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Filter options for tenant settings list (JHipster-style criteria on /api/tenant-settings).
 * `tenantId` scopes with `tenantId.equals` only when non-empty (e.g. from ?tenant=).
 */
export interface TenantSettingsFilters {
  /** @deprecated use tenantIdContains */
  search?: string;
  tenantId?: string;
  tenantIdContains?: string;
  /** Matches tenant ID, organization name, email, phone and address fields at once. */
  searchContains?: string;
  idEquals?: number;
  emailContains?: string;
  phoneNumberContains?: string;
  countryContains?: string;
  stateProvinceContains?: string;
  addressLine1Contains?: string;
  /** Resolved via /api/tenant-organizations then tenantId.in on settings (nested org criteria not used). */
  organizationNameContains?: string;
  allowUserRegistration?: boolean;
  requireAdminApproval?: boolean;
  enableWhatsappIntegration?: boolean;
  enableEmailMarketing?: boolean;
  enableGuestRegistration?: boolean;
  isMembershipSubscriptionEnabled?: boolean;
  sortBy?: 'tenantId' | 'createdAt' | 'updatedAt' | 'id' | 'maxEventsPerMonth';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Pagination parameters
 */
export interface PaginationParams {
  page: number;
  pageSize: number;
}

/**
 * API response for paginated lists
 */
export interface PaginatedResponse<T> {
  data: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

