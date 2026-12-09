import { Suspense } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import { fetchFacilityListServer } from '../ApiServerActions';
import type { FacilitySpaceDTO } from '@/types/facility';
import FacilityExportClient from './FacilityExportClient';

export const dynamic = 'force-dynamic';

export default async function FacilityExportPage({
  searchParams,
}: {
  searchParams: Promise<{ tenant?: string }> | { tenant?: string };
}) {
  const resolved = typeof (searchParams as Promise<{ tenant?: string }>).then === 'function'
    ? await (searchParams as Promise<{ tenant?: string }>)
    : (searchParams as { tenant?: string });
  const tenantId = resolved.tenant?.trim() || undefined;
  let spaces: FacilitySpaceDTO[] = [];
  try {
    const result = await fetchFacilityListServer<FacilitySpaceDTO>(
      'facility-spaces',
      0,
      200,
      'sortOrder,asc',
      undefined,
      tenantId
    );
    spaces = result.rows;
  } catch (err) {
    console.error('[FacilityExportPage] Failed to load spaces:', err);
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="w-full max-w-none mx-auto px-3 sm:px-6 lg:px-8">
        <AdminNavigation contextLine="Export facility bookings to Excel for a chosen period and space." />
        <Suspense fallback={<p className="text-gray-500">Loading export form…</p>}>
          <FacilityExportClient initialSpaces={spaces} />
        </Suspense>
      </div>
    </div>
  );
}
