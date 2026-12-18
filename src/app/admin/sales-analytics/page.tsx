import { Suspense } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import SalesAnalyticsClient from './SalesAnalyticsClient';
import { calculateSalesMetricsServer } from './ApiServerActions';

// Increase route timeout to 120 seconds for complex calculations
export const maxDuration = 120;

export default async function SalesAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string; startDate?: string; endDate?: string }>;
}) {
  const sp = await searchParams;
  const eventId = sp.eventId || '';
  const startDate = sp.startDate || '';
  const endDate = sp.endDate || '';

  // Fetch metrics if eventId is provided
  let metrics = null;
  let error = null;
  if (eventId) {
    try {
      metrics = await calculateSalesMetricsServer(eventId, startDate || undefined, endDate || undefined);
    } catch (err: any) {
      error = err.message || 'Failed to load sales metrics';
    }
  }

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation contextLine="Ticket sales metrics and transaction history for events in this tenant." />

      <AdminBreadcrumb
        accent="emerald-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Sales Analytics', tone: 'emerald' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        badges={[
          { label: 'Analytics', tone: 'emerald', uppercase: true },
          { label: 'Revenue & Tickets', tone: 'teal' },
        ]}
        title="Sales Analytics"
        description="View and analyze sales data for your events."
      />

      <AdminViewSectionCard
        title="Sales Metrics & Breakdown"
        subtitle="Filter by event and date range to inspect ticket revenue and volume"
        tone={ADMIN_VIEW_TONES.emerald}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
      >
        <Suspense fallback={
          <div className="text-center py-12 text-gray-500">
            <svg className="w-16 h-16 mx-auto mb-4 text-emerald-500 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="text-gray-500">Loading sales analytics...</p>
          </div>
        }>
          <SalesAnalyticsClient
            initialEventId={eventId}
            initialStartDate={startDate}
            initialEndDate={endDate}
            initialMetrics={metrics}
            initialError={error}
          />
        </Suspense>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
