'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import type { EventDetailsDTO } from '@/types';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import { isManualPaymentEvent } from '@/lib/manualPaymentEvent';
import { formatDateLocal } from '@/lib/date';
import AdminPageShell from '@/components/admin/AdminPageShell';
import {
  AdminViewField,
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

export default function EventOverviewPage() {
  const { userId } = useAuth();
  const params = useParams();
  const eventId = params?.id as string;

  const [event, setEvent] = useState<EventDetailsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userId && eventId) {
      loadEvent();
    }
  }, [userId, eventId]);

  const loadEvent = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/proxy/event-details/${eventId}`);
      if (response.ok) {
        const eventData = await response.json();
        setEvent(eventData);
      } else {
        throw new Error('Failed to load event details');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load event');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timeString?: string | null) => {
    if (!timeString) return '';
    return timeString;
  };

  if (!userId) {
    return (
      <div className="flex justify-center items-center h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  if (!eventId) {
    return (
      <div className="flex justify-center items-center h-screen">
        <p>Event ID not found</p>
      </div>
    );
  }

  const timeLabel =
    event && (formatTime(event.startTime) || formatTime(event.endTime))
      ? `${formatTime(event.startTime) || '—'} – ${formatTime(event.endTime) || '—'}`
      : '—';

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminRecordTenantLabel tenantId={event?.tenantId} />

      <nav className="flex" aria-label="Breadcrumb">
        <ol className="inline-flex items-center flex-wrap gap-y-1 space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="inline-flex items-center text-sm font-medium text-slate-700 hover:text-blue-600 cursor-pointer transition-colors duration-200"
            >
              Admin Dashboard
            </Link>
          </li>
          <li>
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <Link
                href="/admin/manage-events"
                className="ml-1 text-sm font-medium text-slate-700 hover:text-blue-600 md:ml-2 cursor-pointer transition-colors duration-200"
              >
                Manage Events
              </Link>
            </div>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="ml-1 text-sm font-medium text-slate-500 md:ml-2 truncate max-w-[12rem] sm:max-w-none">
                {event?.title || 'Event overview'}
              </span>
            </div>
          </li>
        </ol>
      </nav>

      <header className="rounded-3xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 via-white to-sky-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 text-violet-900 border border-violet-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                Event overview
              </span>
              {event ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
                    event.isActive
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                      : 'bg-rose-100 text-rose-800 border-rose-400'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${event.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    aria-hidden="true"
                  />
                  {event.isActive ? 'Active' : 'Inactive'}
                </span>
              ) : null}
              {event?.admissionType ? (
                <span className="inline-flex items-center rounded-full bg-orange-100 text-orange-900 border border-orange-300 px-3 py-1 text-xs font-bold">
                  {event.admissionType}
                </span>
              ) : null}
              {event?.id != null ? (
                <span className="inline-flex items-center font-mono text-xs font-semibold text-violet-950 bg-violet-100 border border-violet-300 rounded-lg px-2.5 py-1">
                  DB #{event.id}
                </span>
              ) : null}
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              {event?.title || 'Event Overview'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl">
              {event?.caption ||
                'Review details and open ticket, media, and related tools from the tiles below.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0 w-full lg:w-auto">
            <AdminBackButton href="/admin/manage-events" label="Back to Manage Events" />
            {event ? (
              <>
                <Link
                  href={`/events/${eventId}`}
                  className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
                  title="View public event page"
                  aria-label="View public event page"
                >
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                      />
                    </svg>
                  </div>
                  <span className="font-semibold text-green-700">Public Event Page</span>
                </Link>
                <Link
                  href={`/admin/events/${eventId}/edit`}
                  className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
                  title="Edit Event"
                  aria-label="Edit Event"
                >
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      />
                    </svg>
                  </div>
                  <span className="font-semibold text-blue-700">Edit Event Details</span>
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </header>

      {error ? (
        <div className="p-4 rounded-xl bg-rose-50 border-2 border-rose-200 text-rose-800 font-medium">{error}</div>
      ) : null}

      {loading ? (
        <div className="flex justify-center items-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600" />
        </div>
      ) : event ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <AdminViewStatTile
              label="Status"
              value={event.isActive ? 'Active' : 'Inactive'}
              hint="Published visibility"
              tone={
                event.isActive
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-rose-50 border-rose-300 text-rose-950'
              }
            />
            <AdminViewStatTile
              label="Start"
              value={formatDateLocal(event.startDate) || event.startDate || '—'}
              hint={timeLabel !== '—' ? timeLabel : 'No time set'}
              tone="bg-sky-50 border-sky-300 text-sky-950"
            />
            <AdminViewStatTile
              label="Admission"
              value={event.admissionType || '—'}
              hint={event.admissionType === 'ticketed' ? 'Tickets enabled' : 'Registration / free'}
              tone="bg-orange-50 border-orange-300 text-orange-950"
            />
            <AdminViewStatTile
              label="Capacity"
              value={event.capacity != null ? String(event.capacity) : '—'}
              hint={event.location || 'No location'}
              tone="bg-fuchsia-50 border-fuchsia-300 text-fuchsia-950"
            />
          </div>

          <EventSectionTiles
            eventId={eventId}
            showTickets={event.admissionType === 'ticketed'}
            showDiscounts={event.admissionType === 'ticketed'}
            showCheckIn
            showManual={isManualPaymentEvent(event)}
            showFeatures
          />

          <AdminViewSectionCard
            title="Quick tip"
            subtitle="Same shortcuts as the edit page for tickets, media, and related tools"
            tone={ADMIN_VIEW_TONES.sky}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
          >
            <p className="text-sm text-slate-700">
              Use the tiles above for Manage Tickets, Ticket Types, Media, and related tools. Open{' '}
              <span className="font-semibold text-sky-900">Edit Event Details</span> to change dates, location, and
              other fields.
            </p>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Schedule & venue"
            subtitle="Dates, times, location, and capacity"
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <AdminViewField label="Start date">
                {formatDateLocal(event.startDate) || event.startDate || '—'}
              </AdminViewField>
              <AdminViewField label="End date">
                {formatDateLocal(event.endDate) || event.endDate || '—'}
              </AdminViewField>
              <AdminViewField label="Time">{timeLabel}</AdminViewField>
              <AdminViewField label="Location">{event.location || '—'}</AdminViewField>
              <AdminViewField label="Capacity">
                {event.capacity != null ? `${event.capacity} attendees` : '—'}
              </AdminViewField>
              <AdminViewField label="Admission">{event.admissionType || 'Not specified'}</AdminViewField>
            </dl>
          </AdminViewSectionCard>

          {event.description ? (
            <AdminViewSectionCard
              title="Description"
              subtitle="Full event copy"
              tone={ADMIN_VIEW_TONES.teal}
              icon={
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h7"
                  />
                </svg>
              }
            >
              <p className="text-slate-900 leading-relaxed whitespace-pre-wrap text-sm">{event.description}</p>
            </AdminViewSectionCard>
          ) : null}
        </>
      ) : (
        <AdminViewSectionCard
          title="Event not found"
          subtitle="The requested event could not be loaded"
          tone={ADMIN_VIEW_TONES.rose}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          }
        >
          <p className="text-sm text-slate-600">
            The requested event could not be found or you don&apos;t have permission to view it.
          </p>
        </AdminViewSectionCard>
      )}
    </AdminPageShell>
  );
}
