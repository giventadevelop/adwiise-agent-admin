'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  FaEdit,
  FaCalendarAlt,
  FaClock,
  FaMapMarkerAlt,
  FaTicketAlt,
  FaUsers,
  FaExternalLinkAlt,
} from 'react-icons/fa';
import type { EventDetailsDTO } from '@/types';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import { isManualPaymentEvent } from '@/lib/manualPaymentEvent';
import { formatDateLocal } from '@/lib/date';
import AdminPageShell from '@/components/admin/AdminPageShell';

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
    } catch (err: any) {
      setError(err.message || 'Failed to load event');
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

  return (
    <AdminPageShell maxWidth="7xl">
      <AdminRecordTenantLabel tenantId={event?.tenantId} />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <AdminBackButton href="/admin/manage-events" label="Back to Manage Events" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Event Overview
              {event && <span className="text-lg font-normal text-gray-600 ml-2">- {event.title}</span>}
            </h1>
            <p className="text-gray-600">Review details and open ticket, media, and related tools</p>
          </div>
        </div>
        {event && (
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
            <Link
              href={`/events/${eventId}`}
              className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="View public event page"
              aria-label="View public event page"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                <FaExternalLinkAlt className="w-5 h-5 text-green-700" />
              </div>
              <span className="font-semibold text-green-700">Public Event Page</span>
            </Link>
            <Link
              href={`/admin/events/${eventId}/edit`}
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Edit Event"
              aria-label="Edit Event"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <FaEdit className="w-6 h-6 text-blue-600" />
              </div>
              <span className="font-semibold text-blue-700">Edit Event Details</span>
            </Link>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : event ? (
        <>
          <EventSectionTiles
            eventId={eventId}
            showTickets={event.admissionType === 'ticketed'}
            showDiscounts={event.admissionType === 'ticketed'}
            showCheckIn
            showManual={isManualPaymentEvent(event)}
            showFeatures
          />

          <div className="rounded-lg border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm text-blue-800 shadow-sm mb-6">
            <strong className="block font-semibold mb-1 text-blue-900">Tip:</strong>
            Use the tiles above for Manage Tickets, Ticket Types, Media, and related tools — same shortcuts as the edit page.
            Open <span className="font-semibold">Edit Event Details</span> to change dates, location, and other fields.
          </div>

          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">{event.title}</h2>
                {event.caption && <p className="text-teal-700 font-medium mt-1">{event.caption}</p>}
                {event.id != null && (
                  <p className="text-sm text-gray-500 mt-1">Event ID: {event.id}</p>
                )}
              </div>
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold ${event.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
                <span className={`w-2.5 h-2.5 rounded-full ${event.isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                {event.isActive ? 'Active' : 'Inactive'}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="flex items-center gap-3">
                <FaCalendarAlt className="text-blue-500 text-xl flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Start Date</p>
                  <p className="text-gray-900">{formatDateLocal(event.startDate) || event.startDate || '—'}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <FaCalendarAlt className="text-indigo-500 text-xl flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-700">End Date</p>
                  <p className="text-gray-900">{formatDateLocal(event.endDate) || event.endDate || '—'}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <FaClock className="text-green-500 text-xl flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Time</p>
                  <p className="text-gray-900">
                    {formatTime(event.startTime) || formatTime(event.endTime)
                      ? `${formatTime(event.startTime) || '—'} - ${formatTime(event.endTime) || '—'}`
                      : '—'}
                  </p>
                </div>
              </div>

              {event.location && (
                <div className="flex items-center gap-3">
                  <FaMapMarkerAlt className="text-red-500 text-xl flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-700">Location</p>
                    <p className="text-gray-900">{event.location}</p>
                  </div>
                </div>
              )}

              {event.capacity != null && (
                <div className="flex items-center gap-3">
                  <FaUsers className="text-purple-500 text-xl flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-700">Capacity</p>
                    <p className="text-gray-900">{event.capacity} attendees</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <FaTicketAlt className="text-orange-500 text-xl flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Admission</p>
                  <p className="text-gray-900">{event.admissionType || 'Not specified'}</p>
                </div>
              </div>
            </div>

            {event.description && (
              <div className="mt-6">
                <p className="text-sm font-medium text-gray-700 mb-2">Description</p>
                <p className="text-gray-900 leading-relaxed whitespace-pre-wrap">{event.description}</p>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="text-center py-12">
          <div className="bg-white rounded-lg shadow-sm p-8 max-w-md mx-auto">
            <FaCalendarAlt className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Event Not Found</h3>
            <p className="text-gray-500">The requested event could not be found or you don&apos;t have permission to view it.</p>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
