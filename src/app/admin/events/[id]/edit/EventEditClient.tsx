'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { EventForm } from '@/components/EventForm';
import AgendaFlyerPanel from '@/app/admin/events/[id]/agenda/AgendaFlyerPanel';
import EventEditFocusGroupsPanel from './EventEditFocusGroupsPanel';
import type {
  EventDetailsDTO,
  EventFocusGroupDTO,
  EventMediaDTO,
  EventTypeDetailsDTO,
  FocusGroupDTO,
  TenantEmailAddressDTO,
} from '@/types';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import SaveStatusDialog, { type SaveStatus } from '@/components/SaveStatusDialog';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import { isManualPaymentEvent } from '@/lib/manualPaymentEvent';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

function parseEventUpdateError(errorText: string): string {
  let errorMessage = 'Failed to update event';
  try {
    const errorJson = JSON.parse(errorText);
    if (errorJson.detail) {
      const detail = errorJson.detail;
      if (detail.includes('Unable to bind parameter')) {
        errorMessage = 'Invalid data format. Please check all fields and try again.';
      } else if (detail.includes('null') && detail.includes('Unknown Types value')) {
        errorMessage =
          'Some required fields are missing or invalid. Please review your event configuration and try again.';
      } else if (detail.includes('recurrence_weekly_days') && detail.includes('integer[]')) {
        errorMessage = 'Recurrence configuration error. Please check your recurrence settings and try again.';
      } else if (detail.includes('could not execute batch')) {
        errorMessage = 'Database error occurred while saving. Please check all fields and try again.';
      } else {
        errorMessage = detail.length > 150 ? detail.substring(0, 150) + '...' : detail;
      }
    } else if (errorJson.message) {
      errorMessage = errorJson.message;
    } else if (errorJson.title) {
      errorMessage = errorJson.title;
    }
  } catch {
    if (errorText.length > 200) {
      errorMessage = errorText.substring(0, 200) + '...';
    } else if (errorText) {
      errorMessage = errorText;
    }
  }
  return errorMessage;
}

const SECTION_LEGEND = [
  { name: 'Basics', hex: '#DBEAFE', border: '#93C5FD', text: '#1E3A8A' },
  { name: 'Schedule', hex: '#FEF3C7', border: '#FCD34D', text: '#78350F' },
  { name: 'Venue', hex: '#CCFBF1', border: '#5EEAD4', text: '#134E4A' },
  { name: 'Admission', hex: '#EDE9FE', border: '#C4B5FD', text: '#4C1D95' },
  { name: 'Payment', hex: '#D1FAE5', border: '#6EE7B7', text: '#064E3B' },
  { name: 'External URL', hex: '#CFFAFE', border: '#67E8F9', text: '#164E63' },
  { name: 'Fundraiser', hex: '#FAE8FF', border: '#F0ABFC', text: '#701A75' },
  { name: 'Priority', hex: '#E0E7FF', border: '#A5B4FC', text: '#312E81' },
  { name: 'Email', hex: '#E0F2FE', border: '#7DD3FC', text: '#0C4A6E' },
] as const;

export type EventEditClientProps = {
  eventId: number;
  initialEvent: EventDetailsDTO;
  initialEventTypes: EventTypeDetailsDTO[];
  initialEmailAddresses: TenantEmailAddressDTO[];
  initialFlyer: EventMediaDTO | null;
  initialFocusGroups: FocusGroupDTO[];
  initialLinkedFocusGroups: EventFocusGroupDTO[];
  updateEventAction: (event: EventDetailsDTO) => Promise<EventDetailsDTO>;
};

export default function EventEditClient({
  eventId,
  initialEvent,
  initialEventTypes,
  initialEmailAddresses,
  initialFlyer,
  initialFocusGroups,
  initialLinkedFocusGroups,
  updateEventAction,
}: EventEditClientProps) {
  const router = useRouter();
  const [event, setEvent] = useState<EventDetailsDTO>(initialEvent);
  const [eventTypes] = useState<EventTypeDetailsDTO[]>(initialEventTypes);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [, startTransition] = useTransition();

  async function handleSubmit(updatedEvent: EventDetailsDTO) {
    setLoading(true);
    setSaveStatus('saving');
    setSaveMessage('Please wait while we save your event details.');

    try {
      const saved = await updateEventAction({ ...updatedEvent, id: eventId });
      setEvent(saved);
      setSaveStatus('success');
      setSaveMessage('Your event has been saved successfully. Redirecting to manage events...');
      startTransition(() => {
        setTimeout(() => {
          router.push('/admin/manage-events');
        }, 1500);
      });
    } catch (e: any) {
      setSaveStatus('error');
      const userMessage =
        parseEventUpdateError(e?.message || '') || 'Failed to update event. Please try again.';
      setSaveMessage(userMessage);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminPageShell maxWidth="5xl" className="space-y-6">
      <AdminBreadcrumb
        accent="indigo-violet"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: event?.title?.trim() || `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Edit', tone: 'indigo' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        className="mb-0"
        title={event?.title?.trim() || `Event #${eventId}`}
        description="Update core details, payments, recurrence, media shortcuts, and email settings."
        badges={[
          { label: 'Event Editor', tone: 'indigo', uppercase: true },
          { label: `ID ${eventId}`, tone: 'teal' },
          ...(event?.admissionType ? [{ label: event.admissionType, tone: 'sky' as const, uppercase: true }] : []),
        ]}
        actions={
          <AdminBackButton href="/admin/manage-events" label="Back to Manage Events" />
        }
        footer={event?.tenantId ? <AdminRecordTenantLabel tenantId={event.tenantId} /> : undefined}
      />

      <EventSectionTiles
        eventId={eventId}
        showTickets={event?.admissionType === 'ticketed'}
        showDiscounts={false}
        showCheckIn
        showManual={isManualPaymentEvent(event)}
        showFeatures
      />

      <div className="rounded-xl border-2 border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-blue-900 shadow-sm">
        <strong className="block font-semibold mb-1 text-blue-950">Tip</strong>
        Use the management shortcuts above to add performers, sponsors, contacts, emails, program
        directors, and the event-day agenda. Form sections below are color-coded for faster scanning.
      </div>

      <div
        className="rounded-xl border border-slate-200 bg-white/90 px-4 py-3 shadow-sm"
        aria-label="Form section color legend"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">Section colors</p>
        <div className="flex flex-wrap gap-2">
          {SECTION_LEGEND.map((item) => (
            <span
              key={item.name}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: item.hex,
                borderColor: item.border,
                color: item.text,
              }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/10"
                style={{ backgroundColor: item.border }}
                aria-hidden="true"
              />
              {item.name}
            </span>
          ))}
        </div>
      </div>

      <AgendaFlyerPanel eventId={String(eventId)} initialFlyer={initialFlyer} />

      <EventEditFocusGroupsPanel
        eventId={eventId}
        initialFocusGroups={initialFocusGroups}
        initialLinkedFocusGroups={initialLinkedFocusGroups}
      />

      <AdminViewSectionCard
        title="Event details"
        subtitle="Update core fields, payments, recurrence, and email settings."
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        }
      >
        <EventForm
          event={event}
          eventTypes={eventTypes}
          onSubmit={handleSubmit}
          loading={loading}
          initialEmailAddresses={initialEmailAddresses}
        />
      </AdminViewSectionCard>

      <SaveStatusDialog
        isOpen={saveStatus !== 'idle'}
        status={saveStatus}
        message={saveMessage}
        onClose={() => {
          if (saveStatus === 'error') {
            setSaveStatus('idle');
            setSaveMessage('');
          }
        }}
      />
    </AdminPageShell>
  );
}
