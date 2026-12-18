import { Suspense } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import CheckInAnalyticsClient from './CheckInAnalyticsClient';
import { fetchCheckInAnalyticsServer } from './ApiServerActions';

export const maxDuration = 120;

export default async function CheckInAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string; startDate?: string; endDate?: string }>;
}) {
  const sp = await searchParams;
  const eventId = sp.eventId || '';
  const startDate = sp.startDate || '';
  const endDate = sp.endDate || '';

  let analytics = null;
  let error = null;
  if (eventId) {
    try {
      analytics = await fetchCheckInAnalyticsServer(eventId);
    } catch (err: any) {
      error = err.message || 'Failed to load analytics';
    }
  }

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation contextLine="Check-in rates and attendee history for events in this tenant." />

      <AdminBreadcrumb
        accent="sky-emerald"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          ...(eventId ? [{ label: `Event #${eventId}`, href: `/admin/events/${eventId}/edit`, tone: 'violet' as const }] : []),
          { label: 'Check-In Analytics', tone: 'sky' },
        ]}
      />

      <AdminPageHero
        tone="sky-indigo"
        className="mb-0"
        badges={[
          { label: 'Attendance', tone: 'sky', uppercase: true },
          { label: 'Check-In Rates', tone: 'emerald' },
        ]}
        title="Check-In Analytics"
        description="Monitor check-in rates and attendee arrival history for your events."
      />

      {eventId ? (
        <EventSectionTiles
          eventId={eventId}
          current="check-in"
          showTickets
          showDiscounts
          showCheckIn
        />
      ) : null}

      <AdminViewSectionCard
        title="Check-In Overview"
        subtitle="Select an event to inspect attendance progress and scan logs"
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        }
      >
        <Suspense fallback={<div className="text-center py-8 text-gray-500">Loading analytics...</div>}>
          <CheckInAnalyticsClient
            initialEventId={eventId}
            initialStartDate={startDate}
            initialEndDate={endDate}
            initialAnalytics={analytics}
            initialError={error}
          />
        </Suspense>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}
