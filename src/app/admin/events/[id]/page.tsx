'use client';

import React, { useMemo, useState, useEffect } from 'react';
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
import { getRecurrenceConfig, parseEventMetadata } from '@/lib/eventUtils';

function yesNo(value?: boolean | null): string {
  return value ? 'Yes' : 'No';
}

function dash(value?: string | number | null): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

function paymentModeLabel(mode?: EventDetailsDTO['paymentFlowMode']): string {
  switch (mode) {
    case 'STRIPE_ONLY':
      return 'Stripe only';
    case 'MANUAL_ONLY':
      return 'Manual only';
    case 'HYBRID':
      return 'Hybrid (Stripe + Manual)';
    default:
      return mode || '—';
  }
}

function FlagPill({ label, on }: { label: string; on?: boolean | null }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
        on
          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
          : 'bg-slate-50 border-slate-200 text-slate-600'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}
        aria-hidden="true"
      />
      {label}: {on ? 'On' : 'Off'}
    </span>
  );
}

function parseDonation(event: EventDetailsDTO): {
  isFundraiserEvent: boolean;
  isCharityEvent: boolean;
  zeroFeeProvider: string;
  givebutterCampaignId: string;
} {
  const empty = {
    isFundraiserEvent: false,
    isCharityEvent: false,
    zeroFeeProvider: '',
    givebutterCampaignId: '',
  };
  if (event.donationMetadata) {
    try {
      const d = JSON.parse(event.donationMetadata);
      return {
        isFundraiserEvent: Boolean(d.isFundraiserEvent),
        isCharityEvent: Boolean(d.isCharityEvent),
        zeroFeeProvider: d.zeroFeeProvider || '',
        givebutterCampaignId: d.givebutterCampaignId || '',
      };
    } catch {
      /* fall through */
    }
  }
  if (event.metadata) {
    const metadata = parseEventMetadata(event.metadata);
    const donationConfig = metadata.donationConfig || {};
    return {
      isFundraiserEvent: Boolean(metadata.isFundraiserEvent),
      isCharityEvent: Boolean(metadata.isCharityEvent),
      zeroFeeProvider: donationConfig.zeroFeeProvider || '',
      givebutterCampaignId: donationConfig.givebutterCampaignId || '',
    };
  }
  return empty;
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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

  const donation = useMemo(() => (event ? parseDonation(event) : null), [event]);
  const recurrence = useMemo(() => (event ? getRecurrenceConfig(event) : null), [event]);
  const isRecurring = Boolean(event?.isRecurring || recurrence);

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
                'Full event details (same fields as Edit), plus shortcuts for tickets, media, and related tools.'}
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
            subtitle="Tiles above open tickets, media, and related tools"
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
              Sections below mirror the Edit Event form (read-only). Use{' '}
              <span className="font-semibold text-sky-900">Edit Event Details</span> to change values.
            </p>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Basics"
            subtitle="Title, share link, caption, description, and event type"
            tone={ADMIN_VIEW_TONES.blue}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AdminViewField label="Title" wide>
                {dash(event.title)}
              </AdminViewField>
              <AdminViewField label="Share link">
                {event.slug ? (
                  <span className="font-mono text-sm">/events/{event.slug}</span>
                ) : (
                  '—'
                )}
              </AdminViewField>
              <AdminViewField label="Caption" wide>
                {dash(event.caption)}
              </AdminViewField>
              <AdminViewField label="Event type">
                {dash(event.eventType?.name || (event.eventType?.id != null ? `#${event.eventType.id}` : null))}
              </AdminViewField>
              <AdminViewField label="Description" wide>
                {event.description ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{event.description}</p>
                ) : (
                  '—'
                )}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Schedule"
            subtitle="Dates, times, and timezone"
            tone={ADMIN_VIEW_TONES.amber}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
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
              <AdminViewField label="Promotion start">
                {formatDateLocal(event.promotionStartDate) || event.promotionStartDate || '—'}
              </AdminViewField>
              <AdminViewField label="Start time">{dash(event.startTime)}</AdminViewField>
              <AdminViewField label="End time">{dash(event.endTime)}</AdminViewField>
              <AdminViewField label="Timezone">{dash(event.timezone)}</AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Venue"
            subtitle="Location, directions, and capacity"
            tone={ADMIN_VIEW_TONES.teal}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AdminViewField label="Location">{dash(event.location)}</AdminViewField>
              <AdminViewField label="Capacity">
                {event.capacity != null ? `${event.capacity} attendees` : '—'}
              </AdminViewField>
              <AdminViewField label="Directions to venue" wide>
                {event.directionsToVenue ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{event.directionsToVenue}</p>
                ) : (
                  '—'
                )}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Admission & options"
            subtitle="Ticket type, guest rules, sports, competition, and live/featured flags"
            tone={ADMIN_VIEW_TONES.violet}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
              <AdminViewField label="Admission type">{dash(event.admissionType)}</AdminViewField>
            </dl>
            <div className="flex flex-wrap gap-2">
              <FlagPill label="Active" on={event.isActive} />
              <FlagPill label="Allow guests" on={event.allowGuests} />
              <FlagPill label="Require guest approval" on={event.requireGuestApproval} />
              <FlagPill label="Enable guest pricing" on={event.enableGuestPricing} />
              <FlagPill label="Registration required" on={event.isRegistrationRequired} />
              <FlagPill label="Sports event" on={event.isSportsEvent} />
              <FlagPill label="Competition event" on={event.isCompetitionEvent} />
              <FlagPill label="Live event" on={event.isLive} />
              <FlagPill label="Featured event" on={event.isFeaturedEvent} />
            </div>
            {event.isCompetitionEvent ? (
              <div className="mt-4 flex flex-col sm:flex-row gap-3">
                <Link
                  href={`/admin/events/${eventId}/competitions/list`}
                  className="flex-1 h-12 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-2 font-semibold text-emerald-800 cursor-pointer transition-colors duration-200"
                >
                  Competitions
                </Link>
                <Link
                  href={`/admin/events/${eventId}/competitions/settings`}
                  className="flex-1 h-12 rounded-xl bg-violet-100 hover:bg-violet-200 flex items-center justify-center gap-2 font-semibold text-violet-800 cursor-pointer transition-colors duration-200"
                >
                  Competition settings
                </Link>
              </div>
            ) : null}
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Payment configuration"
            subtitle="Stripe, manual, or hybrid"
            tone={ADMIN_VIEW_TONES.emerald}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <AdminViewField label="Payment flow mode">
                {paymentModeLabel(event.paymentFlowMode)}
              </AdminViewField>
              <AdminViewField label="Manual payment enabled">
                {yesNo(event.manualPaymentEnabled)}
              </AdminViewField>
              <AdminViewField label="Require phone (manual checkout)">
                {yesNo(event.manualPaymentPhoneRequired)}
              </AdminViewField>
            </dl>
            {event.id && event.paymentFlowMode && event.paymentFlowMode !== 'STRIPE_ONLY' ? (
              <p className="mt-3 text-sm">
                <Link
                  href={`/admin/events/${event.id}/manual-payment-methods`}
                  className="text-teal-700 font-semibold underline cursor-pointer"
                >
                  View accepted manual methods and payment details
                </Link>
              </p>
            ) : null}
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title={event.isRegistrationRequired ? 'External registration URL' : 'External ticket purchase URL'}
            subtitle="Vendor link for Register / Buy Tickets (opens in a new tab when set)"
            tone={ADMIN_VIEW_TONES.cyan}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 gap-6">
              <AdminViewField label="External URL in use">
                {event.externalTicketUrl?.trim() ? 'Yes' : 'No'}
              </AdminViewField>
              <AdminViewField label="URL" wide>
                {event.externalTicketUrl?.trim() ? (
                  <a
                    href={event.externalTicketUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-800 font-medium underline break-all cursor-pointer"
                  >
                    {event.externalTicketUrl.trim()}
                  </a>
                ) : (
                  '—'
                )}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Fundraiser & charity"
            subtitle="Zero-fee providers and Givebutter campaign settings"
            tone={ADMIN_VIEW_TONES.fuchsia}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            }
          >
            <div className="flex flex-wrap gap-2 mb-4">
              <FlagPill label="Fundraiser event" on={donation?.isFundraiserEvent} />
              <FlagPill label="Charity event" on={donation?.isCharityEvent} />
            </div>
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AdminViewField label="Zero-fee provider">
                {dash(donation?.zeroFeeProvider)}
              </AdminViewField>
              <AdminViewField label="Givebutter campaign ID">
                {dash(donation?.givebutterCampaignId)}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Priority & guests"
            subtitle="Featured/live ranking and max guests per attendee"
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <AdminViewField label="Featured priority ranking">
                {dash(event.featuredEventPriorityRanking)}
              </AdminViewField>
              <AdminViewField label="Live priority ranking">
                {dash(event.liveEventPriorityRanking)}
              </AdminViewField>
              <AdminViewField label="Max guests per attendee">
                {event.maxGuestsPerAttendee != null ? String(event.maxGuestsPerAttendee) : '—'}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Recurrence"
            subtitle="Repeating schedule"
            tone={ADMIN_VIEW_TONES.orange}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            }
          >
            <FlagPill label="Recurring event" on={isRecurring} />
            {isRecurring && recurrence ? (
              <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-4">
                <AdminViewField label="Pattern">{dash(recurrence.pattern)}</AdminViewField>
                <AdminViewField label="Interval">{dash(recurrence.interval)}</AdminViewField>
                <AdminViewField label="End type">{dash(recurrence.endType)}</AdminViewField>
                <AdminViewField label="End date">
                  {recurrence.endDate
                    ? formatDateLocal(recurrence.endDate) || recurrence.endDate
                    : '—'}
                </AdminViewField>
                <AdminViewField label="Occurrences">{dash(recurrence.occurrences)}</AdminViewField>
                <AdminViewField label="Weekly days">
                  {Array.isArray(recurrence.weeklyDays) && recurrence.weeklyDays.length > 0
                    ? recurrence.weeklyDays
                        .map((d) => WEEKDAY_NAMES[d] ?? String(d))
                        .join(', ')
                    : '—'}
                </AdminViewField>
                <AdminViewField label="Monthly day">{dash(recurrence.monthlyDay as string | number | null)}</AdminViewField>
                <AdminViewField label="Parent event ID">{dash(event.parentEventId)}</AdminViewField>
                <AdminViewField label="Recurrence series ID">{dash(event.recurrenceSeriesId)}</AdminViewField>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-slate-600">This event is not configured as recurring.</p>
            )}
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Email settings"
            subtitle="Confirmation email header image and From address"
            tone={ADMIN_VIEW_TONES.sky}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AdminViewField label="From email">{dash(event.fromEmail)}</AdminViewField>
              <AdminViewField label="Email header image URL" wide>
                {event.emailHeaderImageUrl ? (
                  <div className="space-y-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={event.emailHeaderImageUrl}
                      alt="Email header preview"
                      className="max-h-32 rounded-lg border border-sky-200 object-contain bg-white"
                    />
                    <p className="font-mono text-xs break-all text-slate-600">{event.emailHeaderImageUrl}</p>
                  </div>
                ) : (
                  '—'
                )}
              </AdminViewField>
            </dl>
          </AdminViewSectionCard>

          <AdminViewSectionCard
            title="Record info"
            subtitle="System timestamps and identifiers"
            tone={ADMIN_VIEW_TONES.indigo}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          >
            <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <AdminViewField label="Event ID">{dash(event.id)}</AdminViewField>
              <AdminViewField label="Tenant ID">{dash(event.tenantId)}</AdminViewField>
              <AdminViewField label="Created at">{dash(event.createdAt)}</AdminViewField>
              <AdminViewField label="Updated at">{dash(event.updatedAt)}</AdminViewField>
            </dl>
          </AdminViewSectionCard>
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
