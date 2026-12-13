import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  FacilityRentalsPage,
  publicSpaces,
  type SfFacilityBookingRequest,
  type SfFacilityBookingResult,
  type SfFacilitySpace,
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
import { hubFacilityRentalsBackend } from '@/lib/site-features/facilityRentalsBackend';
import { checkHubFacilityTenant } from '@/lib/site-features/hubFacilityRentalsTenant';

/**
 * Hub-hosted public booking for one rentable space:
 *   https://<hub-host>/t/<tenantId>/facilities/<spaceSlug>
 * The catalog page stays at /t/<tenantId>/facilities. `manual-checkout` is a static sibling route.
 */

export const dynamic = 'force-dynamic';

const RESERVED_SLUGS = new Set(['manual-checkout']);
const SPACE_SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,127}$/;

type Params = { params: Promise<{ tenantId: string; spaceSlug: string }> };

function normalizeSpaceSlug(raw: string | null | undefined): string | null {
  const slug = (raw ?? '').trim();
  if (!SPACE_SLUG_PATTERN.test(slug)) return null;
  if (RESERVED_SLUGS.has(slug.toLowerCase())) return null;
  return slug;
}

function findPublicSpace(spaces: SfFacilitySpace[], slug: string): SfFacilitySpace | null {
  const wanted = slug.toLowerCase();
  return (
    publicSpaces(spaces).find((space) => (space.slug || '').trim().toLowerCase() === wanted) ?? null
  );
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tenantId, spaceSlug: rawSlug } = await params;
  const slug = normalizeSpaceSlug(rawSlug);
  const path = `/t/${encodeURIComponent(tenantId)}/facilities/${encodeURIComponent(slug || rawSlug || '')}`;
  let title = 'Facility Rentals';
  if (slug) {
    const check = await checkHubFacilityTenant(tenantId);
    if (check.ok) {
      const space = findPublicSpace(await hubFacilityRentalsBackend.listPublicSpaces(check.tenantId), slug);
      if (space?.name?.trim()) title = space.name.trim();
    }
  }
  const description = 'Browse this space and send a booking request.';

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

export default async function HubFacilitySpacePage({ params }: Params) {
  const { tenantId: rawTenantId, spaceSlug: rawSlug } = await params;
  const slug = normalizeSpaceSlug(rawSlug);
  if (!slug) notFound();

  const check = await checkHubFacilityTenant(rawTenantId);
  if (!check.ok) notFound();

  const tenantId = check.tenantId;
  const space = findPublicSpace(await hubFacilityRentalsBackend.listPublicSpaces(tenantId), slug);
  if (!space) notFound();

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
  const spaceName = space.name?.trim() || slug;

  return (
    <FacilityRentalsPage
      tenantId={tenantId}
      adapter={createHubFacilityRentalsAdapter(submitBookingRequest)}
      loadAvailability={loadAvailability}
      options={{
        ...hubFacilityRentalsOptions,
        initialSpaceSlug: space.slug || slug,
        title: spaceName,
        facilityRentalsHeroImageUrl: check.facilityRentalsHeroImageUrl,
        manualCheckoutPath: `/t/${tenantId}/facilities/manual-checkout`,
        loadManualPaymentMethods,
        loadAlbumMedia,
        amenityCatalog,
        intro: check.organizationName
          ? `Request ${spaceName} from ${check.organizationName}. Staff will review it and get back to you.`
          : `Request ${spaceName}. Staff will review it and get back to you.`,
      }}
    />
  );
}
