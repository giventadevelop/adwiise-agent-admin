/**
 * Facility rentals: the backend rows the public page reads and writes (mirrors the hub's
 * src/types/facility.ts) and the shapes the booking form sends. No hub imports.
 */

export type SfFacilityRateType = 'HOURLY' | 'HALF_DAY' | 'FULL_DAY' | 'CUSTOM' | string;

export type SfFacilityBookingStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'DENIED'
  | 'DEPOSIT_PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED'
  | string;

/** facility_spaces row (a hall, room or field the tenant rents out). */
export interface SfFacilitySpace {
  id?: number | null;
  tenantId?: string;
  name: string;
  slug?: string;
  description?: string | null;
  capacity?: number | null;
  addressText?: string | null;
  /** Public contact for questions about this space (facility_space.contact_phone). */
  contactPhone?: string | null;
  /** Public contact email for this space (facility_space.contact_email). */
  contactEmail?: string | null;
  /** JSON array of image URLs. */
  imageUrlsJson?: string | null;
  /** Optional branding image used in emails and public/hub facility page heroes. */
  emailHeaderImageUrl?: string | null;
  /** IANA timezone for availability calendar (e.g. America/New_York). */
  timezone?: string | null;
  isActive?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
  /** OFF | MANUAL_ONLY | STRIPE_ONLY | HYBRID — Stripe paths reserved for later. */
  paymentFlowMode?: string | null;
  manualPaymentEnabled?: boolean | null;
  /** Amenity codes ticked in the admin space editor (labels come from the amenity catalog). */
  amenityCodes?: string[] | null;
  /** Tenant gallery album with walkthrough photos for this space. */
  galleryAlbumId?: number | null;
}

/** facility_amenity_catalog row: code → visitor-facing label. */
export interface SfFacilityAmenityCatalog {
  code: string;
  label: string;
  hint?: string | null;
  sortOrder?: number | null;
}

/** One public photo from the space's gallery album. */
export interface SfFacilityAlbumMedia {
  id?: number | null;
  fileUrl: string;
  title?: string | null;
  altText?: string | null;
}

/** facility_rate_plans row (price of a space per hour, half day, full day...). */
export interface SfFacilityRatePlan {
  id?: number | null;
  tenantId?: string;
  facilitySpaceId: number;
  rateType: SfFacilityRateType;
  amount: number;
  currency?: string;
  minHours?: number | null;
  depositAmount: number;
  isActive?: boolean;
  label?: string | null;
}

/** facility_bookings row as created by a public request. */
export interface SfFacilityBooking {
  id?: number | null;
  tenantId: string;
  facilitySpaceId: number;
  ratePlanId?: number | null;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string | null;
  organizationName?: string | null;
  purpose?: string | null;
  /** ISO date-time. */
  startAt: string;
  /** ISO date-time. */
  endAt: string;
  status: SfFacilityBookingStatus;
  quotedAmount: number;
  depositAmount: number;
  currency: string;
  /**
   * Optional offline method chosen on the public form (not a DB column).
   * Forwarded so staff booking emails can show Zelle/Venmo/etc.
   */
  manualPaymentMethodType?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Enabled offline method shown on the booking form (Zelle / Venmo / …). */
export interface SfFacilityManualPaymentMethodOption {
  paymentMethodType: string;
  payeeName?: string | null;
  paymentHandle?: string | null;
  instructions?: string | null;
  isEnabled?: boolean | null;
}

/** Client-callable loader for enabled manual methods on a space. */
export type SfFacilityLoadManualPaymentMethods = (
  spaceId: number,
) => Promise<SfFacilityManualPaymentMethodOption[]>;

/** What the browser sends. Prices are never taken from here: the server reads the rate plan. */
export interface SfFacilityBookingRequest {
  facilitySpaceId: number;
  ratePlanId?: number | null;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string | null;
  organizationName?: string | null;
  purpose?: string | null;
  /** ISO date-time (the form converts the visitor's local time). */
  startAt: string;
  /** ISO date-time. */
  endAt: string;
  /**
   * Chosen offline method (e.g. ZELLE_MANUAL) when the space is MANUAL_ONLY / HYBRID.
   * Hub creates the facility MP after the booking when this is set.
   */
  manualPaymentMethodType?: string | null;
}

/** Body of POST /api/facility-bookings for a public request (status REQUESTED). */
export type SfFacilityBookingCreate = Omit<SfFacilityBooking, 'id' | 'createdAt' | 'updatedAt'>;

export type SfFacilityBookingResult =
  | { ok: true; bookingId: number | null; manualPaymentCreated?: boolean }
  | { ok: false; error: string; fieldErrors?: Partial<Record<SfFacilityBookingField, string>> };

export type SfFacilityBookingField =
  | 'facilitySpaceId'
  | 'ratePlanId'
  | 'requesterName'
  | 'requesterEmail'
  | 'requesterPhone'
  | 'organizationName'
  | 'purpose'
  | 'startAt'
  | 'endAt'
  | 'manualPaymentMethodType';

/** Busy window from GET /api/facility-spaces/{id}/availability?from&to */
export interface SfFacilityAvailabilityInterval {
  type: 'BOOKING' | 'BLACKOUT' | string;
  refId?: number;
  startAt: string;
  endAt: string;
  label?: string | null;
  status?: string | null;
}

/** Client-callable loader (site 'use server' action closed over tenant). */
export type SfFacilityLoadAvailability = (
  spaceId: number,
  from: string,
  to: string,
) => Promise<SfFacilityAvailabilityInterval[]>;

export interface FacilityRentalsOptions {
  /** Show the phone field (default true). */
  showPhoneField?: boolean;
  /** Require phone when the phone field is shown (default true). */
  requirePhoneField?: boolean;
  /** Show the organization field (default true). */
  showOrganizationField?: boolean;
  /** Require a rate plan when the chosen space has any (default false). */
  requireRatePlan?: boolean;
  /** Text of the success panel. `{id}` is replaced with the request number. */
  successMessage?: string;
  /** Page heading (default "Facility Rentals"). */
  title?: string;
  /** Text under the heading. */
  intro?: string;
  /** Hide the package's heading block when the site already shows a hero (default false). */
  hideHero?: boolean;
  /**
   * Campus / facility page banner from tenant_settings.facilityRentalsHeroImageUrl
   * (admin Facilities → Spaces upload). Preferred over per-space branding for the top hero.
   */
  facilityRentalsHeroImageUrl?: string | null;
  /** Currency shown when a rate plan has none (default USD). */
  currency?: string;
  /**
   * Base path for facility manual checkout after a successful request
   * (e.g. `/facilities/manual-checkout` or `/t/{tenantId}/facilities/manual-checkout`).
   * When set and the space is MANUAL_ONLY/HYBRID, the success panel links here.
   */
  manualCheckoutPath?: string;
  /**
   * Load enabled offline payment methods for the selected space (hub/satellite server action).
   * When provided and the space is MANUAL_ONLY/HYBRID, the form shows method radios.
   */
  loadManualPaymentMethods?: SfFacilityLoadManualPaymentMethods;
  /** Amenity catalog used to label `space.amenityCodes` (unknown codes are humanized). */
  amenityCatalog?: SfFacilityAmenityCatalog[];
  /** Load photos of the selected space's gallery album (site 'use server' action). */
  loadAlbumMedia?: (albumId: number) => Promise<SfFacilityAlbumMedia[]>;
  /**
   * Preselect a public space by its slug (hub URL `/t/{tenantId}/facilities/{slug}`).
   * Ignored when no public space matches. Other spaces stay in the list.
   */
  initialSpaceSlug?: string | null;
}
