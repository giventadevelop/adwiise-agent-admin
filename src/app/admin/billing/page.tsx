import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { fetchAdminAccessForClerkUser, readAdminSessionTenantCookie, resolveSessionTenantForAccess } from '@/app/admin/adminAccessServer';
import { isAdminSessionAllTenants } from '@/lib/adminSessionTenant';
import { loadOrganizationForTenantId } from '@/app/admin/tenant-management/organizations/websiteTenantIdsServer';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';
import BillingTenantList from './BillingTenantList';

export default async function TenantBillingIndexPage({
  searchParams,
}: {
  searchParams?: { tenant?: string; reason?: string } | Promise<{ tenant?: string; reason?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect('/');
  const user = await currentUser();
  const access = await fetchAdminAccessForClerkUser(userId, user?.emailAddresses?.[0]?.emailAddress);
  if (!access.isAdmin) redirect('/');

  const resolved =
    searchParams && typeof (searchParams as Promise<{ tenant?: string; reason?: string }>).then === 'function'
      ? await (searchParams as Promise<{ tenant?: string; reason?: string }>)
      : searchParams;
  const session = await resolveSessionTenantForAccess(access);
  const cookieTenant = (await readAdminSessionTenantCookie()) || '';
  const workspaceTenant =
    resolved?.tenant?.trim() ||
    session.tenantId ||
    (cookieTenant && !isAdminSessionAllTenants(cookieTenant) ? cookieTenant : '') ||
    access.defaultTenantId ||
    '';
  const organization = workspaceTenant ? await loadOrganizationForTenantId(workspaceTenant).catch(() => null) : null;
  const locked = resolved?.reason === 'locked';

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation showTenantBanner={false} />
      <AdminBreadcrumb
        accent="indigo-teal"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Billing', tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        className=""
        title="Platform billing"
        description="Choose a tenant ID below to review subscriptions, payment methods, and invoices."
        badges={[
          { label: 'Organization', tone: 'indigo', uppercase: true },
          { label: organization?.organizationName || 'Organization', tone: 'sky' },
          { label: `DB ${organization?.id != null ? `#${organization.id}` : '—'}`, tone: 'teal' },
          ...(locked ? [{ label: 'Action required', tone: 'rose' as const }] : []),
        ]}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />
      {locked ? (
        <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4 text-sm font-medium text-red-800">
          Paid admin tools are locked until a platform fee is paid. Open a tenant to see its bill.
        </div>
      ) : null}
      {organization?.id != null ? (
        <BillingTenantList organizationId={organization.id} />
      ) : (
        <AdminViewSectionCard
          title="No organization selected"
          subtitle="Select an organization on Admin Home to list its tenant IDs."
          tone={ADMIN_VIEW_TONES.amber}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        >
          <p className="text-sm text-gray-700">Return to Admin Home and select an organization workspace to manage billing.</p>
        </AdminViewSectionCard>
      )}
    </AdminPageShell>
  );
}
