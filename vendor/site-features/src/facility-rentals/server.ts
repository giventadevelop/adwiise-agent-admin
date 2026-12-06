/**
 * Server side of the public booking request. The site's 'use server' action calls
 * submitFacilityBookingRequest(adapter, getTenantId(), input): the tenant comes from the site's
 * environment, the space and rate are re-read from the backend, and the price is never taken from
 * the browser.
 */
import {
  buildFacilityBooking,
  FACILITY_RENTALS_TEXT,
  mapFacilityBookingApiError,
  publicSpaces,
  ratePlansForSpace,
  validateFacilityBookingRequest,
} from './rules';
import type {
  FacilityRentalsOptions,
  SfFacilityAvailabilityInterval,
  SfFacilityBooking,
  SfFacilityBookingCreate,
  SfFacilityBookingRequest,
  SfFacilityBookingResult,
  SfFacilityRatePlan,
  SfFacilitySpace,
} from './types';

/** Every backend call the feature makes. The site implements it with its JWT fetch; tenant is always the site's own. */
export interface FacilityRentalsAdapter {
  /** facility-spaces?isPublic.equals=true&isActive.equals=true for this tenant. */
  listPublicSpaces: (tenantId: string) => Promise<SfFacilitySpace[]>;
  /** facility-rate-plans?isActive.equals=true for this tenant. */
  listActiveRatePlans: (tenantId: string) => Promise<SfFacilityRatePlan[]>;
  /** POST facility-bookings (status REQUESTED). */
  createBookingRequest: (tenantId: string, payload: SfFacilityBookingCreate) => Promise<SfFacilityBooking>;
  /** Optional: GET facility-spaces/{id}/availability?from&to (used by the public calendar). */
  listSpaceAvailability?: (
    tenantId: string,
    spaceId: number,
    from: string,
    to: string,
  ) => Promise<SfFacilityAvailabilityInterval[]>;
  /**
   * The site's own 'use server' action the form calls. It must take the tenant from the site's
   * environment, typically: `return submitFacilityBookingRequest(facilityRentalsAdapter, getTenantId(), input, options)`.
   */
  submitBookingRequest: (input: SfFacilityBookingRequest) => Promise<SfFacilityBookingResult>;
}

/** Validates, checks the space and rate against the backend, and creates the REQUESTED booking. Never throws. */
export async function submitFacilityBookingRequest(
  adapter: Pick<FacilityRentalsAdapter, 'listPublicSpaces' | 'listActiveRatePlans' | 'createBookingRequest'>,
  tenantId: string,
  input: SfFacilityBookingRequest,
  options: FacilityRentalsOptions = {},
): Promise<SfFacilityBookingResult> {
  try {
    if (!tenantId) return { ok: false, error: FACILITY_RENTALS_TEXT.failed };
    const [spaces, rates] = await Promise.all([adapter.listPublicSpaces(tenantId), adapter.listActiveRatePlans(tenantId)]);
    const space = publicSpaces(spaces).find((s) => Number(s.id) === Number(input?.facilitySpaceId));
    if (!space) return { ok: false, error: FACILITY_RENTALS_TEXT.unavailable, fieldErrors: { facilitySpaceId: FACILITY_RENTALS_TEXT.unavailable } };

    const spaceRates = ratePlansForSpace(rates, space.id);
    const fieldErrors = validateFacilityBookingRequest(input, { ratePlanCount: spaceRates.length, options });
    let rate: SfFacilityRatePlan | null = null;
    if (input.ratePlanId != null && input.ratePlanId !== ('' as unknown)) {
      rate = spaceRates.find((r) => Number(r.id) === Number(input.ratePlanId)) ?? null;
      if (!rate) fieldErrors.ratePlanId = FACILITY_RENTALS_TEXT.ratePlan;
    }
    if (Object.keys(fieldErrors).length) {
      return { ok: false, error: Object.values(fieldErrors)[0] as string, fieldErrors };
    }

    const booking = await adapter.createBookingRequest(tenantId, buildFacilityBooking(tenantId, input, rate, options));
    return { ok: true, bookingId: booking?.id ?? null };
  } catch (error) {
    console.error('[site-features/facility-rentals] booking request failed', error);
    return { ok: false, error: mapFacilityBookingApiError(error) };
  }
}
