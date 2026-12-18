import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { fetchAdminAccessForClerkUser } from '@/app/admin/adminAccessServer';
import { fetchPlatformBillingPlans } from '../ApiServerActions';
import { fetchRetailerTypes } from '@/app/admin/access-catalogs/ApiServerActions';
import { retailPacks } from '@/lib/platformBilling/shopPack';
import PlansClient from './PlansClient';

export const dynamic = 'force-dynamic';

export default async function PlatformBillingPlansPage() {
  const { userId } = await auth();
  if (!userId) redirect('/');
  const user = await currentUser();
  const access = await fetchAdminAccessForClerkUser(userId, user?.emailAddresses?.[0]?.emailAddress);
  if (!access.isPlatformSuperAdmin) redirect('/admin');
  const [plans, packs] = await Promise.all([
    fetchPlatformBillingPlans().catch(() => []),
    fetchRetailerTypes().catch(() => []),
  ]);
  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Platform Billing', href: '/admin/platform-billing', tone: 'sky' },
          { label: 'Plans', tone: 'emerald' },
        ]}
      />
      <AdminPageHero
        tone="emerald-teal"
        className=""
        title="Platform billing plans"
        description="Catalog prices for event sites and retail shops. A shop pack such as gas station, liquor store, or Dunkin is optional on a retail plan. These are not ticket prices and not membership plans."
        badges={[
          { label: 'Platform billing', tone: 'indigo', uppercase: true },
          { label: `${plans.length} plan${plans.length === 1 ? '' : 's'}`, tone: 'emerald' },
        ]}
        actions={<AdminBackButton href="/admin/platform-billing" label="Back to Platform Billing" />}
      />
      <PlansClient initialPlans={plans} packs={retailPacks(packs)} />
    </AdminPageShell>
  );
}
