import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  FacilityRentalsPage,
  type SfFacilityBookingRequest,
  type SfFacilityBookingResult,
} from '@adwiise/site-features/facility-rentals';
import {
  createHubFacilityRentalsAdapter,
  hubFacilityRentalsOptions,
  submitHubFacilityBooking,
} from '@/lib/site-features/facilityRentalsAdapter';
import { checkHubFacilityTenant } from '@/lib/site-features/hubFacilityRentalsTenant';

/**
 * Hub-hosted public Facility Rentals for tenants without their own website:
 *   https://<hub-host>/t/<tenantId>/facilities
 * Public (no sign-in, see middleware). The tenant comes only from the path and is validated on
 * the server; staff manage requests at /admin/facilities?tenant=<tenantId>.
 */

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ tenantId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tenantId } = await params;
  const check = await checkHubFacilityTenant(tenantId);
  const name = check.ok ? check.organizationName : null;
  return {
    title: name ? `Facility Rentals | ${name}` : 'Facility Rentals',
    description: 'Browse halls and spaces and send a booking request.',
    robots: check.ok ? undefined : { index: false, follow: false },
  };
}

export default async function HubFacilityRentalsPage({ params }: Params) {
  const { tenantId: rawTenantId } = await params;
  const check = await checkHubFacilityTenant(rawTenantId);
  if (!check.ok) notFound();

  const tenantId = check.tenantId;

  // Inline server action: the validated tenant is captured on the server (encrypted by Next.js),
  // so the browser only sends the form fields. The tenant is checked again before the booking.
  async function submitBookingRequest(input: SfFacilityBookingRequest): Promise<SfFacilityBookingResult> {
    'use server';
    return submitHubFacilityBooking(tenantId, input);
  }

  return (
    <FacilityRentalsPage
      tenantId={tenantId}
      adapter={createHubFacilityRentalsAdapter(submitBookingRequest)}
      options={{
        ...hubFacilityRentalsOptions,
        intro: check.organizationName
          ? `Browse the spaces ${check.organizationName} rents out and send a booking request. Staff will review it and get back to you.`
          : undefined,
      }}
    />
  );
}
