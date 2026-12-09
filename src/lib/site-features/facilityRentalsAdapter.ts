import 'server-only';
import {
  FACILITY_RENTALS_TEXT,
  submitFacilityBookingRequest,
  type FacilityRentalsAdapter,
  type SfFacilityAvailabilityInterval,
  type SfFacilityBookingRequest,
  type SfFacilityBookingResult,
  type SfFacilityManualPaymentMethodOption,
} from '@adwiise/site-features/facility-rentals';
import {
  createFacilityManualPaymentRequestServer,
  fetchFacilityAlbumMediaServer,
  fetchFacilityAmenityCatalogServer,
  fetchFacilityBookingByIdForCheckoutServer,
  fetchFacilityManualPaymentMethodsCheckoutServer,
} from '@/app/admin/facilities/ApiServerActions';
import type { ManualPaymentMethodType } from '@/types/facility';
import type { SfFacilityAlbumMedia, SfFacilityAmenityCatalog } from '@adwiise/site-features/facility-rentals';
import { hubFacilityRentalsBackend, hubFacilityRentalsOptions } from './facilityRentalsBackend';
import { checkHubFacilityTenant } from './hubFacilityRentalsTenant';

export { hubFacilityRentalsOptions } from './facilityRentalsBackend';

/** Amenity catalog for chip labels on the hub public facilities page. */
export async function loadHubFacilityAmenityCatalog(
  tenantId: string
): Promise<SfFacilityAmenityCatalog[]> {
  const check = await checkHubFacilityTenant(tenantId);
  if (!check.ok) return [];
  try {
    const rows = await fetchFacilityAmenityCatalogServer(check.tenantId);
    return (rows || []).map((r) => ({
      code: r.code,
      label: r.label,
      hint: r.hint,
      sortOrder: r.sortOrder,
    }));
  } catch (error) {
    console.error('[hubFacilityRentals] amenity catalog failed', tenantId, error);
    return [];
  }
}

/** Public album media for a space gallery strip (path tenant scoped). */
export async function loadHubFacilityAlbumMedia(
  tenantId: string,
  albumId: number
): Promise<SfFacilityAlbumMedia[]> {
  const check = await checkHubFacilityTenant(tenantId);
  if (!check.ok || !Number.isFinite(albumId) || albumId <= 0) return [];
  try {
    const rows = await fetchFacilityAlbumMediaServer(albumId, check.tenantId);
    return (rows || [])
      .filter((m) => !!m.fileUrl)
      .map((m) => ({
        id: m.id,
        fileUrl: m.fileUrl!,
        title: m.title,
        altText: m.altText,
      }));
  } catch (error) {
    console.error('[hubFacilityRentals] album media failed', tenantId, albumId, error);
    return [];
  }
}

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
 * (exists, website not suspended, hub booking enabled). When the visitor chose an offline method,
 * also creates the facility MP (service auto-sends confirmation email on create). Never throws.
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
  const result = await submitFacilityBookingRequest(
    hubFacilityRentalsBackend,
    check.tenantId,
    input,
    hubFacilityRentalsOptions,
  );
  if (!result.ok || result.bookingId == null) return result;

  const methodType = (input.manualPaymentMethodType || '').trim();
  if (!methodType) return result;

  try {
    const [booking, methods] = await Promise.all([
      fetchFacilityBookingByIdForCheckoutServer(result.bookingId, check.tenantId),
      fetchFacilityManualPaymentMethodsCheckoutServer(Number(input.facilitySpaceId), check.tenantId),
    ]);
    const enabled = (methods || []).filter((m) => m.isEnabled !== false);
    const selected = enabled.find((m) => m.paymentMethodType === methodType);
    if (!selected) {
      console.warn('[hubFacilityRentals] MP method not found after booking', methodType, result.bookingId);
      return result;
    }
    const amountDue =
      booking?.depositAmount != null && Number.isFinite(Number(booking.depositAmount))
        ? Number(booking.depositAmount)
        : 0;
    const created = await createFacilityManualPaymentRequestServer({
      tenantId: check.tenantId,
      facilitySpaceId: Number(input.facilitySpaceId),
      facilityBookingId: result.bookingId,
      amountDue,
      manualPaymentMethodType: selected.paymentMethodType as ManualPaymentMethodType,
      paymentHandle: selected.paymentHandle || undefined,
      paymentInstructions: selected.instructions || undefined,
      requesterEmail: booking?.requesterEmail || input.requesterEmail || undefined,
      requesterName: booking?.requesterName || input.requesterName || undefined,
      requesterPhone: booking?.requesterPhone || input.requesterPhone || undefined,
      status: 'REQUESTED',
    });
    if (created?.id != null) {
      // MP confirmation email is sent by FacilityManualPaymentRequestService.save — do not resend here.
      return { ...result, manualPaymentCreated: true };
    }
  } catch (mpErr) {
    console.warn('[hubFacilityRentals] MP create after booking failed', result.bookingId, mpErr);
  }
  return result;
}

/**
 * Enabled offline methods for the hub booking form. Re-validates path tenant; returns [] on failure.
 */
export async function loadHubFacilityManualPaymentMethods(
  tenantId: string,
  spaceId: number,
): Promise<SfFacilityManualPaymentMethodOption[]> {
  const check = await checkHubFacilityTenant(tenantId);
  if (!check.ok || !Number.isFinite(spaceId) || spaceId <= 0) return [];
  try {
    const rows = await fetchFacilityManualPaymentMethodsCheckoutServer(spaceId, check.tenantId);
    return (rows || [])
      .filter((m) => m.isEnabled !== false)
      .map((m) => ({
        paymentMethodType: m.paymentMethodType,
        payeeName: m.payeeName,
        paymentHandle: m.paymentHandle,
        instructions: m.instructions,
        isEnabled: m.isEnabled,
      }));
  } catch (error) {
    console.error('[hubFacilityRentals] load MP methods failed', tenantId, spaceId, error);
    return [];
  }
}

/**
 * Month availability for the hub public calendar. Re-validates the path tenant; never throws to the client.
 */
export async function loadHubFacilityAvailability(
  tenantId: string,
  spaceId: number,
  from: string,
  to: string,
): Promise<SfFacilityAvailabilityInterval[]> {
  const check = await checkHubFacilityTenant(tenantId);
  if (!check.ok) {
    console.warn('[hubFacilityRentals] availability refused', tenantId, check.reason);
    return [];
  }
  try {
    return await hubFacilityRentalsBackend.listSpaceAvailability(check.tenantId, spaceId, from, to);
  } catch (error) {
    console.error('[hubFacilityRentals] availability failed', tenantId, spaceId, error);
    return [];
  }
}
