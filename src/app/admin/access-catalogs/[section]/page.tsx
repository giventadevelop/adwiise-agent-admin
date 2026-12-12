import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { getCurrentAdminAccess } from '../../adminAccessServer';
import AccessCatalogsClient, { type AccessCatalogSection } from '../AccessCatalogsClient';
import {
  fetchAccessRoles,
  fetchRecommendationCategories,
  fetchRetailerSizeBands,
  fetchRetailerTypes,
  fetchSiteTypes,
  fetchDomainOwnerships,
  fetchSubscriptionPlans,
  fetchProfilePacks,
} from '../ApiServerActions';

const TITLES: Record<string, string> = {
  'access-roles': 'Access roles',
  'site-types': 'Site types',
  'subscription-plans': 'Subscription plans',
  'domain-ownerships': 'Domain ownership',
  'retailer-types': 'Retailer packs',
  'retailer-size-bands': 'Size bands',
  'recommendation-categories': 'Recommendation categories',
  'profile-packs': 'Profile types',
};

export default async function AccessCatalogSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const title = TITLES[section];
  if (!title) notFound();

  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const access = await getCurrentAdminAccess();
  const [roles, retailers, siteTypes, plans, ownerships, sizeBands, categories, packs] = await Promise.all([
    fetchAccessRoles().catch(() => []),
    fetchRetailerTypes().catch(() => []),
    fetchSiteTypes().catch(() => []),
    fetchSubscriptionPlans().catch(() => []),
    fetchDomainOwnerships().catch(() => []),
    fetchRetailerSizeBands().catch(() => []),
    fetchRecommendationCategories().catch(() => []),
    fetchProfilePacks().catch(() => []),
  ]);

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation
        currentPage="admin"
        contextLine={`${title} catalog entries used across tenants.`}
      />
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
        <AdminBackButton href="/admin/access-catalogs" label="Back to Access catalogs" />
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{title}</h1>
      </div>
      <AccessCatalogsClient
        initialRoles={roles}
        initialRetailers={retailers}
        initialSiteTypes={siteTypes}
        initialPlans={plans}
        initialOwnerships={ownerships}
        initialSizeBands={sizeBands}
        initialCategories={categories}
        initialPacks={packs}
        canEditGlobal={access.isPlatformSuperAdmin}
        only={section as AccessCatalogSection}
      />
    </AdminPageShell>
  );
}
