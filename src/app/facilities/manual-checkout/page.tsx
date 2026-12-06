import { Suspense } from 'react';
import FacilityManualCheckoutClient from './FacilityManualCheckoutClient';

export const dynamic = 'force-dynamic';

function CheckoutInner({
  searchParams,
}: {
  searchParams: { spaceId?: string; bookingId?: string };
}) {
  const spaceId = Number(searchParams.spaceId);
  const bookingId = searchParams.bookingId ? Number(searchParams.bookingId) : null;
  if (!Number.isFinite(spaceId) || spaceId <= 0) {
    return (
      <p className="text-gray-700">
        Missing space. Open this page from a booking confirmation link that includes <code>spaceId</code>.
      </p>
    );
  }
  return (
    <FacilityManualCheckoutClient
      spaceId={spaceId}
      bookingId={bookingId && Number.isFinite(bookingId) ? bookingId : null}
      backHref="/facilities"
    />
  );
}

export default async function FacilityManualCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ spaceId?: string; bookingId?: string }> | { spaceId?: string; bookingId?: string };
}) {
  const sp = await searchParams;
  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="max-w-3xl mx-auto px-4">
        <Suspense fallback={<p className="text-gray-500">Loading…</p>}>
          <CheckoutInner searchParams={sp} />
        </Suspense>
      </div>
    </div>
  );
}
