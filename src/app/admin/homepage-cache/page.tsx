import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import HomepageCacheClient from './HomepageCacheClient';
import { fetchHomepageCacheSettingsPage } from './ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default async function HomepageCachePage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const PAGE_SIZE = 10;
  let settings: Awaited<ReturnType<typeof fetchHomepageCacheSettingsPage>>['settings'] = [];
  let totalCount = 0;

  try {
    const result = await Promise.race([
      fetchHomepageCacheSettingsPage(0, PAGE_SIZE),
      new Promise<{ settings: typeof settings; totalCount: number }>((resolve) =>
        setTimeout(() => {
          console.warn('[HomepageCache] Data fetch timeout after 25 seconds');
          resolve({ settings: [], totalCount: 0 });
        }, 25000)
      ),
    ]);
    settings = result.settings;
    totalCount = result.totalCount;
  } catch (error) {
    console.error('[HomepageCachePage] Failed to fetch tenant settings:', error);
  }

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation currentPage="admin" />

      <AdminBreadcrumb
        accent="blue-cyan"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Homepage Cache', tone: 'sky' },
        ]}
      />

      <AdminPageHero
        tone="sky-indigo"
        className="mb-0"
        badges={[
          { label: 'Edge Cache', tone: 'sky', uppercase: true },
          { label: `${totalCount} Record${totalCount === 1 ? '' : 's'}`, tone: 'cyan' },
        ]}
        title="Cache Records"
        description={
          <>
            Refresh the edge-cached homepage payload per tenant by bumping{' '}
            <code className="text-xs bg-sky-50 text-sky-800 px-1.5 py-0.5 rounded">homepageCacheVersion</code>.
            Use Tenant ID typeahead to filter by organization (optional — leave empty for default JWT tenant context).
          </>
        }
      />

      <AdminViewSectionCard
        title="Tenant Cache Versions"
        subtitle="Inspect and bump homepage cache versions to purge stale edge responses"
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        }
      >
        <HomepageCacheClient
          initialSettings={settings}
          initialTotalCount={totalCount}
          initialPageSize={PAGE_SIZE}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
