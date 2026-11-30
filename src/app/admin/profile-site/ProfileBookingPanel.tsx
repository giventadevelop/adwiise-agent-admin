'use client';

import React, { useEffect, useState, useTransition } from 'react';
import type { BookingDisplayMode, ProfileBookingIntegrationDTO, PublicProfileDTO } from '@/types/profileSite';
import {
  connectCalendlyServer,
  disconnectCalendlyServer,
  fetchProfileBookingStateServer,
  saveProfileBookingSettingsServer,
  syncCalendlyServer,
} from './BookingApiServerActions';
import { fetchPublicProfileServer } from './ApiServerActions';

const inputClass =
  'mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-2 text-sm';
const buttonClass =
  'px-4 py-2 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-sm disabled:opacity-50';
const quietButtonClass =
  'px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm disabled:opacity-50';

const PROVIDER_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Detect from the link' },
  { value: 'CALENDLY', label: 'Calendly' },
  { value: 'CAL_COM', label: 'Cal.com' },
  { value: 'GOOGLE', label: 'Google Calendar booking page' },
  { value: 'MICROSOFT', label: 'Microsoft Bookings' },
  { value: 'OTHER', label: 'Other link' },
];

const DISPLAY_OPTIONS: { value: BookingDisplayMode; label: string }[] = [
  { value: 'INLINE', label: 'Calendar inside the page' },
  { value: 'POPUP', label: 'Button that opens the calendar over the page' },
  { value: 'BUTTON', label: 'Button that opens the booking page' },
];

function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

interface Props {
  tenantId: string;
  profile: Partial<PublicProfileDTO>;
  onProfileSaved: (profile: PublicProfileDTO) => void;
  /** Called after a connect or sync, so the appointments list can reload. */
  onBookingsChanged: () => void;
}

/**
 * Appointment booking with the site owner: the owner's own booking page (Calendly first), how the site shows it,
 * and, optionally, copying Calendly bookings into the admin with one personal access token.
 */
