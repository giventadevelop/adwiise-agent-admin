'use client';

import { useEffect, useState } from 'react';
import { createPublicFacilityBookingServer } from '@/app/admin/facilities/ApiServerActions';
import type { FacilityRatePlanDTO, FacilitySpaceDTO } from '@/types/facility';

function parseList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { content?: unknown }).content)) {
    return (data as { content: T[] }).content;
  }
  return [];
}

export default function FacilitiesPublicClient() {
  const [spaces, setSpaces] = useState<FacilitySpaceDTO[]>([]);
  const [rates, setRates] = useState<FacilityRatePlanDTO[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [form, setForm] = useState({
    requesterName: '',
    requesterEmail: '',
    requesterPhone: '',
    organizationName: '',
    purpose: '',
    startAt: '',
    endAt: '',
    ratePlanId: '',
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [spacesRes, ratesRes] = await Promise.all([
          fetch('/api/proxy/facility-spaces?isPublic.equals=true&isActive.equals=true&size=50&sort=sortOrder,asc', {
            cache: 'no-store',
          }),
          fetch('/api/proxy/facility-rate-plans?isActive.equals=true&size=100', { cache: 'no-store' }),
        ]);
        if (spacesRes.ok) setSpaces(parseList(await spacesRes.json()));
        if (ratesRes.ok) setRates(parseList(await ratesRes.json()));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  const spaceRates = rates.filter((r) => r.facilitySpaceId === selectedSpaceId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSpaceId) {
      setError('Select a space');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const selectedRate = spaceRates.find((r) => String(r.id) === form.ratePlanId);
      const booking = await createPublicFacilityBookingServer({
        facilitySpaceId: selectedSpaceId,
        ratePlanId: form.ratePlanId ? Number(form.ratePlanId) : null,
        requesterName: form.requesterName.trim(),
        requesterEmail: form.requesterEmail.trim(),
        requesterPhone: form.requesterPhone.trim() || null,
        organizationName: form.organizationName.trim() || null,
        purpose: form.purpose.trim() || null,
        startAt: new Date(form.startAt).toISOString(),
        endAt: new Date(form.endAt).toISOString(),
        quotedAmount: selectedRate ? Number(selectedRate.amount) : 0,
        depositAmount: selectedRate ? Number(selectedRate.depositAmount) : 0,
        currency: selectedRate?.currency || 'USD',
      });
      setSuccess(`Request #${booking.id} submitted. We will email you after review.`);
      setForm({
        requesterName: '',
        requesterEmail: '',
        requesterPhone: '',
        organizationName: '',
        purpose: '',
        startAt: '',
        endAt: '',
        ratePlanId: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="text-gray-500">Loading spaces…</p>;

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Available spaces</h2>
        {spaces.length === 0 && <p className="text-gray-500">No public spaces are listed yet.</p>}
        {spaces.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSelectedSpaceId(s.id ?? null)}
            className={`w-full text-left bg-white rounded-xl shadow p-5 border-2 transition-all ${
              selectedSpaceId === s.id ? 'border-cyan-500' : 'border-transparent hover:border-cyan-200'
            }`}
          >
            <div className="font-semibold text-lg">{s.name}</div>
            {s.capacity != null && <div className="text-sm text-gray-500">Capacity {s.capacity}</div>}
            {s.description && <p className="text-sm text-gray-600 mt-2 line-clamp-3">{s.description}</p>}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Request a booking</h2>
        {!selectedSpaceId && <p className="text-gray-500 mb-4">Select a space to continue.</p>}
        {error && <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>}
        {success && (
          <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">{success}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          {spaceRates.length > 0 && (
            <select
              className="w-full border border-gray-400 rounded-xl px-4 py-3"
              value={form.ratePlanId}
              onChange={(e) => setForm((p) => ({ ...p, ratePlanId: e.target.value }))}
            >
              <option value="">Rate plan (optional)</option>
              {spaceRates.map((r) => (
                <option key={r.id} value={r.id ?? ''}>
                  {r.label || r.rateType} — ${Number(r.amount).toFixed(2)} (deposit $
                  {Number(r.depositAmount).toFixed(2)})
                </option>
              ))}
            </select>
          )}
          <input
            className="w-full border border-gray-400 rounded-xl px-4 py-3"
            placeholder="Your name *"
            value={form.requesterName}
            onChange={(e) => setForm((p) => ({ ...p, requesterName: e.target.value }))}
            required
            disabled={!selectedSpaceId}
          />
          <input
            type="email"
            className="w-full border border-gray-400 rounded-xl px-4 py-3"
            placeholder="Email *"
            value={form.requesterEmail}
            onChange={(e) => setForm((p) => ({ ...p, requesterEmail: e.target.value }))}
            required
            disabled={!selectedSpaceId}
          />
          <input
            className="w-full border border-gray-400 rounded-xl px-4 py-3"
            placeholder="Phone"
            value={form.requesterPhone}
            onChange={(e) => setForm((p) => ({ ...p, requesterPhone: e.target.value }))}
            disabled={!selectedSpaceId}
          />
          <input
            className="w-full border border-gray-400 rounded-xl px-4 py-3"
            placeholder="Organization"
            value={form.organizationName}
            onChange={(e) => setForm((p) => ({ ...p, organizationName: e.target.value }))}
            disabled={!selectedSpaceId}
          />
          <textarea
            className="w-full border border-gray-400 rounded-xl px-4 py-3"
            placeholder="Purpose / event description"
            rows={3}
            value={form.purpose}
            onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
            disabled={!selectedSpaceId}
          />
          <label className="block text-sm text-gray-600">Start *</label>
          <input
            type="datetime-local"
            className="w-full border border-gray-400 rounded-xl px-4 py-3"
            value={form.startAt}
            onChange={(e) => setForm((p) => ({ ...p, startAt: e.target.value }))}
            required
            disabled={!selectedSpaceId}
          />
          <label className="block text-sm text-gray-600">End *</label>
          <input
            type="datetime-local"
            className="w-full border border-gray-400 rounded-xl px-4 py-3"
            value={form.endAt}
            onChange={(e) => setForm((p) => ({ ...p, endAt: e.target.value }))}
            required
            disabled={!selectedSpaceId}
          />
          <button
            type="submit"
            disabled={!selectedSpaceId || submitting}
            className="w-full h-14 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold disabled:opacity-50"
          >
            {submitting ? 'Submitting…' : 'Submit request'}
          </button>
        </form>
      </div>
    </div>
  );
}
