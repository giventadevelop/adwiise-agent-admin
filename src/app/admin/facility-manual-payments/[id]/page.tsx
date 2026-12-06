import AdminNavigation from '@/components/AdminNavigation';
import { fetchFacilityManualPaymentByIdServer } from '../../facilities/ApiServerActions';
import FacilityManualPaymentDetailClient from './FacilityManualPaymentDetailClient';

export const dynamic = 'force-dynamic';

export default async function FacilityManualPaymentDetailPage({
  params,
}: {
  params: { id: string } | Promise<{ id: string }>;
}) {
  const { id } = await params;
  const paymentId = Number(id);
  const payment =
    Number.isFinite(paymentId) && paymentId > 0
      ? await fetchFacilityManualPaymentByIdServer(paymentId).catch(() => null)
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
