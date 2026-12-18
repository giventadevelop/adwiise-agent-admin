'use client';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { EventForm, defaultEvent } from '@/components/EventForm';
import type { EventDetailsDTO, EventTypeDetailsDTO, UserProfileDTO } from '@/types';
import { createCalendarEventServer } from '../../ApiServerActions';
import { useAuth, useUser } from '@clerk/nextjs';
import SaveStatusDialog, { type SaveStatus } from '@/components/SaveStatusDialog';

export default function CreateEventPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const copyFromId = searchParams?.get('copyFrom');
  const [eventTypes, setEventTypes] = useState<EventTypeDetailsDTO[]>([]);
  const [initialEvent, setInitialEvent] = useState<EventDetailsDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const { userId } = useAuth();
  const { user } = useUser();
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveMessage, setSaveMessage] = useState<string>('');

  useEffect(() => {
    fetch('/api/proxy/event-type-details')
      .then(res => res.ok ? res.json() : [])
      .then(data => setEventTypes(Array.isArray(data) ? data : []));
  }, []);

  // Fetch event to copy if copyFromId is provided
  useEffect(() => {
    if (copyFromId) {
      fetch(`/api/proxy/event-details/${copyFromId}`)
        .then(res => {
          if (!res.ok) throw new Error('Failed to fetch event');
          return res.json();
        })
        .then((event: EventDetailsDTO) => {
          // Create a copy of the event retaining original dates
          const copiedEvent: EventDetailsDTO = {
            ...event,
            id: undefined, // Remove ID so it's treated as a new event
            title: event.title ? `${event.title} (Copy)` : '',
            // Retain original start and end dates
            startDate: event.startDate || '', // YYYY-MM-DD format - EventForm will convert to MM/DD/YYYY for display
            endDate: event.endDate || '', // YYYY-MM-DD format - EventForm will convert to MM/DD/YYYY for display
            createdAt: '',
            updatedAt: '',
            createdBy: undefined,
          };

          setInitialEvent(copiedEvent);
        })
        .catch(err => {
          console.error('Error fetching event to copy:', err);
          // Error is handled silently - user can still create a new event
        });
    }
  }, [copyFromId]);

  async function handleSubmit(event: EventDetailsDTO) {
    setLoading(true);
    setSaveStatus('saving');
    setSaveMessage('Please wait while we create your event...');

    try {
      const now = new Date().toISOString();
      const eventToSend = {
        ...event,
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch('/api/proxy/event-details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventToSend),
      });

      if (!res.ok) {
        let errorMessage = 'Failed to create event';
        try {
          const errorText = await res.text();
          // Try to parse as JSON (JHipster error format)
          try {
            const errorJson = JSON.parse(errorText);
            // Extract meaningful error message
            if (errorJson.detail) {
              // Parse JHipster error detail
              const detail = errorJson.detail;
              if (detail.includes('Unable to bind parameter')) {
                errorMessage = 'Invalid data format. Please check all fields and try again.';
              } else if (detail.includes('null') && detail.includes('Unknown Types value')) {
                errorMessage = 'Some required fields are missing or invalid. Please review your event configuration and try again.';
              } else if (detail.includes('recurrence_weekly_days') && detail.includes('integer[]')) {
                errorMessage = 'Recurrence configuration error. Please check your recurrence settings and try again.';
              } else if (detail.includes('could not execute batch')) {
                errorMessage = 'Database error occurred while saving. Please check all fields and try again.';
              } else {
                // Use detail but truncate if too long
                errorMessage = detail.length > 150 ? detail.substring(0, 150) + '...' : detail;
              }
            } else if (errorJson.message) {
              errorMessage = errorJson.message;
            } else if (errorJson.title) {
              errorMessage = errorJson.title;
            }
          } catch {
            // Not JSON, use text as-is but make it more concise
            if (errorText.length > 200) {
              errorMessage = errorText.substring(0, 200) + '...';
            } else {
              errorMessage = errorText;
            }
          }
        } catch {
          errorMessage = 'Failed to create event. Please try again.';
        }
        throw new Error(errorMessage);
      }

      const newEvent = await res.json();
      let userProfile: UserProfileDTO | null = null;
      if (userId) {
        const profileRes = await fetch(`/api/proxy/user-profiles/by-user/${userId}`);
        if (profileRes.ok) {
          userProfile = await profileRes.json();
        }
      }

      // Try to create calendar event (non-blocking)
      try {
        if (userProfile) {
          await createCalendarEventServer(newEvent, userProfile);
        }
      } catch (calendarErr: any) {
        // Calendar error is non-critical, just log it
        console.warn('Calendar event creation failed:', calendarErr);
      }

      // Show success message
      setSaveStatus('success');
      setSaveMessage('Your event has been created successfully. Redirecting to manage events...');

      // Redirect after a brief delay
      setTimeout(() => {
        router.push('/admin/manage-events');
      }, 1500);
    } catch (e: any) {
      setSaveStatus('error');
      const userMessage = e.message || 'Failed to create event. Please try again.';
      setSaveMessage(userMessage);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminPageShell maxWidth="5xl">
      <AdminBreadcrumb
        accent="emerald-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: copyFromId ? 'Create Event (Copy)' : 'Create Event', tone: 'emerald' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        title={copyFromId ? 'Create Event (Copy)' : 'Create Event'}
        description={
          copyFromId
            ? `Pre-populated from Event #${copyFromId}. Review details and save to create a new event.`
            : 'Configure event details, schedule, venue, admission, and payment options.'
        }
        badges={[
          { label: copyFromId ? 'Copy Event' : 'New Event', tone: 'emerald', uppercase: true },
          ...(copyFromId ? [{ label: `Source #${copyFromId}`, tone: 'teal' as const }] : []),
        ]}
        actions={<AdminBackButton href="/admin/manage-events" label="Back to Manage Events" />}
      />

      <EventSectionTiles kind="new-event" />

      {copyFromId && initialEvent && (
        <div className="bg-sky-50 text-sky-900 p-4 rounded-xl mb-6 border-2 border-sky-200">
          <p className="text-sm">
            <strong>Copying from Event ID {copyFromId}:</strong> All fields have been pre-populated.
            Please review dates and settings and update as needed.
          </p>
        </div>
      )}
      <AdminViewSectionCard
        title="Event Details"
        subtitle="Complete the fields below and submit to publish or draft your event"
        tone={ADMIN_VIEW_TONES.blue}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        }
      >
        <div className="min-h-[200px]">
          <EventForm
            event={initialEvent || defaultEvent}
            eventTypes={eventTypes}
            onSubmit={handleSubmit}
            loading={loading}
          />
        </div>
      </AdminViewSectionCard>

      {/* Save Status Dialog */}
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