import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  FacilityRentalsPage,
  type SfFacilityBookingRequest,
  type SfFacilityBookingResult,
} from '@adwiise/site-features/facility-rentals';
import { BRAND_NAME, BRAND_OG_IMAGES } from '@/lib/brand';
import {
  createHubFacilityRentalsAdapter,
  hubFacilityRentalsOptions,
  loadHubFacilityAlbumMedia,
  loadHubFacilityAmenityCatalog,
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

/**
 * Keep metadata fast for link previews (WhatsApp/iMessage/Facebook).
 * Do NOT await the full hub tenant gate here — that does JWT + settings + suspension +
 * public spaces and can exceed crawler timeouts on a cold Amplify hit.
 * Use solid JPEG OG images (not the transparent PNG) — WhatsApp often drops alpha PNGs
 * and caches a failed first scrape for the page URL.
 */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tenantId } = await params;
  const description = 'Browse halls and spaces and send a booking request.';
  const path = `/t/${encodeURIComponent(tenantId)}/facilities`;
  const title = 'Facility Rentals';

  return {
    title,
    description,
    openGraph: {
      type: 'website',
      siteName: BRAND_NAME,
      title,
      description,
      url: path,
      images: [...BRAND_OG_IMAGES],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: BRAND_OG_IMAGES.map((img) => img.url),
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

  async function loadAlbumMedia(albumId: number) {
    'use server';
    return loadHubFacilityAlbumMedia(tenantId, albumId);
  }

  const amenityCatalog = await loadHubFacilityAmenityCatalog(tenantId);

  return (
    <FacilityRentalsPage
      tenantId={tenantId}
      adapter={createHubFacilityRentalsAdapter(submitBookingRequest)}
      loadAvailability={loadAvailability}
      options={{
        ...hubFacilityRentalsOptions,
        facilityRentalsHeroImageUrl: check.facilityRentalsHeroImageUrl,
        manualCheckoutPath: `/t/${tenantId}/facilities/manual-checkout`,
        loadManualPaymentMethods,
        loadAlbumMedia,
        amenityCatalog,
        intro: check.organizationName
          ? `Browse the spaces ${check.organizationName} rents out and send a booking request. Staff will review it and get back to you.`
          : undefined,
      }}
    />
  );
}
