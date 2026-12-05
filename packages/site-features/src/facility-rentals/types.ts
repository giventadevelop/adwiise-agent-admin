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
  /** JSON array of image URLs. */
  imageUrlsJson?: string | null;
  isActive?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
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
  createdAt?: string;
  updatedAt?: string;
}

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
}

/** Body of POST /api/facility-bookings for a public request (status REQUESTED). */
export type SfFacilityBookingCreate = Omit<SfFacilityBooking, 'id' | 'createdAt' | 'updatedAt'>;

export type SfFacilityBookingResult =
  | { ok: true; bookingId: number | null }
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
  | 'endAt';

export interface FacilityRentalsOptions {
  /** Show the phone field (default true). */
  showPhoneField?: boolean;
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
  /** Currency shown when a rate plan has none (default USD). */
  currency?: string;
}
