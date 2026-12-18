import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { getCurrentAdminAccess } from '../adminAccessServer';
import AccessCatalogsClient from './AccessCatalogsClient';
import { fetchAccessRoles, fetchDomainOwnerships, fetchRecommendationCategories, fetchRetailerSizeBands, fetchRetailerTypes, fetchSiteTypes, fetchSubscriptionPlans, fetchProfilePacks } from './ApiServerActions';

export default async function AccessCatalogsPage() {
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
      <AdminNavigation currentPage="admin" />
      <AdminBreadcrumb
        accent="sky-emerald"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Access & Retailer Catalogs', tone: 'sky' },
        ]}
      />
      <AdminPageHero
        tone="sky-indigo"
        badges={[
          { label: 'Catalogs', tone: 'sky', uppercase: true },
          ...(access.isPlatformSuperAdmin ? [{ label: 'Super admin editing enabled', tone: 'amber' as const }] : []),
        ]}
        title="Access and retailer catalogs"
        description="Add an access role, a site type, a subscription plan, a domain ownership choice, a retailer pack, a size band, or a recommendation category. Shared rows are edited by a platform super admin. Each catalog has a manage page for search, paging, and add, edit, and remove. Billing prices stay on Billing Plans."
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />
      <AdminViewSectionCard
        title="Catalog Directory"
        subtitle="Site type, subscription plan, domain ownership, and retailer pack are separate catalogs."
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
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
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
