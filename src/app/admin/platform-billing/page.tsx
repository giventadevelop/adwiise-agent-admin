import Link from 'next/link';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import PlatformBillingHome from './PlatformBillingHome';
import { loadPlatformBillingReport } from './reportActions';

export const dynamic = 'force-dynamic';

export default async function PlatformBillingPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; page?: string; organizationId?: string }>;
}) {
  const resolved = searchParams ? await searchParams : {};
  const query = resolved.organizationId ? String(resolved.organizationId) : String(resolved.q || '');
  const page = Number(resolved.page || 0);
  const report = await loadPlatformBillingReport(query, Number.isFinite(page) ? page : 0);
  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminBreadcrumb
        accent="indigo-teal"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Platform Billing', tone: 'teal' },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        className=""
        title="Platform billing"
        description="Open an organization to see its websites and billing scope."
        badges={[
          { label: 'Platform billing', tone: 'indigo', uppercase: true },
          { label: `${report.totalCount} organization${report.totalCount === 1 ? '' : 's'}`, tone: 'teal' },
        ]}
        actions={
          <>
            <AdminBackButton href="/admin" label="Back to Admin" />
            <Link
              href="/admin/platform-billing/plans"
              className="flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Billing plans"
              aria-label="Billing plans"
            >
              <span className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
              <span className="font-semibold text-emerald-700">Billing plans</span>
            </Link>
          </>
        }
      />
      <PlatformBillingHome report={report} query={query} />
    </AdminPageShell>
  );
}
