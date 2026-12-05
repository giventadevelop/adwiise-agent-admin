'use server';

import { assertAdminCanAccessTenant } from '@/app/admin/adminAccessServer';
import { getAppUrlFromRequestHeaders } from '@/lib/env';
import { ADMIN_SESSION_ALL_TENANTS } from '@/lib/adminSessionTenant';
import { checkHubFacilityTenant, type HubFacilityTenantFailure } from './hubFacilityRentalsTenant';

/**
 * Server actions for hub-hosted Facility Rentals.
 *
 * The public booking action is NOT exported from here on purpose: the page defines it inline
 * ('use server' closure over the validated path tenant, which Next.js encrypts), so a visitor can
 * never pick the tenant in the request body. It calls submitHubFacilityBooking() in
 * facilityRentalsAdapter.ts, which re-validates the tenant before creating the booking.
 */

export type HubFacilityBookingLink = { url: string | null; reason?: HubFacilityTenantFailure | 'no-tenant' };

/** Hub public booking link for /admin/facilities. Only for a concrete tenant the admin can access. */
export async function getHubFacilityBookingLinkAction(tenantId: string | null | undefined): Promise<HubFacilityBookingLink> {
  const id = tenantId?.trim();
  if (!id || id === ADMIN_SESSION_ALL_TENANTS) return { url: null, reason: 'no-tenant' };
  await assertAdminCanAccessTenant(id);
  const check = await checkHubFacilityTenant(id);
  if (!check.ok) return { url: null, reason: check.reason };
  const origin = (await getAppUrlFromRequestHeaders()).replace(/\/$/, '');
  return { url: `${origin}/t/${encodeURIComponent(check.tenantId)}/facilities` };
}
