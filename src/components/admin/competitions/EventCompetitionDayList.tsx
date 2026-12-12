'use client';

import { useState, useTransition } from 'react';
import type { EventCompetitionDayDTO } from '@/types';
import {
  createCompetitionDayServer,
  patchCompetitionDayServer,
  deleteCompetitionDayServer,
} from '@/app/admin/events/[id]/competitions/ApiServerActions';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';

interface Props {
  eventId: string;
  initialDays: EventCompetitionDayDTO[];
}

const emptyDay = (): Omit<EventCompetitionDayDTO, 'id' | 'tenantId' | 'createdAt' | 'updatedAt' | 'event'> => ({
  dayLabel: '',
  eventDate: new Date().toISOString().slice(0, 10),
  venueName: '',
  venueAddress: '',
  sortOrder: 0,
  notes: '',
});

export default function EventCompetitionDayList({ eventId, initialDays }: Props) {
  const [days, setDays] = useState(initialDays);
  const [editing, setEditing] = useState<EventCompetitionDayDTO | null>(null);
  const [form, setForm] = useState(emptyDay());
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const save = () => {
    startTransition(async () => {
      try {
        setError(null);
        if (editing?.id) {
          const updated = await patchCompetitionDayServer(editing.id, eventId, form);
          setDays((d) => d.map((x) => (x.id === updated.id ? updated : x)));
        } else {
          const created = await createCompetitionDayServer(eventId, form);
          setDays((d) => [...d, created].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
        }
        setEditing(null);
        setForm(emptyDay());
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Save failed');
      }
    });
  };

  const remove = (id: number) => {
    if (!confirm('Delete this day?')) return;
    startTransition(async () => {
      try {
        await deleteCompetitionDayServer(id, eventId);
        setDays((d) => d.filter((x) => x.id !== id));
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Delete failed');
      }
    });
  };

  const startEdit = (day: EventCompetitionDayDTO) => {
    setEditing(day);
    setForm({
      dayLabel: day.dayLabel,
      eventDate: day.eventDate,
      venueName: day.venueName,
      venueAddress: day.venueAddress ?? '',
      sortOrder: day.sortOrder,
      notes: day.notes ?? '',
    });
  };

  return (
    <div className="space-y-6">
      {error && <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{error}</div>}
      <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
        <h3 className="font-semibold mb-4">{editing ? 'Edit day' : 'Add schedule day'}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            placeholder="Day label"
            className="border border-gray-400 rounded-xl px-4 py-2 min-h-[44px]"
            value={form.dayLabel}
            onChange={(e) => setForm((f) => ({ ...f, dayLabel: e.target.value }))}
          />
          <input
            type="date"
            className="border border-gray-400 rounded-xl px-4 py-2 min-h-[44px]"
            value={form.eventDate}
            onChange={(e) => setForm((f) => ({ ...f, eventDate: e.target.value }))}
          />
          <input
            placeholder="Venue name"
            className="border border-gray-400 rounded-xl px-4 py-2 min-h-[44px]"
            value={form.venueName}
            onChange={(e) => setForm((f) => ({ ...f, venueName: e.target.value }))}
          />
          <input
            type="number"
            placeholder="Sort order"
            className="border border-gray-400 rounded-xl px-4 py-2 min-h-[44px]"
            value={form.sortOrder}
            onChange={(e) => setForm((f) => ({ ...f, sortOrder: parseInt(e.target.value, 10) || 0 }))}
          />
          <input
            placeholder="Venue address"
            className="border border-gray-400 rounded-xl px-4 py-2 min-h-[44px] md:col-span-2"
            value={form.venueAddress ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, venueAddress: e.target.value }))}
          />
        </div>
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <AdminLabeledIconButton
            label={isPending ? 'Saving...' : 'Save'}
            intent="save"
            size="sm"
            onClick={save}
            disabled={isPending}
          />
          {editing && (
            <AdminLabeledIconButton
              label="Cancel"
              intent="cancel"
              size="sm"
              onClick={() => {
                setEditing(null);
                setForm(emptyDay());
              }}
            />
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        {days.length === 0 ? (
          <div className="md:hidden px-4 py-8 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <span className="text-sm font-medium text-orange-700">No schedule days yet</span>
            </div>
          </div>
        ) : (
          <AdminMobileCardList className="p-4">
            {days.map((day) => (
              <article key={day.id} className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4">
                <h4 className="text-base font-bold text-gray-900 break-words mb-2">{day.dayLabel}</h4>
                <dl className="grid grid-cols-1 gap-2 text-sm mb-4">
                  <div>
                    <dt className="text-gray-500">Date</dt>
                    <dd className="text-gray-900">{day.eventDate}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Venue</dt>
                    <dd className="text-gray-900">{day.venueName}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Order</dt>
                    <dd className="text-gray-900">{day.sortOrder}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-2 justify-end">
                  <AdminLabeledIconButton label="Edit" intent="edit" size="sm" onClick={() => startEdit(day)} />
                  <AdminLabeledIconButton
                    label="Delete"
                    intent="delete"
                    size="sm"
                    onClick={() => day.id && remove(day.id)}
                  />
                </div>
              </article>
            ))}
          </AdminMobileCardList>
        )}

        <div className="hidden md:block overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-blue-600 text-white">
              <tr>
                <th className="px-4 py-3 text-left">Label</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Venue</th>
                <th className="px-4 py-3 text-left">Order</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {days.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                    No schedule days yet.
                  </td>
                </tr>
              ) : (
                days.map((day) => (
                  <tr key={day.id} className="border-b border-gray-100">
                    <td className="px-4 py-3">{day.dayLabel}</td>
                    <td className="px-4 py-3">{day.eventDate}</td>
                    <td className="px-4 py-3">{day.venueName}</td>
                    <td className="px-4 py-3">{day.sortOrder}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2 justify-end">
                        <AdminLabeledIconButton label="Edit" intent="edit" size="sm" onClick={() => startEdit(day)} />
                        <AdminLabeledIconButton
                          label="Delete"
                          intent="delete"
                          size="sm"
                          onClick={() => day.id && remove(day.id)}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
