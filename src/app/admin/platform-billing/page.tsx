import AdminBackButton from '@/components/admin/AdminBackButton';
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
    <AdminPageShell maxWidth="7xl" className="space-y-4">
      <div className="bg-white rounded-lg shadow-md p-4 sm:p-6 flex flex-wrap items-center gap-4">
        <AdminBackButton href="/admin" label="Back to Admin" />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Platform billing</h1>
          <p className="text-sm text-gray-600 mt-1">Open an organization to see its websites and billing scope.</p>
        </div>
      </div>
      <PlatformBillingHome report={report} query={query} />
    </AdminPageShell>
  );
}
