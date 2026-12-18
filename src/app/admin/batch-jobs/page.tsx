import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import BatchJobsClient from './BatchJobsClient';
import RetailSampleRunPanel from './RetailSampleRunPanel';
import { fetchBatchJobsDashboardServer } from './ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';

export default async function BatchJobsPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const PAGE_SIZE = 10;
  let summary = {};
  let executions: Awaited<ReturnType<typeof fetchBatchJobsDashboardServer>>['executions'] = [];
  let totalCount = 0;
  let failed: Awaited<ReturnType<typeof fetchBatchJobsDashboardServer>>['failed'] = [];
  let running: Awaited<ReturnType<typeof fetchBatchJobsDashboardServer>>['running'] = [];
  let configured: Awaited<ReturnType<typeof fetchBatchJobsDashboardServer>>['configured'] = [];
  let backendReachable = false;

  try {
    const result = await Promise.race([
      fetchBatchJobsDashboardServer(PAGE_SIZE),
      new Promise<Awaited<ReturnType<typeof fetchBatchJobsDashboardServer>>>((resolve) =>
        setTimeout(() => {
          console.warn('[BatchJobs] Data fetch timeout after 25 seconds');
          resolve({
            summary: {},
            executions: [],
            totalCount: 0,
            failed: [],
            running: [],
            configured: [],
            backendReachable: false,
          });
        }, 25000)
      ),
    ]);
    summary = result.summary;
    executions = result.executions;
    totalCount = result.totalCount;
    failed = result.failed;
    running = result.running;
    configured = result.configured;
    backendReachable = result.backendReachable;
  } catch (error) {
    console.error('[BatchJobsPage] Failed to fetch batch job dashboard:', error);
  }

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation currentPage="admin" />
      <AdminBreadcrumb
        accent="indigo-teal"
        className="mb-6 mt-4"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          {
            label: 'Batch Job Dashboard',
            tone: 'indigo',
            icon: (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            ),
          },
        ]}
      />
      <AdminPageHero
        tone="indigo-teal"
        title="Batch Job Dashboard"
        description={
          <>
            Monitor scheduled and manual batch job executions: status summary, paginated history,
            running/failed queues, and configured job metadata from{' '}
            <code className="text-xs bg-indigo-100/80 text-indigo-900 px-1.5 py-0.5 rounded font-mono">
              /api/admin/batch-jobs
            </code>
            .
          </>
        }
        badges={[
          { label: 'Operations', tone: 'indigo', uppercase: true },
          {
            label: backendReachable ? 'Backend reachable' : 'Backend unreachable',
            tone: backendReachable ? 'emerald' : 'rose',
          },
          { label: `${totalCount} execution${totalCount === 1 ? '' : 's'}`, tone: 'teal' },
        ]}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />
      <AdminViewSectionCard
        title="Manual sample run"
        subtitle="Trigger a retail sample batch job on demand."
        tone={ADMIN_VIEW_TONES.amber}
        className="mb-8"
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
      >
        <RetailSampleRunPanel />
      </AdminViewSectionCard>
      <AdminViewSectionCard
        title="Executions & queues"
        subtitle="Status summary, paginated history, running/failed queues, and configured jobs."
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        }
      >
        <BatchJobsClient
          initialSummary={summary}
          initialExecutions={executions}
          initialTotalCount={totalCount}
          initialFailed={failed}
          initialRunning={running}
          initialConfigured={configured}
          initialBackendReachable={backendReachable}
          initialPageSize={PAGE_SIZE}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
