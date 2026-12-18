import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { fetchAdminAccessForClerkUser } from '@/app/admin/adminAccessServer';
import { fetchPlatformBillingPlans } from '@/app/admin/platform-billing/ApiServerActions';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import ChargeSearchClient from './ChargeSearchClient';

export const dynamic = 'force-dynamic';

export default async function PlatformChargeSearchPage() {
  const { userId } = await auth();
  if (!userId) redirect('/');
  const user = await currentUser();
  const access = await fetchAdminAccessForClerkUser(userId, user?.emailAddresses?.[0]?.emailAddress);
  if (!access.isPlatformSuperAdmin) redirect('/admin');
  const plans = await fetchPlatformBillingPlans().catch(() => []);
  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminBreadcrumb
        accent="indigo-teal"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Platform Billing', href: '/admin/platform-billing', tone: 'sky' },
          { label: 'Charge Search', tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="sky-indigo"
        className=""
        title="Charge search"
        description="Find platform charges and billing changes across every organization. Click a charge to see all of its details."
        badges={[
          { label: 'Platform billing', tone: 'indigo', uppercase: true },
          { label: 'Ledger & history', tone: 'sky' },
        ]}
        actions={<AdminBackButton href="/admin/platform-billing" label="Back to Platform billing" />}
      />
      <ChargeSearchClient
        plans={plans.map((plan) => ({ id: plan.id ?? null, code: plan.code, name: plan.name }))}
      />
    </AdminPageShell>
  );
}
