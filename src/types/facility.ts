/** Re-declare locally to avoid circular imports with `@/types` index. */
export type ManualPaymentMethodType =
  | 'ZELLE_MANUAL'
  | 'VENMO_MANUAL'
  | 'CASH_APP_MANUAL'
  | 'CASH'
  | 'CHECK'
  | 'OTHER_MANUAL';

export type ManualPaymentStatus = 'REQUESTED' | 'RECEIVED' | 'VOIDED' | 'CANCELLED';

export type FacilityRateType = 'HOURLY' | 'HALF_DAY' | 'FULL_DAY' | 'CUSTOM';

export type FacilityBookingStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'DENIED'
  | 'DEPOSIT_PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED';

/** Space-level payment mode. Stripe paths reserved for later; default OFF / MANUAL_ONLY for deposits. */
export type FacilityPaymentFlowMode = 'OFF' | 'MANUAL_ONLY' | 'STRIPE_ONLY' | 'HYBRID';

export interface FacilitySpaceDTO {
  id?: number | null;
  tenantId: string;
  name: string;
  slug: string;
  description?: string | null;
  capacity?: number | null;
  addressText?: string | null;
  imageUrlsJson?: string | null;
  /** IANA timezone for availability calendar (e.g. America/New_York). */
  timezone?: string | null;
  isActive?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
  schoolFacilityId?: number | null;
  /** How deposits/payments are collected for this space. Default OFF until configured. */
  paymentFlowMode?: FacilityPaymentFlowMode | null;
  /** When true (or mode MANUAL_ONLY/HYBRID), space can use facility manual payment methods. */
  manualPaymentEnabled?: boolean | null;
  /** Optional space-specific header image for facility booking / manual-payment emails. */
  emailHeaderImageUrl?: string | null;
  /** Optional contact phone for questions about this space. */
  contactPhone?: string | null;
  /** Optional contact email for questions about this space. */
  contactEmail?: string | null;
  /** Optional gallery album for walkthrough photos (gallery_album.id). */
  galleryAlbumId?: number | null;
  /** Selected amenity catalog codes (e.g. SOCCER_FIELD, WIFI). */
  amenityCodes?: string[] | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Global/tenant amenity catalog row (facility_amenity_catalog). */
export interface FacilityAmenityCatalogDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  hint?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Manual payment method configured for a facility space (mirrors event_manual_payment_method).
 * Backend: /api/facility-manual-payment-methods/space/{spaceId}
 */
export interface FacilityManualPaymentMethodDTO {
  id?: number | null;
  tenantId?: string | null;
  facilitySpaceId?: number | null;
  paymentMethodType: ManualPaymentMethodType;
  isEnabled: boolean;
  displayOrder?: number | null;
  payeeName?: string | null;
  paymentHandle?: string | null;
  instructions?: string | null;
  source?: 'FACILITY' | 'TENANT' | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/**
 * Manual payment request linked to a facility booking.
 * Backend: /api/facility-manual-payments
 */
export interface FacilityManualPaymentRequestDTO {
  id?: number;
  tenantId?: string;
  facilitySpaceId: number;
  facilityBookingId?: number | null;
  amountDue: number;
  manualPaymentMethodType: ManualPaymentMethodType;
  paymentHandle?: string;
  paymentInstructions?: string;
  buyerNotes?: string;
  status: ManualPaymentStatus;
  proofOfPaymentFileKey?: string;
  proofOfPaymentFileUrl?: string;
  proofOfPaymentUploadedAt?: string;
  receivedAt?: string;
  receivedBy?: string;
  voidReason?: string;
  requesterEmail?: string;
  requesterName?: string;
  requesterPhone?: string;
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
  /** Transient: chosen offline method on public create (not persisted on facility_booking). */
  manualPaymentMethodType?: string | null;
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
