import { Suspense } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import FacilityManualPaymentsClient from './FacilityManualPaymentsClient';

export const dynamic = 'force-dynamic';

export default async function FacilityManualPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ spaceId?: string }> | { spaceId?: string };
}) {
  const sp = await searchParams;
  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation contextLine="Manual / offline deposit requests for facility bookings." />
      <Suspense fallback={<p className="text-gray-500">Loading…</p>}>
        <FacilityManualPaymentsClient initialSpaceId={sp.spaceId || ''} />
      </Suspense>
    </AdminPageShell>
  );
}
