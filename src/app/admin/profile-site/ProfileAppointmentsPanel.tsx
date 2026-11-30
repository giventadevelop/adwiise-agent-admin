'use client';

import React, { useCallback, useEffect, useState, useTransition } from 'react';
import type { ProfileAppointmentDTO, ProfileAppointmentStatus } from '@/types/profileSite';
import {
  createProfileAppointmentServer,
  fetchProfileAppointmentsServer,
  updateProfileAppointmentServer,
  type ManualAppointmentInput,
} from './BookingApiServerActions';

const inputClass =
  'mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-2 text-sm';
const smallButtonClass =
  'px-3 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold disabled:opacity-50';

const STATUS_LABELS: Record<ProfileAppointmentStatus, string> = {
  SCHEDULED: 'Scheduled',
  RESCHEDULED: 'Rescheduled',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
  NO_SHOW: 'No-show',
};

const STATUS_STYLES: Record<ProfileAppointmentStatus, string> = {
  SCHEDULED: 'bg-blue-100 text-blue-800',
  RESCHEDULED: 'bg-gray-100 text-gray-700',
  CANCELLED: 'bg-red-100 text-red-800',
  COMPLETED: 'bg-green-100 text-green-800',
  NO_SHOW: 'bg-amber-100 text-amber-800',
};

