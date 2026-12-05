export type FacilityRateType = 'HOURLY' | 'HALF_DAY' | 'FULL_DAY' | 'CUSTOM';

export type FacilityBookingStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'DENIED'
  | 'DEPOSIT_PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED';

export interface FacilitySpaceDTO {
  id?: number | null;
  tenantId: string;
  name: string;
  slug: string;
  description?: string | null;
  capacity?: number | null;
  addressText?: string | null;
  imageUrlsJson?: string | null;
  isActive?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
  schoolFacilityId?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FacilityRatePlanDTO {
  id?: number | null;
  tenantId: string;
  facilitySpaceId: number;
  rateType: FacilityRateType;
  amount: number;
  currency: string;
  minHours?: number | null;
  depositAmount: number;
  isActive?: boolean;
  label?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FacilityBlackoutDTO {
  id?: number | null;
  tenantId: string;
  facilitySpaceId?: number | null;
  startAt: string;
  endAt: string;
  reason?: string | null;
  allDay?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface FacilityBookingDTO {
  id?: number | null;
  tenantId: string;
  facilitySpaceId: number;
  ratePlanId?: number | null;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string | null;
  organizationName?: string | null;
  purpose?: string | null;
  startAt: string;
  endAt: string;
  status: FacilityBookingStatus;
  quotedAmount: number;
  depositAmount: number;
  currency: string;
  stripePaymentIntentId?: string | null;
  stripeChargeId?: string | null;
  adminNotes?: string | null;
  userProfileId?: number | null;
  answersJson?: string | null;
  depositDueAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FacilityAvailabilityIntervalDTO {
  type: 'BOOKING' | 'BLACKOUT' | string;
  refId?: number;
  startAt: string;
  endAt: string;
  label?: string | null;
  status?: string | null;
}

export interface FacilityDepositIntentDTO {
  bookingId: number;
  paymentIntentId?: string;
  clientSecret?: string;
  publishableKey?: string;
  amount: number;
  currency: string;
  status: string;
}
