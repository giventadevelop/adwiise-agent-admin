import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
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

  const backHref = tenantId
    ? `/admin/facility-manual-payments?tenant=${encodeURIComponent(tenantId)}`
    : '/admin/facility-manual-payments';

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation contextLine="Facility manual payment detail." />
      {!payment ? (
        <div className="space-y-6">
          <AdminBreadcrumb
            accent="emerald-teal"
            className=""
            items={[
              { label: 'Admin Dashboard', href: '/admin' },
              { label: 'Facility Rentals', href: '/admin/facilities', tone: 'sky' },
              { label: 'Facility Manual Payments', href: backHref, tone: 'teal' },
              { label: `Payment #${id}`, tone: 'amber' },
            ]}
          />
          <AdminViewSectionCard
            title="Payment not found"
            subtitle="The requested facility manual payment could not be loaded."
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            }
          >
            <p className="text-sm text-gray-700">Payment not found, or the API is not available yet.</p>
            <div className="pt-2">
              <AdminBackButton href={backHref} label="Back to facility payments" />
            </div>
          </AdminViewSectionCard>
        </div>
      ) : (
        <FacilityManualPaymentDetailClient initial={payment} />
      )}
    </AdminPageShell>
  );
}