function formatWhen(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime())) return start;
  const day = s.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const from = s.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  const to = Number.isNaN(e.getTime())
    ? ''
    : ` – ${e.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  return `${day}, ${from}${to}`;
}

function parseAnswers(json?: string | null): { question: string; answer: string }[] {
  if (!json) return [];
  try {
    const rows = JSON.parse(json);
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** datetime-local value (local time) to ISO. */
function localToIso(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

interface Props {
  tenantId: string;
  /** Bumped by the booking panel after a connect or sync. */
  reloadKey: number;
}

/** Appointments booked with the site owner, copied from Calendly or typed here. */
export default function ProfileAppointmentsPanel({ tenantId, reloadKey }: Props) {
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<ProfileAppointmentDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [adding, setAdding] = useState<ManualAppointmentInput | null>(null);
  const [message, setMessage] = useState('');
  const [isPending, startTransition] = useTransition();

  const load = useCallback(async () => {
    setLoading(true);
    setRows(await fetchProfileAppointmentsServer(tenantId, when, status || undefined));
    setLoading(false);
  }, [tenantId, when, status]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const replaceRow = (row: ProfileAppointmentDTO) => setRows((list) => list.map((r) => (r.id === row.id ? row : r)));

  const update = (id: number, changes: { status?: ProfileAppointmentStatus; ownerNotes?: string }) => {
    setMessage('');
    startTransition(async () => {
      const result = await updateProfileAppointmentServer(tenantId, id, changes);
      if (result.appointment) replaceRow(result.appointment);
      setMessage(result.error ?? 'Appointment updated.');
    });
  };

  const addManual = () => {
    if (!adding) return;
    if (!adding.inviteeEmail?.trim() || !adding.startAt || !adding.endAt) {
      setMessage('Email, start and end are required.');
      return;
    }
    setMessage('');
    startTransition(async () => {
      const result = await createProfileAppointmentServer(tenantId, {
        ...adding,
        inviteeEmail: adding.inviteeEmail.trim(),
        startAt: localToIso(adding.startAt),
        endAt: localToIso(adding.endAt),
      });
      if (result.error) {
        setMessage(result.error);
        return;
      }
      setAdding(null);
      setMessage('Appointment added.');
      load();
    });
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Appointments</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Times are shown in your browser&apos;s time zone. Cancel or move a Calendly booking in Calendly; it updates
            here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {(['upcoming', 'past'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWhen(w)}
              className={`px-3 py-1 rounded-lg text-sm font-semibold ${
                when === w ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {w === 'upcoming' ? 'Upcoming' : 'Past'}
            </button>
          ))}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="border border-gray-400 rounded-lg px-2 py-1 text-sm"
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              setAdding({
                inviteeName: '',
                inviteeEmail: '',
                inviteePhone: '',
                startAt: '',
                endAt: '',
                eventTypeName: '',
                ownerNotes: '',
              })
            }
            className="px-3 py-1 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 text-sm font-semibold"
          >
            Add appointment
          </button>
        </div>
      </div>

      {adding && (
        <div className="rounded-xl border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <p className="md:col-span-3 text-sm text-gray-600">For a booking taken by phone or in person.</p>
          {(
            [
              ['inviteeName', 'Name', 'text'],
              ['inviteeEmail', 'Email *', 'email'],
              ['inviteePhone', 'Phone', 'text'],
              ['startAt', 'Starts *', 'datetime-local'],
              ['endAt', 'Ends *', 'datetime-local'],
              ['eventTypeName', 'Service', 'text'],
            ] as const
          ).map(([name, label, type]) => (
            <div key={name}>
              <label className="block text-xs font-medium text-gray-600">{label}</label>
              <input
                type={type}
                value={String(adding[name] ?? '')}
                onChange={(e) => setAdding((a) => (a ? { ...a, [name]: e.target.value } : a))}
                className={inputClass}
              />
            </div>
          ))}
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-gray-600">Notes</label>
            <textarea
              rows={2}
              value={adding.ownerNotes ?? ''}
              onChange={(e) => setAdding((a) => (a ? { ...a, ownerNotes: e.target.value } : a))}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button
              type="button"
              onClick={addManual}
              disabled={isPending}
              className="px-4 py-2 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-sm disabled:opacity-50"
            >
              Save appointment
            </button>
            <button
              type="button"
              onClick={() => setAdding(null)}
              className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-gray-500">
          {when === 'upcoming' ? 'No upcoming appointments.' : 'No past appointments.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-gray-500 border-b">
                <th className="py-2 pr-4">When</th>
                <th className="py-2 pr-4">Who</th>
                <th className="py-2 pr-4">Service</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">From</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const id = row.id as number;
                const st = (row.status ?? 'SCHEDULED') as ProfileAppointmentStatus;
                const open = openId === id;
                const answers = parseAnswers(row.answersJson);
                return (
                  <React.Fragment key={id}>
                    <tr className="border-b align-top">
                      <td className="py-2 pr-4 whitespace-nowrap">{formatWhen(row.startAt, row.endAt)}</td>
                      <td className="py-2 pr-4">
                        <div className="font-medium text-gray-900">{row.inviteeName || '—'}</div>
                        <a href={`mailto:${row.inviteeEmail}`} className="text-blue-700 underline text-xs">
                          {row.inviteeEmail}
                        </a>
                      </td>
                      <td className="py-2 pr-4">{row.eventTypeName || '—'}</td>
                      <td className="py-2 pr-4">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[st]}`}>
                          {STATUS_LABELS[st] ?? st}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-xs text-gray-600">
                        {row.source === 'CALENDLY' ? 'Calendly' : 'Typed here'}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          className={smallButtonClass}
                          onClick={() => {
                            setOpenId(open ? null : id);
                            setNotes(row.ownerNotes ?? '');
                          }}
                        >
                          {open ? 'Close' : 'Details'}
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="border-b bg-gray-50">
                        <td colSpan={6} className="p-4 space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                            {row.inviteePhone && <p>Phone: {row.inviteePhone}</p>}
                            {row.inviteeTimeZone && <p>Their time zone: {row.inviteeTimeZone}</p>}
                            {row.locationValue && (
                              <p className="break-all">
                                Where:{' '}
                                {/^https?:\/\//.test(row.locationValue) ? (
                                  <a
                                    href={row.locationValue}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-700 underline"
                                  >
                                    {row.locationValue}
                                  </a>
                                ) : (
                                  row.locationValue
                                )}
                              </p>
                            )}
                            {row.cancelReason && <p>Reason: {row.cancelReason}</p>}
                          </div>
                          {answers.length > 0 && (
                            <ul className="text-sm space-y-1">
                              {answers.map((qa, i) => (
                                <li key={i}>
                                  <span className="text-gray-500">{qa.question}</span>
                                  <br />
                                  {qa.answer}
                                </li>
                              ))}
                            </ul>
                          )}
                          <div>
                            <label className="block text-xs font-medium text-gray-600">Your notes</label>
                            <textarea
                              rows={2}
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              className={inputClass}
                            />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isPending}
                              className={smallButtonClass}
                              onClick={() => update(id, { ownerNotes: notes })}
                            >
                              Save notes
                            </button>
                            {st !== 'COMPLETED' && (
                              <button
                                type="button"
                                disabled={isPending}
                                className={smallButtonClass}
                                onClick={() => update(id, { status: 'COMPLETED' })}
                              >
                                Mark completed
                              </button>
                            )}
                            {st !== 'NO_SHOW' && (
                              <button
                                type="button"
                                disabled={isPending}
                                className={smallButtonClass}
                                onClick={() => update(id, { status: 'NO_SHOW' })}
                              >
                                Mark no-show
                              </button>
                            )}
                            {row.source !== 'CALENDLY' && st !== 'CANCELLED' && (
                              <button
                                type="button"
                                disabled={isPending}
                                className={smallButtonClass}
                                onClick={() => update(id, { status: 'CANCELLED' })}
                              >
                                Mark cancelled
                              </button>
                            )}
                            {row.source === 'CALENDLY' && row.cancelUrl && st === 'SCHEDULED' && (
                              <a
                                href={row.cancelUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={smallButtonClass}
                              >
                                Cancel in Calendly
                              </a>
                            )}
                            {row.source === 'CALENDLY' && row.rescheduleUrl && st === 'SCHEDULED' && (
                              <a
                                href={row.rescheduleUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={smallButtonClass}
                              >
                                Reschedule in Calendly
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {message && <p className="text-sm text-gray-700">{message}</p>}
    </div>
  );
}
