import AdminNavigation from '@/components/AdminNavigation';
import { fetchFacilityManualPaymentByIdServer } from '../../facilities/ApiServerActions';
import FacilityManualPaymentDetailClient from './FacilityManualPaymentDetailClient';

export const dynamic = 'force-dynamic';

export default async function FacilityManualPaymentDetailPage({
  params,
  searchParams,
}: {
  params: { id: string } | Promise<{ id: string }>;
  searchParams?: { tenant?: string } | Promise<{ tenant?: string }>;
}) {
  const { id } = await params;
  const resolvedSearch = searchParams
    ? typeof (searchParams as Promise<{ tenant?: string }>).then === 'function'
      ? await (searchParams as Promise<{ tenant?: string }>)
      : (searchParams as { tenant?: string })
    : {};
  const tenantId = resolvedSearch.tenant?.trim() || null;
  const paymentId = Number(id);
  const payment =
    Number.isFinite(paymentId) && paymentId > 0
      ? await fetchFacilityManualPaymentByIdServer(paymentId, tenantId).catch(() => null)
      : null;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AdminNavigation contextLine="Facility manual payment detail." />
        {!payment ? (
          <p className="text-gray-600 mt-6">Payment not found, or the API is not available yet.</p>
        ) : (
          <FacilityManualPaymentDetailClient initial={payment} />
        )}
      </div>
    </div>
  );
}
