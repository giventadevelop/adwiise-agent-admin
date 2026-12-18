import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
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
      <AdminBreadcrumb
        accent="sky-emerald"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Access Catalogs', href: '/admin/access-catalogs', tone: 'sky' },
          { label: title, tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        badges={[
          { label: 'Catalog section', tone: 'teal', uppercase: true },
          ...(access.isPlatformSuperAdmin ? [{ label: 'Super admin editing', tone: 'amber' as const }] : []),
        ]}
        title={title}
        description={`${title} catalog entries used across tenants. Search, paginate, add, edit, and remove entries below.`}
        actions={
          <AdminBackButton href="/admin/access-catalogs" label="Back to Access catalogs" />
        }
      />
      <AdminViewSectionCard
        title={`${title} Entries`}
        subtitle="Manage catalog records and status."
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        }
      >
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
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
