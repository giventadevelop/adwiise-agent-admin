'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FacilityAvailabilityCalendar,
  facilityConflictMessage,
  findFacilityTimeConflict,
  isoToDatetimeLocalValue,
  mapFacilityBookingApiError,
  spaceBrandingImageUrl,
  type SfFacilityAvailabilityInterval,
} from '@adwiise/site-features/facility-rentals';
import '@adwiise/site-features/styles.css';
import {
  createPublicFacilityBookingServer,
  fetchFacilityAvailabilityServer,
} from '@/app/admin/facilities/ApiServerActions';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import type {
  FacilityAmenityCatalogDTO,
  FacilityRatePlanDTO,
  FacilitySpaceDTO,
} from '@/types/facility';

function parseList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { content?: unknown }).content)) {
    return (data as { content: T[] }).content;
  }
  return [];
}

function amenityLabel(code: string, catalog: FacilityAmenityCatalogDTO[]): string {
  const match = catalog.find((row) => row.code === code);
  return (
    match?.label ||
    code.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export default function FacilitiesPublicClient() {
  const [spaces, setSpaces] = useState<FacilitySpaceDTO[]>([]);
  const [rates, setRates] = useState<FacilityRatePlanDTO[]>([]);
  const [amenityCatalog, setAmenityCatalog] = useState<FacilityAmenityCatalogDTO[]>([]);
  const [albumMedia, setAlbumMedia] = useState<{ fileUrl: string; title?: string | null }[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [successCheckoutHref, setSuccessCheckoutHref] = useState<string | null>(null);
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
  const [availabilityIntervals, setAvailabilityIntervals] = useState<SfFacilityAvailabilityInterval[]>([]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [spacesRes, ratesRes, amenitiesRes] = await Promise.all([
          fetch('/api/proxy/facility-spaces?isPublic.equals=true&isActive.equals=true&size=50&sort=sortOrder,asc', {
            cache: 'no-store',
          }),
          fetch('/api/proxy/facility-rate-plans?isActive.equals=true&size=100', { cache: 'no-store' }),
          fetch('/api/proxy/facility-amenity-catalogs', { cache: 'no-store' }),
        ]);
        if (spacesRes.ok) {
          const rows = parseList<FacilitySpaceDTO>(await spacesRes.json());
          setSpaces(rows);
          if (rows.length === 1 && rows[0].id != null) {
            setSelectedSpaceId(Number(rows[0].id));
          }
        }
        if (ratesRes.ok) setRates(parseList(await ratesRes.json()));
        if (amenitiesRes.ok) setAmenityCatalog(parseList(await amenitiesRes.json()));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  const spaceRates = rates.filter((r) => r.facilitySpaceId === selectedSpaceId);
  const selectedSpace = spaces.find((s) => s.id === selectedSpaceId) || null;

  useEffect(() => {
    const albumId = selectedSpace?.galleryAlbumId != null ? Number(selectedSpace.galleryAlbumId) : null;
    if (!albumId || albumId <= 0) {
      setAlbumMedia([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/proxy/event-medias?albumId.equals=${albumId}&isPublic.equals=true&sort=displayOrder,asc&size=50`,
          { cache: 'no-store' }
        );
        if (!res.ok || cancelled) return;
        const rows = parseList<{ fileUrl?: string; title?: string | null }>(await res.json());
        if (!cancelled) {
          setAlbumMedia(rows.filter((m) => !!m.fileUrl).map((m) => ({ fileUrl: m.fileUrl!, title: m.title })));
        }
      } catch {
        if (!cancelled) setAlbumMedia([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedSpace?.galleryAlbumId]);
  const brandingSpace = selectedSpace || (spaces.length === 1 ? spaces[0] : null);
  const brandHeroUrl = spaceBrandingImageUrl(brandingSpace);
  const selectedRate = spaceRates.find((r) => String(r.id) === form.ratePlanId) || null;
  const suggestionDurationHours = Math.max(1, Number(selectedRate?.minHours) || 1);

  const startIso = form.startAt ? new Date(form.startAt).toISOString() : '';
  const endIso = form.endAt ? new Date(form.endAt).toISOString() : '';
  const conflictMessage = useMemo(() => {
    if (!form.startAt || !form.endAt || Number.isNaN(new Date(form.startAt).getTime())) return null;
    return facilityConflictMessage(findFacilityTimeConflict(availabilityIntervals, startIso, endIso));
  }, [availabilityIntervals, form.startAt, form.endAt, startIso, endIso]);

  useEffect(() => {
    if (conflictMessage) setError(conflictMessage);
  }, [conflictMessage]);

  const loadAvailability = useCallback(async (id: number, from: string, to: string) => {
    const rows = await fetchFacilityAvailabilityServer(id, from, to);
    return rows as SfFacilityAvailabilityInterval[];
  }, []);

  const onIntervalsChange = useCallback((rows: SfFacilityAvailabilityInterval[]) => {
    setAvailabilityIntervals(rows);
  }, []);

  const applyCalendarDay = (ymd: string) => {
    setForm((f) => {
      const startH = f.startAt.includes('T') ? f.startAt.slice(11, 16) : '09:00';
      let endH = f.endAt.includes('T') ? f.endAt.slice(11, 16) : '10:00';
      const nextStart = `${ymd}T${startH}`;
      let nextEnd = `${ymd}T${endH}`;
      if (nextEnd <= nextStart) {
        const [hh, mm] = startH.split(':').map((n) => Number(n) || 0);
        const bumped = new Date(2000, 0, 1, hh + 1, mm);
        endH = `${String(bumped.getHours()).padStart(2, '0')}:${String(bumped.getMinutes()).padStart(2, '0')}`;
        nextEnd = `${ymd}T${endH}`;
      }
      return { ...f, startAt: nextStart, endAt: nextEnd };
    });
    setError(null);
  };

  const applyCalendarRange = (rangeStartIso: string, rangeEndIso: string) => {
    setForm((f) => ({
      ...f,
      startAt: isoToDatetimeLocalValue(rangeStartIso),
      endAt: isoToDatetimeLocalValue(rangeEndIso),
    }));
    setError(null);
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSpaceId) {
      setError('Select a space');
      return;
    }
    const conflict = findFacilityTimeConflict(
      availabilityIntervals,
      new Date(form.startAt).toISOString(),
      new Date(form.endAt).toISOString(),
    );
    const conflictMsg = facilityConflictMessage(conflict);
    if (conflictMsg) {
      setError(conflictMsg);
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const rate = spaceRates.find((r) => String(r.id) === form.ratePlanId);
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
        quotedAmount: rate ? Number(rate.amount) : 0,
        depositAmount: rate ? Number(rate.depositAmount) : 0,
        currency: rate?.currency || 'USD',
      });
      setSuccess(`Request #${booking.id} submitted. We will email you after review.`);
      const space = spaces.find((s) => Number(s.id) === selectedSpaceId);
      const manual =
        space &&
        (space.paymentFlowMode === 'MANUAL_ONLY' ||
          space.paymentFlowMode === 'HYBRID' ||
          space.manualPaymentEnabled);
      setSuccessCheckoutHref(
        manual
          ? `/facilities/manual-checkout?spaceId=${selectedSpaceId}${booking.id != null ? `&bookingId=${booking.id}` : ''}`
          : null
      );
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
      setError(mapFacilityBookingApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p className="sf-muted">Loading spaces…</p>;

  return (
    <div className="sf-root sf-facility-rentals" data-sf-feature="facility-rentals">
      <div className="sf-fr-layout sf-fr-layout--stacked">
        {brandHeroUrl ? (
          <div className="sf-fr-brand-hero" data-sf-part="space-brand-hero">
            <img
              src={brandHeroUrl}
              alt={brandingSpace?.name ? `${brandingSpace.name} banner` : 'Facility banner'}
            />
          </div>
        ) : null}
        <section className="sf-fr-spaces" aria-label="Available spaces">
          <h2 className="sf-section-heading">Available spaces</h2>
          {spaces.length === 0 && <p className="sf-muted">No public spaces are listed yet.</p>}
          <ul className="sf-fr-space-dial">
            {spaces.map((s) => {
              const id = Number(s.id);
              const selected = selectedSpaceId === id;
              const thumb = spaceBrandingImageUrl(s);
              const address = s.addressText?.trim() || '';
              return (
                <li key={id} className="sf-fr-space-dial-item">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSpaceId(s.id ?? null);
                      setAvailabilityIntervals([]);
                      setError(null);
                    }}
                    className={`sf-card sf-fr-space sf-fr-space--tile${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt=""
                        className="sf-fr-space-img"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                    <span className="sf-fr-space-body">
                      <span className="sf-fr-space-name">{s.name}</span>
                      {s.capacity != null || address ? (
                        <span className="sf-fr-space-meta">
                          {s.capacity != null ? (
                            <span className="sf-fr-space-meta-line sf-fr-space-meta-line--capacity">
                              Up to {s.capacity} people
                            </span>
                          ) : null}
                          {address ? (
                            <span className="sf-fr-space-meta-line sf-fr-space-meta-line--address">
                              {address}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                      {s.description ? <span className="sf-fr-space-desc sf-small">{s.description}</span> : null}
                      {Array.isArray(s.amenityCodes) && s.amenityCodes.length > 0 ? (
                        <span className="sf-fr-amenity-chips" aria-label="Amenities">
                          {s.amenityCodes.slice(0, 4).map((code) => (
                            <span key={code} className="sf-fr-amenity-chip">
                              {amenityLabel(code, amenityCatalog)}
                            </span>
                          ))}
                          {s.amenityCodes.length > 4 ? (
                            <span className="sf-fr-amenity-chip sf-fr-amenity-chip--more">
                              +{s.amenityCodes.length - 4}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="sf-fr-request" aria-label="Booking request">
          <form onSubmit={handleSubmit} className="sf-card sf-fr-form" noValidate>
            <div className="sf-fr-summary-card sf-fr-summary-card--request">
              <h2 className="sf-section-heading">Request a booking</h2>
              {selectedSpace ? (
                <>
                  <p className="sf-fr-summary-row">
                    <span className="sf-fr-summary-kicker">Space</span>
                    <span className="sf-strong">{selectedSpace.name}</span>
                  </p>
                  {selectedSpace.addressText?.trim() ? (
                    <p className="sf-fr-summary-row sf-fr-summary-row--location" data-sf-part="space-address">
                      <span className="sf-fr-summary-kicker">Location</span>
                      <span className="sf-fr-summary-location-text">
                        {selectedSpace.addressText.trim()}
                      </span>
                    </p>
                  ) : null}
                  {Array.isArray(selectedSpace.amenityCodes) && selectedSpace.amenityCodes.length > 0 ? (
                    <div className="sf-fr-summary-row sf-fr-summary-row--amenities">
                      <span className="sf-fr-summary-kicker">Amenities</span>
                      <span className="sf-fr-amenity-chips">
                        {selectedSpace.amenityCodes.map((code) => (
                          <span key={code} className="sf-fr-amenity-chip">
                            {amenityLabel(code, amenityCatalog)}
                          </span>
                        ))}
                      </span>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="sf-muted sf-small mb-3">Select a space above to continue.</p>
              )}
            </div>
            {albumMedia.length > 0 ? (
              <div className="sf-fr-album-gallery" aria-label="Space photos">
                <h3 className="sf-fr-field-group-title">Photos</h3>
                <ul className="sf-fr-album-strip">
                  {albumMedia.map((media, idx) => (
                    <li key={`${media.fileUrl}-${idx}`} className="sf-fr-album-strip-item">
                      <a href={media.fileUrl} target="_blank" rel="noopener noreferrer">
                        <img
                          src={media.fileUrl}
                          alt={media.title || `Space photo ${idx + 1}`}
                          className="sf-fr-album-strip-img"
                          loading="lazy"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {error && (
              <div className="sf-alert" role="alert">
                <div className="sf-alert-body">
                  <h3 className="sf-alert-title">Request not sent</h3>
                  <p>{error}</p>
                </div>
              </div>
            )}
            {success && (
              <div className="sf-notice" role="status">
                <p>{success}</p>
                {successCheckoutHref ? (
                  <p className="sf-small mt-2">
                    This space collects deposits offline.{' '}
                    <a className="sf-link" href={successCheckoutHref}>
                      View payment instructions
                    </a>
                    .
                  </p>
                ) : null}
              </div>
            )}

            <div className="sf-fr-detail-grid">
              {selectedSpaceId != null && selectedSpace ? (
                <FacilityAvailabilityCalendar
                  spaceId={selectedSpaceId}
                  spaceName={selectedSpace.name}
                  timeZone={selectedSpace.timezone}
                  loadAvailability={loadAvailability}
                  privacyMode
                  onSelectDay={(ymd) => applyCalendarDay(ymd)}
                  onApplyRange={applyCalendarRange}
                  onIntervalsChange={onIntervalsChange}
                  suggestionDurationHours={suggestionDurationHours}
                  bufferHours={1}
                />
              ) : null}

              <fieldset className="sf-fr-fields" disabled={!selectedSpaceId || submitting}>
                <div className="sf-fr-field-group sf-fr-field-group--schedule">
                  <h3 className="sf-fr-field-group-title">Schedule &amp; rate</h3>
                  {spaceRates.length > 0 && (
                    <div className="sf-fr-field">
                      <label className="sf-label" htmlFor="pub-fr-rate">
                        Rate plan
                      </label>
                      <select
                        id="pub-fr-rate"
                        className="sf-input"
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
                    </div>
                  )}
                  <div className="sf-grid-2">
                    <div className="sf-fr-field">
                      <label className="sf-label" htmlFor="pub-fr-start">
                        Start *
                      </label>
                      <input
                        id="pub-fr-start"
                        type="datetime-local"
                        className="sf-input"
                        value={form.startAt}
                        onChange={(e) => setForm((p) => ({ ...p, startAt: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="sf-fr-field">
                      <label className="sf-label" htmlFor="pub-fr-end">
                        End *
                      </label>
                      <input
                        id="pub-fr-end"
                        type="datetime-local"
                        className="sf-input"
                        value={form.endAt}
                        onChange={(e) => setForm((p) => ({ ...p, endAt: e.target.value }))}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="sf-fr-field-group sf-fr-field-group--contact">
                  <h3 className="sf-fr-field-group-title">Your contact</h3>
                  <div className="sf-grid-2">
                    <div className="sf-fr-field">
                      <label className="sf-label" htmlFor="pub-fr-name">
                        Your name *
                      </label>
                      <input
                        id="pub-fr-name"
                        className="sf-input"
                        value={form.requesterName}
                        onChange={(e) => setForm((p) => ({ ...p, requesterName: e.target.value }))}
                        required
                        autoComplete="name"
                      />
                    </div>
                    <div className="sf-fr-field">
                      <label className="sf-label" htmlFor="pub-fr-email">
                        Email *
                      </label>
                      <input
                        id="pub-fr-email"
                        type="email"
                        className="sf-input"
                        value={form.requesterEmail}
                        onChange={(e) => setForm((p) => ({ ...p, requesterEmail: e.target.value }))}
                        required
                        autoComplete="email"
                      />
                    </div>
                    <div className="sf-fr-field">
                      <label className="sf-label" htmlFor="pub-fr-phone">
                        Phone
                      </label>
                      <input
                        id="pub-fr-phone"
                        className="sf-input"
                        value={form.requesterPhone}
                        onChange={(e) => setForm((p) => ({ ...p, requesterPhone: e.target.value }))}
                        autoComplete="tel"
                      />
                    </div>
                    <div className="sf-fr-field">
                      <label className="sf-label" htmlFor="pub-fr-org">
                        Organization
                      </label>
                      <input
                        id="pub-fr-org"
                        className="sf-input"
                        value={form.organizationName}
                        onChange={(e) => setForm((p) => ({ ...p, organizationName: e.target.value }))}
                        autoComplete="organization"
                      />
                    </div>
                  </div>
                </div>

                <div className="sf-fr-field-group sf-fr-field-group--details">
                  <h3 className="sf-fr-field-group-title">Event details</h3>
                  <div className="sf-fr-field">
                    <label className="sf-label" htmlFor="pub-fr-purpose">
                      Purpose
                    </label>
                    <textarea
                      id="pub-fr-purpose"
                      className="sf-input sf-textarea"
                      rows={3}
                      value={form.purpose}
                      onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
                      placeholder="Purpose / event description"
                    />
                  </div>
                </div>

                {conflictMessage ? (
                  <div className="sf-alert" role="alert">
                    <div className="sf-alert-body">
                      <h3 className="sf-alert-title">Time not available</h3>
                      <p>{conflictMessage}</p>
                    </div>
                  </div>
                ) : null}

                <div className="sf-actions">
                  <AdminLabeledIconButton
                    label={submitting ? 'Submitting…' : 'Submit request'}
                    intent="create"
                    type="submit"
                    size="md"
                    className="w-full max-w-md"
                    disabled={!selectedSpaceId || submitting || !!conflictMessage}
                  />
                </div>
              </fieldset>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
