'use client';

import { useEffect, useState } from 'react';
import {
  approveFacilityBookingServer,
  denyFacilityBookingServer,
  deleteFacilityRecordServer,
  fetchFacilityListServer,
  saveFacilityBlackoutServer,
  saveFacilityRatePlanServer,
  saveFacilitySpaceServer,
} from './ApiServerActions';
import type {
  FacilityBlackoutDTO,
  FacilityBookingDTO,
  FacilityRatePlanDTO,
  FacilitySpaceDTO,
} from '@/types/facility';

type Tab = 'spaces' | 'rates' | 'blackouts' | 'bookings';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export default function FacilitiesAdminClient() {
  const [tab, setTab] = useState<Tab>('bookings');
  const [spaces, setSpaces] = useState<FacilitySpaceDTO[]>([]);
  const [rates, setRates] = useState<FacilityRatePlanDTO[]>([]);
  const [blackouts, setBlackouts] = useState<FacilityBlackoutDTO[]>([]);
  const [bookings, setBookings] = useState<FacilityBookingDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [spaceForm, setSpaceForm] = useState({ name: '', capacity: '', description: '' });
  const [rateForm, setRateForm] = useState({
    facilitySpaceId: '',
    rateType: 'HOURLY',
    amount: '',
    depositAmount: '',
    label: '',
  });
  const [blackoutForm, setBlackoutForm] = useState({
    facilitySpaceId: '',
    startAt: '',
    endAt: '',
    reason: '',
  });

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      const [s, r, b, k] = await Promise.all([
        fetchFacilityListServer<FacilitySpaceDTO>('facility-spaces', 0, 100, 'sortOrder,asc'),
        fetchFacilityListServer<FacilityRatePlanDTO>('facility-rate-plans', 0, 100, 'id,desc'),
        fetchFacilityListServer<FacilityBlackoutDTO>('facility-blackouts', 0, 100, 'startAt,asc'),
        fetchFacilityListServer<FacilityBookingDTO>('facility-bookings', 0, 100, 'createdAt,desc'),
      ]);
      setSpaces(s.rows);
      setRates(r.rows);
      setBlackouts(b.rows);
      setBookings(k.rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  async function handleCreateSpace(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await saveFacilitySpaceServer({
        tenantId: '',
        name: spaceForm.name.trim(),
        slug: slugify(spaceForm.name),
        description: spaceForm.description || null,
        capacity: spaceForm.capacity ? Number(spaceForm.capacity) : null,
        isActive: true,
        isPublic: true,
        sortOrder: spaces.length,
      });
      setSpaceForm({ name: '', capacity: '', description: '' });
      setMessage('Space saved');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleCreateRate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveFacilityRatePlanServer({
        tenantId: '',
        facilitySpaceId: Number(rateForm.facilitySpaceId),
        rateType: rateForm.rateType as FacilityRatePlanDTO['rateType'],
        amount: Number(rateForm.amount) || 0,
        depositAmount: Number(rateForm.depositAmount) || 0,
        currency: 'USD',
        label: rateForm.label || null,
        isActive: true,
      });
      setRateForm({ facilitySpaceId: '', rateType: 'HOURLY', amount: '', depositAmount: '', label: '' });
      setMessage('Rate plan saved');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleCreateBlackout(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveFacilityBlackoutServer({
        tenantId: '',
        facilitySpaceId: blackoutForm.facilitySpaceId
          ? Number(blackoutForm.facilitySpaceId)
          : null,
        startAt: new Date(blackoutForm.startAt).toISOString(),
        endAt: new Date(blackoutForm.endAt).toISOString(),
        reason: blackoutForm.reason || null,
        allDay: false,
      });
      setBlackoutForm({ facilitySpaceId: '', startAt: '', endAt: '', reason: '' });
      setMessage('Blackout saved');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'bookings', label: 'Booking inbox' },
    { id: 'spaces', label: 'Spaces' },
    { id: 'rates', label: 'Rate plans' },
    { id: 'blackouts', label: 'Blackouts' },
  ];

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg font-semibold transition-all ${
              tab === t.id ? 'bg-cyan-600 text-white' : 'bg-cyan-100 text-cyan-800 hover:bg-cyan-200'
            }`}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void reload()}
          className="ml-auto px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold"
        >
          Refresh
        </button>
      </div>

      {loading && <p className="text-gray-500 mb-4">Loading…</p>}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}
      {message && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">{message}</div>
      )}

      {tab === 'spaces' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateSpace} className="bg-white rounded-xl shadow p-6 space-y-3">
            <h2 className="font-semibold text-lg">Add space</h2>
            <input
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="Name (e.g. Parish Hall)"
              value={spaceForm.name}
              onChange={(e) => setSpaceForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <input
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="Capacity"
              value={spaceForm.capacity}
              onChange={(e) => setSpaceForm((p) => ({ ...p, capacity: e.target.value }))}
            />
            <textarea
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="Description"
              value={spaceForm.description}
              onChange={(e) => setSpaceForm((p) => ({ ...p, description: e.target.value }))}
              rows={3}
            />
            <button type="submit" className="h-14 px-6 rounded-xl bg-cyan-100 hover:bg-cyan-200 font-semibold text-cyan-700">
              Save space
            </button>
          </form>
          <div className="grid gap-4 md:grid-cols-2">
            {spaces.map((s) => (
              <div key={s.id} className="bg-white rounded-xl shadow p-4 flex justify-between gap-3">
                <div>
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-sm text-gray-500">
                    slug: {s.slug} · capacity: {s.capacity ?? '—'} · {s.isPublic ? 'public' : 'private'}
                  </div>
                </div>
                <button
                  type="button"
                  className="text-red-600 text-sm font-semibold"
                  onClick={async () => {
                    if (s.id && confirm('Delete this space?')) {
                      await deleteFacilityRecordServer('facility-spaces', s.id);
                      await reload();
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'rates' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateRate} className="bg-white rounded-xl shadow p-6 space-y-3">
            <h2 className="font-semibold text-lg">Add rate plan</h2>
            <select
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              value={rateForm.facilitySpaceId}
              onChange={(e) => setRateForm((p) => ({ ...p, facilitySpaceId: e.target.value }))}
              required
            >
              <option value="">Select space</option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id ?? ''}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              value={rateForm.rateType}
              onChange={(e) => setRateForm((p) => ({ ...p, rateType: e.target.value }))}
            >
              <option value="HOURLY">Hourly</option>
              <option value="HALF_DAY">Half day</option>
              <option value="FULL_DAY">Full day</option>
              <option value="CUSTOM">Custom</option>
            </select>
            <input
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="Amount"
              value={rateForm.amount}
              onChange={(e) => setRateForm((p) => ({ ...p, amount: e.target.value }))}
              required
            />
            <input
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="Deposit amount"
              value={rateForm.depositAmount}
              onChange={(e) => setRateForm((p) => ({ ...p, depositAmount: e.target.value }))}
            />
            <input
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="Label (optional)"
              value={rateForm.label}
              onChange={(e) => setRateForm((p) => ({ ...p, label: e.target.value }))}
            />
            <button type="submit" className="h-14 px-6 rounded-xl bg-cyan-100 hover:bg-cyan-200 font-semibold text-cyan-700">
              Save rate plan
            </button>
          </form>
          <ul className="space-y-2">
            {rates.map((r) => (
              <li key={r.id} className="bg-white rounded-xl shadow p-4 text-sm">
                Space #{r.facilitySpaceId} · {r.rateType} · ${Number(r.amount).toFixed(2)} · deposit $
                {Number(r.depositAmount).toFixed(2)} {r.label ? `· ${r.label}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'blackouts' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateBlackout} className="bg-white rounded-xl shadow p-6 space-y-3">
            <h2 className="font-semibold text-lg">Add blackout</h2>
            <select
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              value={blackoutForm.facilitySpaceId}
              onChange={(e) => setBlackoutForm((p) => ({ ...p, facilitySpaceId: e.target.value }))}
            >
              <option value="">All spaces</option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id ?? ''}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              value={blackoutForm.startAt}
              onChange={(e) => setBlackoutForm((p) => ({ ...p, startAt: e.target.value }))}
              required
            />
            <input
              type="datetime-local"
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              value={blackoutForm.endAt}
              onChange={(e) => setBlackoutForm((p) => ({ ...p, endAt: e.target.value }))}
              required
            />
            <input
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              placeholder="Reason"
              value={blackoutForm.reason}
              onChange={(e) => setBlackoutForm((p) => ({ ...p, reason: e.target.value }))}
            />
            <button type="submit" className="h-14 px-6 rounded-xl bg-cyan-100 hover:bg-cyan-200 font-semibold text-cyan-700">
              Save blackout
            </button>
          </form>
          <ul className="space-y-2">
            {blackouts.map((b) => (
              <li key={b.id} className="bg-white rounded-xl shadow p-4 text-sm">
                {b.startAt} → {b.endAt} · space {b.facilitySpaceId ?? 'ALL'} · {b.reason || '—'}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-4">
          {bookings.length === 0 && <p className="text-gray-500">No booking requests yet.</p>}
          {bookings.map((b) => (
            <div key={b.id} className="bg-white rounded-xl shadow p-5">
              <div className="flex flex-wrap justify-between gap-3 mb-2">
                <div>
                  <div className="font-semibold text-lg">{b.requesterName}</div>
                  <div className="text-sm text-gray-600">
                    {b.requesterEmail}
                    {b.organizationName ? ` · ${b.organizationName}` : ''}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full text-sm font-semibold bg-cyan-50 text-cyan-800">
                  {b.status}
                </span>
              </div>
              <div className="text-sm text-gray-700 mb-3">
                Space #{b.facilitySpaceId} · {new Date(b.startAt).toLocaleString()} →{' '}
                {new Date(b.endAt).toLocaleString()}
                <br />
                Quote ${Number(b.quotedAmount).toFixed(2)} · Deposit ${Number(b.depositAmount).toFixed(2)}{' '}
                {b.currency}
                {b.purpose ? (
                  <>
                    <br />
                    Purpose: {b.purpose}
                  </>
                ) : null}
              </div>
              {b.status === 'REQUESTED' && (
                <div className="flex gap-3">
                  <button
                    type="button"
                    className="h-12 px-5 rounded-xl bg-green-100 hover:bg-green-200 text-green-700 font-semibold"
                    onClick={async () => {
                      if (!b.id) return;
                      try {
                        await approveFacilityBookingServer(b.id);
                        setMessage(`Booking #${b.id} approved`);
                        await reload();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      }
                    }}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="h-12 px-5 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 font-semibold"
                    onClick={async () => {
                      if (!b.id) return;
                      try {
                        await denyFacilityBookingServer(b.id);
                        setMessage(`Booking #${b.id} denied`);
                        await reload();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      }
                    }}
                  >
                    Deny
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
