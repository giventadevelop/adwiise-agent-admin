import 'server-only';
import {
  FACILITY_RENTALS_TEXT,
  submitFacilityBookingRequest,
  type FacilityRentalsAdapter,
  type SfFacilityBookingRequest,
  type SfFacilityBookingResult,
} from '@adwiise/site-features/facility-rentals';
import { hubFacilityRentalsBackend, hubFacilityRentalsOptions } from './facilityRentalsBackend';
import { checkHubFacilityTenant } from './hubFacilityRentalsTenant';

export { hubFacilityRentalsOptions } from './facilityRentalsBackend';

/**
 * Connects the shared Facility Rentals page (@adwiise/site-features) to the hub backend for one
 * path tenant. `submitBookingRequest` must be a server action that already closes over the
 * validated tenant (see src/app/t/[tenantId]/facilities/page.tsx); the browser never sends it.
 */
export function createHubFacilityRentalsAdapter(
  submitBookingRequest: FacilityRentalsAdapter['submitBookingRequest'],
): FacilityRentalsAdapter {
  return { ...hubFacilityRentalsBackend, submitBookingRequest };
}

/**
 * Creates a REQUESTED booking for `tenantId` after validating the tenant again on the server
 * (exists, website not suspended, hub booking enabled). Never throws.
 */
export async function submitHubFacilityBooking(
  tenantId: string,
  input: SfFacilityBookingRequest,
): Promise<SfFacilityBookingResult> {
  const check = await checkHubFacilityTenant(tenantId);
  if (!check.ok) {
    console.warn('[hubFacilityRentals] booking refused', tenantId, check.reason);
    return { ok: false, error: FACILITY_RENTALS_TEXT.failed };
  }
  return submitFacilityBookingRequest(hubFacilityRentalsBackend, check.tenantId, input, hubFacilityRentalsOptions);
}
