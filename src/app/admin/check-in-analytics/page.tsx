import { Suspense } from 'react';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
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
    <AdminPageShell maxWidth="7xl">
      <AdminNavigation contextLine="Check-in rates and attendee history for events in this tenant." />
      {eventId ? (
        <EventSectionTiles
          eventId={eventId}
          current="check-in"
          showTickets
          showDiscounts
          showCheckIn
        />
      ) : null}
      <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 lg:p-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-6">Check-In Analytics</h1>
        <Suspense fallback={<div className="text-center py-8">Loading analytics...</div>}>
          <CheckInAnalyticsClient
            initialEventId={eventId}
            initialStartDate={startDate}
            initialEndDate={endDate}
            initialAnalytics={analytics}
            initialError={error}
          />
        </Suspense>
      </div>
    </AdminPageShell>
  );
}