export default function ProfileBookingPanel({ tenantId, profile, onProfileSaved, onBookingsChanged }: Props) {
  const [bookingUrl, setBookingUrl] = useState('');
  const [provider, setProvider] = useState('');
  const [displayMode, setDisplayMode] = useState<BookingDisplayMode>('INLINE');
  const [showSection, setShowSection] = useState(true);
  const [showHeader, setShowHeader] = useState(true);
  const [integration, setIntegration] = useState<ProfileBookingIntegrationDTO | null>(null);
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setBookingUrl(profile.bookingUrl ?? '');
    setProvider(profile.bookingProvider ?? '');
    setDisplayMode((profile.bookingDisplayMode as BookingDisplayMode) ?? 'INLINE');
  }, [profile.bookingUrl, profile.bookingProvider, profile.bookingDisplayMode]);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    fetchProfileBookingStateServer(tenantId).then((state) => {
      if (cancelled || !state) return;
      setIntegration(state.integration);
      if (state.switches.settingsId) {
        setShowSection(state.switches.showProfileBookingSection);
        setShowHeader(state.switches.showHeaderBooking);
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const connected = integration?.status === 'CONNECTED' || integration?.status === 'ERROR';
  const embeddable =
    provider === 'CALENDLY' || provider === 'CAL_COM' || /calendly\.com\/|cal\.com\//i.test(bookingUrl);

  const save = () => {
    setMessage('');
    startTransition(async () => {
      const result = await saveProfileBookingSettingsServer(tenantId, {
        bookingUrl,
        bookingProvider: provider,
        bookingDisplayMode: displayMode,
        showProfileBookingSection: showSection,
        showHeaderBooking: showHeader,
      });
      if (result.profile) onProfileSaved(result.profile);
      setMessage(result.error ?? 'Booking settings saved.');
    });
  };

  const connect = () => {
    setMessage('');
    startTransition(async () => {
      const result = await connectCalendlyServer(tenantId, token);
      if (result.error) {
        setMessage(result.error);
        return;
      }
      setToken('');
      setIntegration(result.integration ?? null);
      // Connecting fills the booking link from Calendly when it was empty.
      const fresh = await fetchPublicProfileServer(tenantId);
      if (fresh) onProfileSaved(fresh);
      setMessage(
        result.integration?.lastError
          ? `Calendly is connected. ${result.integration.lastError}`
          : 'Calendly is connected. New bookings now appear under Appointments.'
      );
      onBookingsChanged();
    });
  };

  const sync = () => {
    setMessage('');
    startTransition(async () => {
      const result = await syncCalendlyServer(tenantId);
      if (result.integration) setIntegration(result.integration);
      setMessage(result.error ?? result.integration?.lastError ?? 'Bookings copied from Calendly.');
      onBookingsChanged();
    });
  };

  const disconnect = () => {
    if (!window.confirm('Stop copying Calendly bookings into the admin? Appointments already copied stay.')) return;
    setMessage('');
    startTransition(async () => {
      const result = await disconnectCalendlyServer(tenantId);
      if (result.integration !== undefined) setIntegration(result.integration);
      setMessage(result.error ?? 'Calendly is disconnected.');
    });
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Appointment booking</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Visitors book time with you on your own booking page. Paste its link here; Calendly and Cal.com pages show
            right on the site.
          </p>
        </div>
        <button type="button" onClick={save} disabled={isPending || !profile.id} className={buttonClass}>
          {isPending ? 'Saving…' : 'Save booking settings'}
        </button>
      </div>

      {!profile.id && <p className="text-sm text-amber-700">Save the public profile above first.</p>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-gray-600">Your booking page link</label>
          <input
            type="url"
            value={bookingUrl}
            placeholder="https://calendly.com/your-name"
            onChange={(e) => setBookingUrl(e.target.value)}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-gray-500">
            In Calendly, copy the link of your page (or of one event type, such as a 30 minute call). A service can have
            its own Book link in Services.
          </p>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600">Booking tool</label>
          <select value={provider} onChange={(e) => setProvider(e.target.value)} className={inputClass}>
            {PROVIDER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-gray-600">Show it as</label>
          <select
            value={displayMode}
            onChange={(e) => setDisplayMode(e.target.value as BookingDisplayMode)}
            className={inputClass}
          >
            {DISPLAY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {!embeddable && displayMode !== 'BUTTON' && bookingUrl.trim() && (
            <p className="mt-1 text-xs text-amber-700">
              Only Calendly and Cal.com pages can show inside the site; this link will show as a button.
            </p>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={showSection} onChange={(e) => setShowSection(e.target.checked)} />
          Show the Book an appointment section on the homepage
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 md:col-span-2">
          <input type="checkbox" checked={showHeader} onChange={(e) => setShowHeader(e.target.checked)} />
          Show Book in the site header
        </label>
      </div>

      <div className="border-t border-gray-200 pt-4 space-y-3">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
          See your Calendly bookings here (optional)
        </h3>
        {loaded && connected && integration && (
          <div className="rounded-xl bg-green-50 border border-green-200 p-3 text-sm text-green-900 space-y-1">
            <p>
              Connected to Calendly
              {integration.accountEmail ? ` as ${integration.accountEmail}` : ''}.
              {integration.lastSyncedAt ? ` Last copied ${formatDateTime(integration.lastSyncedAt)}.` : ''}
            </p>
            {integration.status === 'ERROR' && <p className="text-red-700">Calendly stopped accepting the token.</p>}
            {integration.lastError && <p className="text-amber-800">{integration.lastError}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={sync} disabled={isPending} className={quietButtonClass}>
                Copy bookings now
              </button>
              <button type="button" onClick={disconnect} disabled={isPending} className={quietButtonClass}>
                Disconnect
              </button>
            </div>
          </div>
        )}
        {loaded && (!connected || integration?.status === 'ERROR') && (
          <div className="space-y-2">
            <p className="text-xs text-gray-600">
              In Calendly open{' '}
              <a
                href="https://calendly.com/integrations/api_webhooks"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline"
              >
                Integrations, API and webhooks
              </a>
              , create a personal access token, and paste it here once. Every booking and cancellation is then copied to
              Appointments below and emailed to you. The token is stored encrypted and never shown again.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                autoComplete="off"
                value={token}
                placeholder="Calendly personal access token"
                onChange={(e) => setToken(e.target.value)}
                className={inputClass + ' sm:flex-1'}
              />
              <button
                type="button"
                onClick={connect}
                disabled={isPending || !token.trim() || !profile.id}
                className={buttonClass + ' sm:mt-1'}
              >
                {isPending ? 'Connecting…' : 'Connect Calendly'}
              </button>
            </div>
          </div>
        )}
      </div>

      {message && <p className="text-sm text-gray-700">{message}</p>}
    </div>
  );
}
