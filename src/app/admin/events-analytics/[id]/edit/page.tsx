'use client';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { EventForm } from '@/components/EventForm';
import type { EventDetailsDTO, EventTypeDetailsDTO } from '@/types';
import { fetchEventDetailsServer, fetchEventTypesServer, updateEventServer } from '@/app/admin/ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

export default function EditEventPage() {
  const router = useRouter();
  const params = useParams();
  const eventId = params?.id;
  const [event, setEvent] = useState<EventDetailsDTO | null>(null);
  const [eventTypes, setEventTypes] = useState<EventTypeDetailsDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) return;
    const id = Number(eventId);
    if (!Number.isFinite(id)) return;
    void fetchEventDetailsServer(id).then(data => setEvent(data));
    void fetchEventTypesServer()
      .then(data => setEventTypes(Array.isArray(data) ? data : []))
      .catch(() => setEventTypes([]));
  }, [eventId]);

  async function handleSubmit(updatedEvent: EventDetailsDTO) {
    setLoading(true);
    setError(null);
    try {
      const id = Number(eventId);
      if (!Number.isFinite(id)) throw new Error('Invalid event ID');
      await updateEventServer({ ...updatedEvent, id });
      router.push('/admin');
    } catch (e: any) {
      setError(e.message || 'Failed to update event');
    } finally {
      setLoading(false);
    }
  }

  if (!event) return <div className="p-8">Loading event details...</div>;

  return (
    <AdminPageShell maxWidth="5xl" className="space-y-6">
      <AdminRecordTenantLabel />
      <AdminBreadcrumb
        accent="indigo-violet"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Event Analytics', href: '/admin/events-analytics', tone: 'sky' },
          { label: `Event #${eventId}`, tone: 'violet' },
          { label: 'Edit', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="blue-indigo"
        className="mb-0"
        badges={[
          { label: 'Event Settings', tone: 'blue', uppercase: true },
          { label: `ID: ${eventId}`, tone: 'indigo' },
        ]}
        title={`Edit Event - ID: ${eventId}`}
        description={event.title || 'Update event details, schedule, and configuration.'}
        actions={<AdminBackButton href="/admin" label="Back to Admin" />}
      />

      <EventSectionTiles
        eventId={eventId}
        eventsHref="/admin"
        showTickets={event?.admissionType === 'ticketed'}
        showDiscounts={false}
        showFeatures
        showAgenda={false}
      />

      {error && (
        <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <AdminViewSectionCard
        title="Event Details Form"
        subtitle="Modify core information, dates, location, and registration options"
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        }
      >
        <div className="min-h-[200px]">
          <EventForm event={event} eventTypes={eventTypes} onSubmit={handleSubmit} loading={loading} />
        </div>
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}