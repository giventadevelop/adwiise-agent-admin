import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { fetchAdminAccessForClerkUser } from '@/app/admin/adminAccessServer';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { fetchPlatformBillingPlans, prepareTenantBillingDesk } from '@/app/admin/platform-billing/ApiServerActions';
import { fetchTenantOrganizations } from '@/app/admin/tenant-management/organizations/ApiServerActions';
import AdminRecordMissing from '@/components/admin/AdminRecordMissing';
import type { RetailLocationDTO } from '@/types/retail';
import BillingDesk from '@/app/admin/billing/BillingDesk';
import { loadShopPack } from '@/lib/platformBilling/shopPackServer';

export default async function TenantPlatformBillingPage({
  params,
}: {
  params: Promise<{ tenantId: string }> | { tenantId: string };
}) {
  const resolved = typeof (params as Promise<{ tenantId: string }>).then === 'function'
    ? await (params as Promise<{ tenantId: string }>)
    : (params as { tenantId: string });
  const { userId } = await auth();
  if (!userId) redirect('/');
  const user = await currentUser();
  const access = await fetchAdminAccessForClerkUser(userId, user?.emailAddresses?.[0]?.emailAddress);
  if (!access.isPlatformSuperAdmin) redirect('/admin/billing');
  const tenantId = decodeURIComponent(resolved.tenantId);
  const organizations = await fetchTenantOrganizations({ page: 0, pageSize: 1 }, { tenantId }).catch(() => null);
  if (organizations && organizations.totalCount === 0) {
    return (
      <AdminRecordMissing
        title="This tenant is no longer available"
        message={`Tenant ${tenantId} was deleted, or this billing link is out of date. Open the organization list to continue.`}
        backHref="/admin/tenant-management/organizations"
        backLabel="Back to Organizations"
      />
    );
  }
  const paramsQuery = new URLSearchParams({ 'tenantId.equals': tenantId, size: '500' });
  const locationResponse = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/retail-locations?${paramsQuery.toString()}`,
    { cache: 'no-store', headers: { 'X-Tenant-ID': tenantId } }
  );
  const locationData = locationResponse.ok ? await locationResponse.json() : [];
  const locations: RetailLocationDTO[] = Array.isArray(locationData) ? locationData : locationData?.content ?? [];
  const [desk, plans, shopPack] = await Promise.all([
    prepareTenantBillingDesk(tenantId).catch(() => ({ rows: [], complimentaryPlan: false, charges: [] })),
    fetchPlatformBillingPlans().catch(() => []),
    loadShopPack(tenantId).catch(() => ({ code: null, label: null })),
  ]);
  return (
    <BillingDesk
      tenantId={tenantId}
      canEditSwitch
      initialRows={desk.rows}
      plans={plans}
      locations={locations}
      complimentaryPlan={desk.complimentaryPlan}
      lockedNotice={desk.rows.some((row) => row.status === 'LOCKED')}
      shopPackCode={shopPack.code}
      shopPackLabel={shopPack.label}
      backHref="/admin/platform-billing"
      backLabel="Back to Platform Billing"
      parentLabel="Platform Billing"
    />
  );
}
