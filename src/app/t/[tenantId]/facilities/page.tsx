import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  FacilityRentalsPage,
  type SfFacilityBookingRequest,
  type SfFacilityBookingResult,
} from '@adwiise/site-features/facility-rentals';
import { BRAND_LOGO_PATH, BRAND_NAME } from '@/lib/brand';
import {
  createHubFacilityRentalsAdapter,
  hubFacilityRentalsOptions,
  loadHubFacilityAvailability,
  loadHubFacilityManualPaymentMethods,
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

/** Brand logo dimensions (new-logo transparent PNG) — helps WhatsApp/Facebook scrapers. */
const OG_IMAGE = {
  url: BRAND_LOGO_PATH,
  width: 2138,
  height: 606,
  alt: `${BRAND_NAME} logo`,
} as const;

/**
 * Keep metadata fast for link previews (WhatsApp/iMessage/Facebook).
 * Do NOT await the full hub tenant gate here — that does JWT + settings + suspension +
 * public spaces and can exceed crawler timeouts on a cold Amplify hit. Homepage OG works
 * immediately because root metadata is static; this page must emit og:image the same way.
 * Org name is best-effort with a short timeout; the page itself still validates the tenant.
 */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tenantId } = await params;
  const description = 'Browse halls and spaces and send a booking request.';
  const path = `/t/${encodeURIComponent(tenantId)}/facilities`;

  let title = 'Facility Rentals';
  let robots: Metadata['robots'];

  try {
    const raced = await Promise.race([
      checkHubFacilityTenant(tenantId).then((check) => ({ timedOut: false as const, check })),
      new Promise<{ timedOut: true }>((resolve) => {
        setTimeout(() => resolve({ timedOut: true }), 300);
      }),
    ]);
    if (!raced.timedOut) {
      if (raced.check.ok) {
        if (raced.check.organizationName) {
          title = `Facility Rentals | ${raced.check.organizationName}`;
        }
      } else {
        robots = { index: false, follow: false };
      }
    }
  } catch {
    // Metadata must still return og:image even if tenant lookup fails.
  }

  return {
    title,
    description,
    robots,
    openGraph: {
      type: 'website',
      siteName: BRAND_NAME,
      title,
      description,
      url: path,
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [BRAND_LOGO_PATH],
    },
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

  async function loadAvailability(spaceId: number, from: string, to: string) {
    'use server';
    return loadHubFacilityAvailability(tenantId, spaceId, from, to);
  }

  async function loadManualPaymentMethods(spaceId: number) {
    'use server';
    return loadHubFacilityManualPaymentMethods(tenantId, spaceId);
  }

  return (
    <FacilityRentalsPage
      tenantId={tenantId}
      adapter={createHubFacilityRentalsAdapter(submitBookingRequest)}
      loadAvailability={loadAvailability}
      options={{
        ...hubFacilityRentalsOptions,
        manualCheckoutPath: `/t/${tenantId}/facilities/manual-checkout`,
        loadManualPaymentMethods,
        intro: check.organizationName
          ? `Browse the spaces ${check.organizationName} rents out and send a booking request. Staff will review it and get back to you.`
          : undefined,
      }}
    />
  );
}
