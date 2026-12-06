import { Suspense } from 'react';
import FacilityManualCheckoutClient from '@/app/facilities/manual-checkout/FacilityManualCheckoutClient';
import { checkHubFacilityTenant } from '@/lib/site-features/hubFacilityRentalsTenant';

export const dynamic = 'force-dynamic';

export default async function HubFacilityManualCheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantId: string }> | { tenantId: string };
  searchParams: Promise<{ spaceId?: string; bookingId?: string }> | { spaceId?: string; bookingId?: string };
}) {
  const { tenantId: rawTenant } = await params;
  const sp = await searchParams;
  const check = await checkHubFacilityTenant(rawTenant);
  const spaceId = Number(sp.spaceId);
  const bookingId = sp.bookingId ? Number(sp.bookingId) : null;

  if (!check.ok) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <p className="text-gray-700">This facility rentals page is not available for that tenant.</p>
      </div>
    );
  }

  if (!Number.isFinite(spaceId) || spaceId <= 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <p className="text-gray-700">Missing spaceId.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <Suspense fallback={<p className="text-gray-500">Loading…</p>}>
        <FacilityManualCheckoutClient
          spaceId={spaceId}
          bookingId={bookingId && Number.isFinite(bookingId) ? bookingId : null}
          tenantId={check.tenantId}
          backHref={`/t/${check.tenantId}/facilities`}
        />
      </Suspense>
    </div>
  );
}
