import { Suspense } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import FacilityManualPaymentsClient from './FacilityManualPaymentsClient';

export const dynamic = 'force-dynamic';

export default async function FacilityManualPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ spaceId?: string }> | { spaceId?: string };
}) {
  const sp = await searchParams;
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AdminNavigation contextLine="Manual / offline deposit requests for facility bookings." />
        <Suspense fallback={<p className="text-gray-500">Loading…</p>}>
          <FacilityManualPaymentsClient initialSpaceId={sp.spaceId || ''} />
        </Suspense>
      </div>
    </div>
  );
}
