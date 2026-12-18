import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import TicketTypeListClient from './TicketTypeListClient';
import type { EventDetailsDTO, EventTicketTypeDTO } from '@/types';
import { fetchEventDetailsForTicketListPage, fetchTicketTypesForTicketListPage } from './ApiServerActions';
import { formatInTimeZone } from 'date-fns-tz';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

export default async function TicketTypeListPage({ params }: PageProps) {
  // Fix for Next.js 15+: await auth() before using
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  // Handle params for Next.js 15+ compatibility
  const resolvedParams = await Promise.resolve(params);
  const eventId = resolvedParams.id;

  // Fetch the required data
  try {
    const eventDetails = await fetchEventDetailsForTicketListPage(parseInt(eventId));
    const ticketTypes = await fetchTicketTypesForTicketListPage(parseInt(eventId));

    return (
      <AdminPageShell maxWidth="6xl" className="space-y-6">
        <AdminRecordTenantLabel />
        <AdminBreadcrumb
          accent="indigo-violet"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Event Analytics', href: '/admin/events-analytics', tone: 'sky' },
            { label: eventDetails?.title || `Event #${eventId}`, href: `/admin/events/${eventId}/edit`, tone: 'violet' },
            { label: 'Ticket Types', tone: 'indigo' },
          ]}
        />

        <AdminPageHero
          tone="violet-fuchsia"
          className="mb-0"
          badges={[
            { label: 'Ticketing', tone: 'violet', uppercase: true },
            { label: `${(ticketTypes || []).length} Type${(ticketTypes || []).length === 1 ? '' : 's'}`, tone: 'fuchsia' },
          ]}
          title="Ticket Types"
          description={eventDetails?.title ? `Manage ticket tiers, pricing, and inventory for ${eventDetails.title}` : 'Manage ticket types for this event'}
          actions={<AdminBackButton href={`/admin/events/${eventId}/edit`} label="Back to Event" />}
        />

        {/* Concise Event Summary */}
        {eventDetails && (
          <AdminViewSectionCard
            title="Event Summary"
            subtitle={`Event ID: ${eventDetails.id}`}
            tone={ADMIN_VIEW_TONES.sky}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm text-gray-700">
              <div><span className="font-semibold text-gray-600">Event ID:</span> {eventDetails.id}</div>
              <div className="sm:col-span-2"><span className="font-semibold text-gray-600">Title:</span> {eventDetails.title}</div>
              <div><span className="font-semibold text-gray-600">Start Date:</span> {formatInTimeZone(eventDetails.startDate, eventDetails.timezone, 'EEEE, MMMM d, yyyy')}</div>
              <div><span className="font-semibold text-gray-600">End Date:</span> {formatInTimeZone(eventDetails.endDate || eventDetails.startDate, eventDetails.timezone, 'EEEE, MMMM d, yyyy')}</div>
              <div><span className="font-semibold text-gray-600">Time:</span> {eventDetails.startTime} {eventDetails.endTime ? `- ${eventDetails.endTime}` : ''} ({formatInTimeZone(eventDetails.startDate, eventDetails.timezone, 'zzz')})</div>
            </div>
          </AdminViewSectionCard>
        )}

        <EventSectionTiles eventId={eventId} current="ticket-types" showTickets showDiscounts  />

        <AdminViewSectionCard
          title="Ticket Types Catalog"
          subtitle={`${(ticketTypes || []).length} configured ticket type${(ticketTypes || []).length === 1 ? '' : 's'}`}
          tone={ADMIN_VIEW_TONES.violet}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
            </svg>
          }
        >
          <TicketTypeListClient
            eventId={eventId}
            eventDetails={eventDetails}
            ticketTypes={ticketTypes || []}
          />
        </AdminViewSectionCard>
      </AdminPageShell>
    ); } catch (error) {
    console.error('Error fetching data for ticket types list:', error);
    return (
      <AdminPageShell maxWidth="6xl">
        <AdminRecordTenantLabel />
        <EventSectionTiles eventId={eventId} current="ticket-types" showTickets showDiscounts  />

      <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                Error loading ticket types
              </h3>
              <div className="mt-2 text-sm text-red-700">
                <p>There was an error loading the ticket types for this event. Please try refreshing the page.</p>
              </div>
            </div>
          </div>
        </div>
      </AdminPageShell>
    );
  }
}
