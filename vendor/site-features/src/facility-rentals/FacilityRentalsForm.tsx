'use client';

import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import FacilityAvailabilityCalendar from './FacilityAvailabilityCalendar';
import FacilityPhotoGallery from './FacilityPhotoGallery';
import {
  FACILITY_PURPOSE_MAX,
  FACILITY_RENTALS_TEXT,
  facilityConflictMessage,
  findFacilityTimeConflict,
  formatFacilityDateTimeDisplay,
  formatMoney,
  isoToDatetimeLocalValue,
  quoteAmount,
  ratePlanLabel,
  ratePlansForSpace,
  spaceBrandingImageUrl,
  successText,
  validateFacilityBookingRequest,
} from './rules';
import type {
  FacilityRentalsOptions,
  SfFacilityAlbumMedia,
  SfFacilityAvailabilityInterval,
  SfFacilityBookingField,
  SfFacilityBookingRequest,
  SfFacilityBookingResult,
  SfFacilityLoadAvailability,
  SfFacilityManualPaymentMethodOption,
  SfFacilityRatePlan,
  SfFacilitySpace,
} from './types';

/** "WIFI_HIGH_SPEED" → "Wifi high speed" when the catalog has no label. */
function humanizeAmenityCode(code: string): string {
  const t = code.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : code;
}

/** Small copy-to-clipboard button with visible label + live "Copied" feedback. */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      type="button"
      className={`sf-fr-copy-btn${copied ? ' is-copied' : ''}`}
      onClick={onCopy}
      aria-label={`Copy ${label}`}
      data-sf-part="copy-button"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {copied ? (
          <path d="M20 6 9 17l-5-5" />
        ) : (
          <>
            <rect x="9" y="9" width="13" height="13" rx="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </>
        )}
      </svg>
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

const MANUAL_METHOD_LABELS: Record<string, string> = {
  ZELLE_MANUAL: 'Zelle',
  VENMO_MANUAL: 'Venmo',
  CASH_APP_MANUAL: 'Cash App',
  CASH: 'Cash',
  CHECK: 'Check',
  OTHER_MANUAL: 'Other',
};

function spaceAllowsManualPayment(s: SfFacilitySpace | null | undefined): boolean {
  if (!s) return false;
  return (
    s.paymentFlowMode === 'MANUAL_ONLY' ||
    s.paymentFlowMode === 'HYBRID' ||
    s.manualPaymentEnabled === true
  );
}

export interface FacilityRentalsFormProps {
  spaces: SfFacilitySpace[];
  rates: SfFacilityRatePlan[];
  loadFailed?: boolean;
  /** The site's 'use server' action (tenant from the site's environment). */
  submit: (input: SfFacilityBookingRequest) => Promise<SfFacilityBookingResult>;
  /** Optional month availability loader (hub/satellite server action). */
  loadAvailability?: SfFacilityLoadAvailability;
  options?: FacilityRentalsOptions;
}

const EMPTY = {
  requesterName: '',
  requesterEmail: '',
  requesterPhone: '',
  organizationName: '',
  purpose: '',
  startAt: '',
  endAt: '',
  ratePlanId: '',
};

const BUFFER_HOURS = 1;

interface DoneSummary {
  bookingId: number | null;
  spaceName: string;
  spaceAddress: string;
  startAt: string;
  endAt: string;
  startDisplay: string;
  endDisplay: string;
  rateLabel: string;
  estimateLabel: string;
  depositLabel: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  organizationName: string;
  purpose: string;
  paymentMethodLabel: string;
  manualPaymentCreated: boolean;
}

/**
 * Parse a `datetime-local` value (`YYYY-MM-DDTHH:mm` or with seconds) into a local Date.
 * Avoids bare `new Date(value)`, which is unreliable on Safari / mobile WebViews.
 */
function parseDatetimeLocal(value: string): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value.trim());
  if (!m) return null;
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    m[6] != null ? Number(m[6]) : 0,
    0,
  );
  return Number.isNaN(d.getTime()) ? null : d;
}

/** datetime-local value (visitor's local time) to ISO; '' when empty or invalid. */
function localToIso(value: string): string {
  const d = parseDatetimeLocal(value);
  return d ? d.toISOString() : '';
}

function displayFromDatetimeLocal(value: string, timeZone?: string | null): string {
  const iso = localToIso(value);
  if (iso) return formatFacilityDateTimeDisplay(iso, timeZone || undefined);
  return '';
}

function nowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function FrIcon({
  d,
  paths,
  className = 'sf-fr-icon',
}: {
  d?: string;
  paths?: string[];
  className?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      {d ? <path strokeLinecap="round" strokeLinejoin="round" d={d} /> : null}
      {(paths || []).map((p) => (
        <path key={p} strokeLinecap="round" strokeLinejoin="round" d={p} />
      ))}
    </svg>
  );
}

const FR_ICONS = {
  check: 'M5 13l4 4L19 7',
  calendar: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  clock: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  user: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  building: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  pin: ['M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z', 'M15 11a3 3 0 11-6 0 3 3 0 016 0z'],
  tag: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z',
  mail: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  phone: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  org: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  clipboard: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  wallet: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  refresh: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
} as const;

function resolveInitialSpaceId(
  spaces: FacilityRentalsFormProps['spaces'],
  initialSpaceSlug?: string | null,
): number | null {
  const wanted = initialSpaceSlug?.trim().toLowerCase();
  if (wanted) {
    const match = spaces.find((s) => (s.slug || '').trim().toLowerCase() === wanted && s.id != null);
    if (match?.id != null) return Number(match.id);
  }
  return spaces.length === 1 && spaces[0].id != null ? Number(spaces[0].id) : null;
}

/** Space list and booking request form (UI only; writes go through `submit`). */
export default function FacilityRentalsForm({
  spaces,
  rates,
  loadFailed,
  submit,
  loadAvailability,
  options = {},
}: FacilityRentalsFormProps) {
  const { cn, components } = useSiteFeaturesUI();
  const { SubmitButton } = components;
  const showPhone = options.showPhoneField !== false;
  const requirePhone = showPhone && options.requirePhoneField !== false;
  const showOrganization = options.showOrganizationField !== false;
  const currency = options.currency || 'USD';

  const [spaceId, setSpaceId] = useState<number | null>(() =>
    resolveInitialSpaceId(spaces, options.initialSpaceSlug),
  );
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<SfFacilityBookingField, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [doneId, setDoneId] = useState<number | null | undefined>(undefined);
  const [doneSpaceId, setDoneSpaceId] = useState<number | null>(null);
  const [availabilityIntervals, setAvailabilityIntervals] = useState<SfFacilityAvailabilityInterval[]>([]);
  const [manualMethods, setManualMethods] = useState<SfFacilityManualPaymentMethodOption[]>([]);
  const [manualMethodType, setManualMethodType] = useState('');
  const [manualMethodsLoading, setManualMethodsLoading] = useState(false);
  const [manualMpCreated, setManualMpCreated] = useState(false);
  const [doneSummary, setDoneSummary] = useState<DoneSummary | null>(null);

  const amenityLabelByCode = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of options.amenityCatalog || []) if (a?.code) m.set(a.code, a.label || humanizeAmenityCode(a.code));
    return m;
  }, [options.amenityCatalog]);
  const [albumMedia, setAlbumMedia] = useState<SfFacilityAlbumMedia[]>([]);
  const space = spaces.find((s) => Number(s.id) === spaceId) || null;
  const spaceAmenities = useMemo(() => {
    const codes = Array.isArray(space?.amenityCodes) ? space!.amenityCodes! : [];
    const order = new Map((options.amenityCatalog || []).map((a, i) => [a.code, a.sortOrder ?? i]));
    return [...new Set(codes.filter(Boolean))]
      .sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999))
      .map((code) => ({ code, label: amenityLabelByCode.get(code) || humanizeAmenityCode(code) }));
  }, [space, options.amenityCatalog, amenityLabelByCode]);
  const albumId = space?.galleryAlbumId != null ? Number(space.galleryAlbumId) : NaN;
  useEffect(() => {
    let cancelled = false;
    setAlbumMedia([]);
    const loader = options.loadAlbumMedia;
    if (!loader || !Number.isFinite(albumId) || albumId <= 0) return;
    loader(albumId)
      .then((rows) => {
        if (!cancelled) setAlbumMedia((rows || []).filter((m) => !!m?.fileUrl).slice(0, 24));
      })
      .catch(() => {
        if (!cancelled) setAlbumMedia([]);
      });
    return () => {
      cancelled = true;
    };
  }, [albumId, options.loadAlbumMedia]);
  const brandingSpace = space || (spaces.length === 1 ? spaces[0] : null);
  const doneSpace = spaces.find((s) => Number(s.id) === doneSpaceId) || null;
  const pageBannerUrl = options.facilityRentalsHeroImageUrl?.trim() || '';
  const brandHeroUrl =
    pageBannerUrl ||
    spaceBrandingImageUrl(doneId !== undefined ? doneSpace || brandingSpace : brandingSpace);
  const doneSpaceManual = spaceAllowsManualPayment(doneSpace);
  const spaceManual = spaceAllowsManualPayment(space);
  const spaceManualOnly = space?.paymentFlowMode === 'MANUAL_ONLY';
  const manualCheckoutHref =
    options.manualCheckoutPath && doneSpaceManual && doneSpaceId != null && !manualMpCreated
      ? `${options.manualCheckoutPath}?spaceId=${doneSpaceId}${doneId != null ? `&bookingId=${doneId}` : ''}`
      : null;

  useEffect(() => {
    const loader = options.loadManualPaymentMethods;
    if (!spaceManual || !spaceId || !loader) {
      setManualMethods([]);
      setManualMethodType('');
      setManualMethodsLoading(false);
      return;
    }
    let cancelled = false;
    setManualMethodsLoading(true);
    void (async () => {
      try {
        const rows = await loader(spaceId);
        if (cancelled) return;
        const enabled = (rows || []).filter((m) => m.isEnabled !== false);
        setManualMethods(enabled);
        setManualMethodType(enabled[0]?.paymentMethodType || '');
      } catch {
        if (!cancelled) {
          setManualMethods([]);
          setManualMethodType('');
        }
      } finally {
        if (!cancelled) setManualMethodsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [spaceId, spaceManual, options.loadManualPaymentMethods]);
  const spaceRates = useMemo(() => ratePlansForSpace(rates, spaceId), [rates, spaceId]);
  const selectedRate = spaceRates.find((r) => String(r.id) === form.ratePlanId) || null;
  const startIso = localToIso(form.startAt);
  const endIso = localToIso(form.endAt);
  const estimate = selectedRate && startIso && endIso ? quoteAmount(selectedRate, startIso, endIso) : null;
  const suggestionDurationHours = Math.max(1, Number(selectedRate?.minHours) || 1);

  const timeConflict = useMemo(() => {
    if (!startIso || !endIso) return null;
    return findFacilityTimeConflict(availabilityIntervals, startIso, endIso, {
      bufferHours: BUFFER_HOURS,
    });
  }, [availabilityIntervals, startIso, endIso]);

  const conflictMessage = facilityConflictMessage(timeConflict);

  useEffect(() => {
    if (conflictMessage) {
      setErrors((x) => ({ ...x, startAt: conflictMessage, endAt: conflictMessage }));
      setError(conflictMessage);
    } else if (errors.startAt === FACILITY_RENTALS_TEXT.bookingConflict || errors.startAt === FACILITY_RENTALS_TEXT.blackoutConflict) {
      setErrors((x) => ({ ...x, startAt: undefined, endAt: undefined }));
      setError((prev) =>
        prev === FACILITY_RENTALS_TEXT.bookingConflict || prev === FACILITY_RENTALS_TEXT.blackoutConflict
          ? null
          : prev,
      );
    }
    // Only react to conflict changes; avoid clearing unrelated field errors.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conflictMessage]);

  const stableLoadAvailability = useCallback(
    (id: number, from: string, to: string) => {
      if (!loadAvailability) return Promise.resolve([]);
      return loadAvailability(id, from, to);
    },
    [loadAvailability],
  );

  const onIntervalsChange = useCallback((rows: SfFacilityAvailabilityInterval[]) => {
    setAvailabilityIntervals(rows);
  }, []);

  const onField = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name as SfFacilityBookingField]) setErrors((x) => ({ ...x, [name]: undefined }));
    if (error && error !== FACILITY_RENTALS_TEXT.bookingConflict && error !== FACILITY_RENTALS_TEXT.blackoutConflict) {
      setError(null);
    }
  };

  const chooseSpace = (id: number) => {
    setSpaceId(id);
    setForm((f) => ({ ...f, ratePlanId: '' }));
    setErrors((x) => ({ ...x, facilitySpaceId: undefined, ratePlanId: undefined, manualPaymentMethodType: undefined }));
    setAvailabilityIntervals([]);
    setDoneId(undefined);
    setManualMpCreated(false);
    setDoneSummary(null);
  };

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
    setErrors((x) => ({ ...x, startAt: undefined, endAt: undefined }));
    if (error) setError(null);
  };

  const applyCalendarRange = (rangeStartIso: string, rangeEndIso: string) => {
    setForm((f) => ({
      ...f,
      startAt: isoToDatetimeLocalValue(rangeStartIso),
      endAt: isoToDatetimeLocalValue(rangeEndIso),
    }));
    setErrors((x) => ({ ...x, startAt: undefined, endAt: undefined }));
    setError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const chosenMethod =
      spaceManual && manualMethods.length > 0 ? manualMethodType.trim() || null : null;
    const input: SfFacilityBookingRequest = {
      facilitySpaceId: spaceId ?? 0,
      ratePlanId: form.ratePlanId ? Number(form.ratePlanId) : null,
      requesterName: form.requesterName,
      requesterEmail: form.requesterEmail,
      requesterPhone: showPhone ? form.requesterPhone : null,
      organizationName: showOrganization ? form.organizationName : null,
      purpose: form.purpose,
      startAt: startIso,
      endAt: endIso,
      manualPaymentMethodType: chosenMethod,
    };
    const invalid = validateFacilityBookingRequest(input, { ratePlanCount: spaceRates.length, options });
    if (spaceManualOnly && options.loadManualPaymentMethods && manualMethods.length > 0 && !chosenMethod) {
      invalid.manualPaymentMethodType = FACILITY_RENTALS_TEXT.manualPaymentMethod;
    }
    if (Object.keys(invalid).length) {
      setErrors(invalid);
      setError(Object.values(invalid)[0] as string);
      return;
    }
    const conflict = findFacilityTimeConflict(availabilityIntervals, startIso, endIso, {
      bufferHours: BUFFER_HOURS,
    });
    const conflictMsg = facilityConflictMessage(conflict);
    if (conflictMsg) {
      setErrors({ startAt: conflictMsg, endAt: conflictMsg });
      setError(conflictMsg);
      return;
    }
    setSubmitting(true);
    setError(null);
    setManualMpCreated(false);
    try {
      const result = await submit(input);
      if (result.ok) {
        const cur = selectedRate?.currency || currency;
        const depositAmt = selectedRate ? Number(selectedRate.depositAmount) || 0 : 0;
        const estimateAmt =
          selectedRate && startIso && endIso ? quoteAmount(selectedRate, startIso, endIso) : 0;
        setDoneSummary({
          bookingId: result.bookingId,
          spaceName: space?.name || 'Space',
          spaceAddress: space?.addressText?.trim() || '',
          startAt: startIso,
          endAt: endIso,
          startDisplay: startIso
            ? formatFacilityDateTimeDisplay(startIso, space?.timezone || undefined)
            : displayFromDatetimeLocal(form.startAt, space?.timezone),
          endDisplay: endIso
            ? formatFacilityDateTimeDisplay(endIso, space?.timezone || undefined)
            : displayFromDatetimeLocal(form.endAt, space?.timezone),
          rateLabel: selectedRate ? ratePlanLabel(selectedRate, cur) : 'No preference',
          estimateLabel: estimateAmt > 0 ? formatMoney(estimateAmt, cur) : '',
          depositLabel: depositAmt > 0 ? formatMoney(depositAmt, cur) : '',
          requesterName: form.requesterName.trim(),
          requesterEmail: form.requesterEmail.trim(),
          requesterPhone: showPhone ? form.requesterPhone.trim() : '',
          organizationName: showOrganization ? form.organizationName.trim() : '',
          purpose: form.purpose.trim(),
          paymentMethodLabel: chosenMethod
            ? MANUAL_METHOD_LABELS[chosenMethod] || chosenMethod
            : '',
          manualPaymentCreated: Boolean(result.manualPaymentCreated),
        });
        setDoneId(result.bookingId);
        setDoneSpaceId(spaceId);
        setManualMpCreated(Boolean(result.manualPaymentCreated));
        setForm(EMPTY);
        setErrors({});
      } else {
        setErrors(result.fieldErrors || {});
        setError(result.error || FACILITY_RENTALS_TEXT.failed);
      }
    } catch {
      setError(FACILITY_RENTALS_TEXT.failed);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (field: SfFacilityBookingField) =>
    errors[field] ? (
      <p className="sf-field-error" id={`sf-fr-${field}-error`}>{errors[field]}</p>
    ) : null;
  const invalidProps = (field: SfFacilityBookingField) =>
    errors[field] ? { 'aria-invalid': true, 'aria-describedby': `sf-fr-${field}-error` } : {};

  return (
    <div className={cn('root', 'sf-facility-rentals')} data-sf-feature="facility-rentals">
      {/* Outside .sf-container so the campus banner spans the full browser width (edge-to-edge). */}
      {brandHeroUrl ? (
        <div
          className="sf-fr-brand-hero"
          data-sf-part="facility-page-banner"
          style={{ ['--sf-fr-banner-bg' as string]: `url("${brandHeroUrl}")` } as CSSProperties}
        >
          <img
            src={brandHeroUrl}
            alt={
              pageBannerUrl
                ? 'Facility page banner'
                : (doneId !== undefined ? doneSpace?.name : brandingSpace?.name)
                  ? `${doneId !== undefined ? doneSpace?.name : brandingSpace?.name} banner`
                  : 'Facility banner'
            }
          />
        </div>
      ) : null}

      <div className="sf-container">
        {!options.hideHero && (
          <header className="sf-fr-hero" data-sf-part="hero">
            <h1 className={cn('title')}>{options.title || 'Facility Rentals'}</h1>
            <p className="sf-muted">
              {options.intro ||
                'Choose a space and send a booking request. We review every request and email you; if a deposit is needed, payment instructions follow after approval.'}
            </p>
          </header>
        )}

        <div className="sf-fr-layout sf-fr-layout--stacked">
          {doneId === undefined ? (
            <section className="sf-fr-spaces" data-sf-part="space-list" aria-label="Available spaces">
              <h2 className={cn('sectionHeading')}>Available spaces</h2>
              {spaces.length > 0 && !loadFailed ? (
                <p className="sf-fr-space-guide" data-sf-part="space-guide">
                  <span className="sf-fr-space-guide-step" aria-hidden="true">1</span>
                  {spaceId
                    ? 'Selected space is marked with a tick. Check its details below, then fill in the booking form to send your request. Tap another space to switch.'
                    : 'Click a space to see its details, photos and availability, then fill in the booking form below to send your request.'}
                </p>
              ) : null}
              {loadFailed ? (
                <div className={cn('notice')} role="status">We couldn&apos;t load the spaces just now. Please try again later.</div>
              ) : spaces.length === 0 ? (
                <div className={cn('notice')} role="status">No spaces are open for booking yet.</div>
              ) : (
                <ul className="sf-fr-space-dial">
                  {spaces.map((s) => {
                    const id = Number(s.id);
                    const img = spaceBrandingImageUrl(s);
                    const from = ratePlansForSpace(rates, id)[0];
                    const selected = id === spaceId;
                    const address = s.addressText?.trim() || '';
                    return (
                      <li key={id} className="sf-fr-space-dial-item">
                        <button
                          type="button"
                          className={cn('card', 'sf-fr-space', 'sf-fr-space--tile', selected && 'is-selected')}
                          aria-pressed={selected}
                          onClick={() => chooseSpace(id)}
                          data-sf-part="space"
                        >
                          <span className="sf-fr-space-media" aria-hidden="true">
                            {img ? (
                              <img
                                src={img}
                                alt=""
                                className="sf-fr-space-img"
                                loading="lazy"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="sf-fr-space-img sf-fr-space-img--placeholder">{s.name.charAt(0)}</span>
                            )}
                            {selected ? (
                              <span className="sf-fr-space-check" data-sf-part="space-selected">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                                Selected
                              </span>
                            ) : null}
                          </span>
                          <span className="sf-fr-space-body">
                            <span className="sf-fr-space-name" title={s.name}>{s.name}</span>
                            {s.capacity != null || address ? (
                              <span className="sf-fr-space-meta">
                                {s.capacity != null ? (
                                  <span className="sf-fr-space-meta-line sf-fr-space-meta-line--capacity">
                                    Up to {s.capacity} people
                                  </span>
                                ) : null}
                                {address ? (
                                  <span className="sf-fr-space-meta-line sf-fr-space-meta-line--address" title={address}>
                                    {address}
                                  </span>
                                ) : null}
                              </span>
                            ) : null}
                            {s.description ? <span className="sf-fr-space-desc sf-small" title={s.description}>{s.description}</span> : null}
                            {from ? (
                              <span className={cn('price', 'sf-small')}>From {ratePlanLabel(from, currency)}</span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          <section className="sf-fr-request" aria-label="Booking request">
            {doneId !== undefined ? (
              <div className={cn('card', 'sf-fr-success', 'sf-fr-confirm')} data-sf-part="success" role="status">
                <div className="sf-fr-confirm-hero">
                  <div className="sf-fr-confirm-hero-icon" aria-hidden="true">
                    <FrIcon d={FR_ICONS.check} className="sf-fr-icon sf-fr-icon--lg" />
                  </div>
                  <div className="sf-fr-confirm-hero-copy">
                    <h2 className={cn('sectionHeading')}>Request sent</h2>
                    <p className="sf-fr-confirm-lead">{successText(options, doneId)}</p>
                    {(doneSummary?.bookingId != null || doneId != null) && (
                      <span className="sf-fr-confirm-badge">
                        Request #{doneSummary?.bookingId != null ? doneSummary.bookingId : doneId}
                      </span>
                    )}
                  </div>
                </div>

                {doneSummary ? (
                  <div className="sf-fr-confirm-body" data-sf-part="confirm-details">
                    <section className="sf-fr-confirm-group sf-fr-confirm-group--booking" aria-label="Booking details">
                      <h3 className="sf-fr-confirm-group-title">
                        <span className="sf-fr-group-icon" aria-hidden="true">
                          <FrIcon d={FR_ICONS.calendar} />
                        </span>
                        Booking
                      </h3>
                      <dl className="sf-fr-confirm-facts">
                        <div className="sf-fr-confirm-fact sf-fr-confirm-fact--space">
                          <dt>
                            <FrIcon d={FR_ICONS.building} />
                            Space
                          </dt>
                          <dd>{doneSummary.spaceName}</dd>
                        </div>
                        {doneSummary.spaceAddress ? (
                          <div className="sf-fr-confirm-fact sf-fr-confirm-fact--location">
                            <dt>
                              <FrIcon paths={[...FR_ICONS.pin]} />
                              Location
                            </dt>
                            <dd>{doneSummary.spaceAddress}</dd>
                          </div>
                        ) : null}
                        <div className="sf-fr-confirm-fact sf-fr-confirm-fact--when">
                          <dt>
                            <FrIcon d={FR_ICONS.clock} />
                            When
                          </dt>
                          <dd>
                            <span className="sf-fr-confirm-when-start">{doneSummary.startDisplay}</span>
                            <span className="sf-fr-confirm-when-sep" aria-hidden="true">
                              →
                            </span>
                            <span className="sf-fr-confirm-when-end">{doneSummary.endDisplay}</span>
                          </dd>
                        </div>
                        <div className="sf-fr-confirm-fact sf-fr-confirm-fact--rate">
                          <dt>
                            <FrIcon d={FR_ICONS.tag} />
                            Rate
                          </dt>
                          <dd>
                            {doneSummary.rateLabel}
                            {doneSummary.estimateLabel || doneSummary.depositLabel ? (
                              <span className="sf-fr-confirm-meta">
                                {[
                                  doneSummary.estimateLabel ? `Estimate ${doneSummary.estimateLabel}` : '',
                                  doneSummary.depositLabel ? `Deposit ${doneSummary.depositLabel}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            ) : null}
                          </dd>
                        </div>
                      </dl>
                    </section>

                    <section className="sf-fr-confirm-group sf-fr-confirm-group--contact" aria-label="Contact">
                      <h3 className="sf-fr-confirm-group-title">
                        <span className="sf-fr-group-icon" aria-hidden="true">
                          <FrIcon d={FR_ICONS.user} />
                        </span>
                        Contact
                      </h3>
                      <dl className="sf-fr-confirm-facts">
                        <div className="sf-fr-confirm-fact sf-fr-confirm-fact--name">
                          <dt>
                            <FrIcon d={FR_ICONS.user} />
                            Name
                          </dt>
                          <dd>{doneSummary.requesterName}</dd>
                        </div>
                        {doneSummary.requesterEmail ? (
                          <div className="sf-fr-confirm-fact sf-fr-confirm-fact--email">
                            <dt>
                              <FrIcon d={FR_ICONS.mail} />
                              Email
                            </dt>
                            <dd>{doneSummary.requesterEmail}</dd>
                          </div>
                        ) : null}
                        {doneSummary.requesterPhone ? (
                          <div className="sf-fr-confirm-fact sf-fr-confirm-fact--phone">
                            <dt>
                              <FrIcon d={FR_ICONS.phone} />
                              Phone
                            </dt>
                            <dd>{doneSummary.requesterPhone}</dd>
                          </div>
                        ) : null}
                        {doneSummary.organizationName ? (
                          <div className="sf-fr-confirm-fact sf-fr-confirm-fact--org">
                            <dt>
                              <FrIcon d={FR_ICONS.org} />
                              Organization
                            </dt>
                            <dd>{doneSummary.organizationName}</dd>
                          </div>
                        ) : null}
                        {doneSummary.purpose ? (
                          <div className="sf-fr-confirm-fact sf-fr-confirm-fact--purpose sf-fr-confirm-fact--wide">
                            <dt>
                              <FrIcon d={FR_ICONS.clipboard} />
                              Purpose
                            </dt>
                            <dd>{doneSummary.purpose}</dd>
                          </div>
                        ) : null}
                      </dl>
                    </section>

                    {doneSummary.paymentMethodLabel ? (
                      <section className="sf-fr-confirm-group sf-fr-confirm-group--payment" aria-label="Deposit payment">
                        <h3 className="sf-fr-confirm-group-title">
                          <span className="sf-fr-group-icon" aria-hidden="true">
                            <FrIcon d={FR_ICONS.wallet} />
                          </span>
                          Deposit payment
                        </h3>
                        <dl className="sf-fr-confirm-facts">
                          <div className="sf-fr-confirm-fact sf-fr-confirm-fact--payment sf-fr-confirm-fact--wide">
                            <dt>
                              <FrIcon d={FR_ICONS.wallet} />
                              Method
                            </dt>
                            <dd>
                              {doneSummary.paymentMethodLabel}
                              {doneSummary.manualPaymentCreated ? (
                                <span className="sf-fr-confirm-meta">
                                  Payment instructions were emailed. Staff will confirm when the deposit is received.
                                </span>
                              ) : null}
                            </dd>
                          </div>
                        </dl>
                      </section>
                    ) : null}
                  </div>
                ) : null}

                {manualMpCreated && !doneSummary?.paymentMethodLabel ? (
                  <p className="sf-fr-confirm-note">
                    Deposit payment instructions were emailed for your selected offline method. Staff will confirm
                    when the deposit is received.
                  </p>
                ) : null}
                {manualCheckoutHref ? (
                  <p className="sf-fr-confirm-note">
                    This space collects deposits offline.{' '}
                    <a className="sf-link" href={manualCheckoutHref}>
                      View payment instructions
                    </a>
                    .
                  </p>
                ) : null}

                <div className="sf-fr-confirm-actions">
                  <button
                    type="button"
                    className="sf-button sf-fr-confirm-again"
                    onClick={() => {
                      setDoneId(undefined);
                      setDoneSpaceId(null);
                      setManualMpCreated(false);
                      setDoneSummary(null);
                    }}
                  >
                    <span className="sf-fr-confirm-again-icon" aria-hidden="true">
                      <FrIcon d={FR_ICONS.refresh} />
                    </span>
                    Send another request
                  </button>
                </div>
              </div>
            ) : !space ? (
              <div className={cn('card', 'sf-fr-pick-space')} role="status">
                <h2 className={cn('sectionHeading')}>Request a booking</h2>
                <p className="sf-muted">Select a space above to see availability and send a request.</p>
                {fieldError('facilitySpaceId')}
              </div>
            ) : (
              <form onSubmit={onSubmit} className={cn('card', 'sf-fr-form')} data-sf-part="booking-form" noValidate>
                <div className="sf-fr-summary-card sf-fr-summary-card--request" data-sf-part="request-summary">
                  <h2 className={cn('sectionHeading')}>Request a booking</h2>
                  <p className="sf-fr-summary-row">
                    <span className="sf-fr-summary-kicker">Space</span>
                    <span className="sf-strong">{space.name}</span>
                  </p>
                  {space.addressText?.trim() ? (
                    <p
                      className="sf-fr-summary-row sf-fr-summary-row--location"
                      data-sf-part="space-address"
                    >
                      <span className="sf-fr-summary-kicker">Location</span>
                      <span className="sf-fr-summary-value-line">
                        <span className="sf-fr-summary-location-text">{space.addressText.trim()}</span>
                        <CopyButton value={space.addressText.trim()} label="location" />
                      </span>
                    </p>
                  ) : null}
                  {space.contactPhone?.trim() ? (
                    <p className="sf-fr-summary-row sf-fr-summary-row--phone" data-sf-part="space-contact-phone">
                      <span className="sf-fr-summary-kicker">Contact phone</span>
                      <span className="sf-fr-summary-value-line">
                        <a className="sf-fr-summary-link" href={`tel:${space.contactPhone.trim().replace(/[^\d+]/g, '')}`}>
                          {space.contactPhone.trim()}
                        </a>
                        <CopyButton value={space.contactPhone.trim()} label="phone number" />
                      </span>
                    </p>
                  ) : null}
                  {space.contactEmail?.trim() ? (
                    <p className="sf-fr-summary-row sf-fr-summary-row--email" data-sf-part="space-contact-email">
                      <span className="sf-fr-summary-kicker">Contact email</span>
                      <span className="sf-fr-summary-value-line">
                        <a className="sf-fr-summary-link" href={`mailto:${space.contactEmail.trim()}`}>
                          {space.contactEmail.trim()}
                        </a>
                        <CopyButton value={space.contactEmail.trim()} label="email address" />
                      </span>
                    </p>
                  ) : null}
                  {spaceAmenities.length > 0 ? (
                    <div className="sf-fr-summary-row sf-fr-summary-row--amenities" data-sf-part="space-amenities">
                      <span className="sf-fr-summary-kicker">Amenities ({spaceAmenities.length})</span>
                      <ul className="sf-fr-amenity-list">
                        {spaceAmenities.map((a) => (
                          <li key={a.code} className="sf-fr-amenity-chip">
                            <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                            {a.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {albumMedia.length > 0 ? (
                    <div className="sf-fr-summary-row sf-fr-summary-row--photos" data-sf-part="space-photos">
                      <span className="sf-fr-summary-kicker">Photos</span>
                      <FacilityPhotoGallery photos={albumMedia} spaceName={space.name} maxThumbs={6} />
                    </div>
                  ) : null}
                </div>
                {fieldError('facilitySpaceId')}

                {error && (
                  <div className={cn('alert')} role="alert" data-sf-part="alert">
                    <div className="sf-alert-body">
                      <h3 className="sf-alert-title">Request not sent</h3>
                      <p>{error}</p>
                    </div>
                  </div>
                )}

                <div className="sf-fr-detail-grid">
                  {loadAvailability ? (
                    <FacilityAvailabilityCalendar
                      spaceId={Number(space.id)}
                      spaceName={space.name}
                      timeZone={space.timezone}
                      loadAvailability={stableLoadAvailability}
                      privacyMode
                      onSelectDay={(ymd) => applyCalendarDay(ymd)}
                      onApplyRange={applyCalendarRange}
                      onIntervalsChange={onIntervalsChange}
                      suggestionDurationHours={suggestionDurationHours}
                      bufferHours={BUFFER_HOURS}
                      selectedRangeStartIso={startIso || null}
                      selectedRangeEndIso={endIso || null}
                    />
                  ) : null}

                  <fieldset className="sf-fr-fields" disabled={submitting}>
                    <div className="sf-fr-field-group sf-fr-field-group--schedule" data-sf-part="booking-schedule">
                      <h3 className="sf-fr-field-group-title">
                        <span className="sf-fr-group-icon" aria-hidden="true">
                          <FrIcon d={FR_ICONS.calendar} />
                        </span>
                        Schedule &amp; rate
                      </h3>
                      {spaceRates.length > 0 && (
                        <div className="sf-fr-field">
                          <label htmlFor="sf-fr-rate" className={cn('label')}>
                            Rate {options.requireRatePlan ? <span className="sf-required">*</span> : <span className="sf-muted sf-normal">(optional)</span>}
                          </label>
                          <select id="sf-fr-rate" name="ratePlanId" value={form.ratePlanId} onChange={onField} className={cn('input')} {...invalidProps('ratePlanId')}>
                            <option value="">{options.requireRatePlan ? 'Choose a rate' : 'No preference'}</option>
                            {spaceRates.map((r) => (
                              <option key={r.id} value={String(r.id)}>{ratePlanLabel(r, currency)}</option>
                            ))}
                          </select>
                          {fieldError('ratePlanId')}
                        </div>
                      )}

                      <div className="sf-grid-2">
                        <div className="sf-fr-field">
                          <label htmlFor="sf-fr-start" className={cn('label')}>Start <span className="sf-required">*</span></label>
                          <input id="sf-fr-start" name="startAt" type="datetime-local" min={nowLocalInput()} value={form.startAt} onChange={onField} className={cn('input')} required {...invalidProps('startAt')} />
                          {startIso ? (
                            <p className="sf-fr-datetime-hint">
                              <FrIcon d={FR_ICONS.clock} />
                              {formatFacilityDateTimeDisplay(startIso, space.timezone || undefined)}
                            </p>
                          ) : null}
                          {fieldError('startAt')}
                        </div>
                        <div className="sf-fr-field">
                          <label htmlFor="sf-fr-end" className={cn('label')}>End <span className="sf-required">*</span></label>
                          <input id="sf-fr-end" name="endAt" type="datetime-local" min={form.startAt || nowLocalInput()} value={form.endAt} onChange={onField} className={cn('input')} required {...invalidProps('endAt')} />
                          {endIso ? (
                            <p className="sf-fr-datetime-hint">
                              <FrIcon d={FR_ICONS.clock} />
                              {formatFacilityDateTimeDisplay(endIso, space.timezone || undefined)}
                            </p>
                          ) : null}
                          {fieldError('endAt')}
                        </div>
                      </div>
                      {estimate != null && estimate > 0 ? (
                        <p className="sf-small sf-fr-estimate" data-sf-part="estimate">
                          Estimated rental: <span className="sf-strong">{formatMoney(estimate, selectedRate?.currency || currency)}</span>
                          {Number(selectedRate?.depositAmount) > 0 ? ` · deposit ${formatMoney(Number(selectedRate?.depositAmount), selectedRate?.currency || currency)}` : ''}
                          <span className="sf-muted"> (final price confirmed after review)</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="sf-fr-field-group sf-fr-field-group--contact" data-sf-part="booking-contact">
                      <h3 className="sf-fr-field-group-title">
                        <span className="sf-fr-group-icon" aria-hidden="true">
                          <FrIcon d={FR_ICONS.user} />
                        </span>
                        Your contact
                      </h3>
                      <div className="sf-grid-2">
                        <div className="sf-fr-field">
                          <label htmlFor="sf-fr-name" className={cn('label')}>Your name <span className="sf-required">*</span></label>
                          <input id="sf-fr-name" name="requesterName" value={form.requesterName} onChange={onField} className={cn('input')} autoComplete="name" required {...invalidProps('requesterName')} />
                          {fieldError('requesterName')}
                        </div>
                        <div className="sf-fr-field">
                          <label htmlFor="sf-fr-email" className={cn('label')}>Email <span className="sf-required">*</span></label>
                          <input id="sf-fr-email" name="requesterEmail" type="email" value={form.requesterEmail} onChange={onField} className={cn('input')} autoComplete="email" required {...invalidProps('requesterEmail')} />
                          {fieldError('requesterEmail')}
                        </div>
                        {showPhone && (
                          <div className="sf-fr-field">
                            <label htmlFor="sf-fr-phone" className={cn('label')}>
                              Phone {requirePhone ? <span className="sf-required">*</span> : null}
                            </label>
                            <input
                              id="sf-fr-phone"
                              name="requesterPhone"
                              type="tel"
                              inputMode="tel"
                              value={form.requesterPhone}
                              onChange={onField}
                              className={cn('input')}
                              autoComplete="tel"
                              required={requirePhone}
                              {...invalidProps('requesterPhone')}
                            />
                            {fieldError('requesterPhone')}
                          </div>
                        )}
                        {showOrganization && (
                          <div className="sf-fr-field">
                            <label htmlFor="sf-fr-org" className={cn('label')}>Organization</label>
                            <input id="sf-fr-org" name="organizationName" value={form.organizationName} onChange={onField} className={cn('input')} autoComplete="organization" />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="sf-fr-field-group sf-fr-field-group--details" data-sf-part="booking-details">
                      <h3 className="sf-fr-field-group-title">
                        <span className="sf-fr-group-icon" aria-hidden="true">
                          <FrIcon d={FR_ICONS.clipboard} />
                        </span>
                        Event details
                      </h3>
                      <div className="sf-fr-field">
                        <label htmlFor="sf-fr-purpose" className={cn('label')}>Purpose <span className="sf-muted sf-normal">(optional)</span></label>
                        <textarea id="sf-fr-purpose" name="purpose" rows={3} maxLength={FACILITY_PURPOSE_MAX} value={form.purpose} onChange={onField} className={cn('input', 'sf-textarea')} placeholder="Type of event, expected guests, setup needs" />
                      </div>
                    </div>

                    {spaceManual && options.loadManualPaymentMethods ? (
                      <div className="sf-fr-field-group sf-fr-field-group--payment" data-sf-part="booking-payment">
                        <h3 className="sf-fr-field-group-title">
                          <span className="sf-fr-group-icon" aria-hidden="true">
                            <FrIcon d={FR_ICONS.wallet} />
                          </span>
                          Deposit payment
                        </h3>
                        {manualMethodsLoading ? (
                          <p className="sf-muted sf-small">Loading payment methods…</p>
                        ) : manualMethods.length === 0 ? (
                          <p className="sf-muted sf-small">
                            Offline deposit methods will be shared after review if a deposit is required.
                          </p>
                        ) : (
                          <fieldset className="sf-fr-field">
                            <legend className={cn('label')}>
                              How will you pay the deposit?
                              {spaceManualOnly ? <span className="sf-required"> *</span> : null}
                            </legend>
                            <div className="sf-fr-method-list" role="radiogroup" aria-label="Deposit payment method">
                              {manualMethods.map((m) => (
                                <label key={m.paymentMethodType} className="sf-fr-method-option">
                                  <input
                                    type="radio"
                                    name="manualPaymentMethodType"
                                    value={m.paymentMethodType}
                                    checked={manualMethodType === m.paymentMethodType}
                                    onChange={() => {
                                      setManualMethodType(m.paymentMethodType);
                                      setErrors((x) => ({ ...x, manualPaymentMethodType: undefined }));
                                      if (error === FACILITY_RENTALS_TEXT.manualPaymentMethod) setError(null);
                                    }}
                                  />
                                  <span>
                                    <span className="sf-strong">
                                      {MANUAL_METHOD_LABELS[m.paymentMethodType] || m.paymentMethodType}
                                    </span>
                                    {m.payeeName ? (
                                      <span className="sf-muted sf-small" style={{ display: 'block' }}>
                                        Pay to: {m.payeeName}
                                      </span>
                                    ) : null}
                                    {m.paymentHandle ? (
                                      <span className="sf-muted sf-small" style={{ display: 'block' }}>
                                        {m.paymentHandle}
                                      </span>
                                    ) : null}
                                  </span>
                                </label>
                              ))}
                            </div>
                            {fieldError('manualPaymentMethodType')}
                          </fieldset>
                        )}
                      </div>
                    ) : null}

                    {conflictMessage ? (
                      <div className={cn('alert')} role="alert" data-sf-part="overlap-alert">
                        <div className="sf-alert-body">
                          <h3 className="sf-alert-title">Time not available</h3>
                          <p>{conflictMessage}</p>
                          <p className="sf-small sf-muted">
                            Pick a suggested time or an Available slot on the calendar (suggestions keep a 1-hour
                            buffer around existing bookings).
                          </p>
                        </div>
                      </div>
                    ) : null}

                    <div className="sf-actions">
                      <SubmitButton
                        type="submit"
                        disabled={submitting || !!conflictMessage}
                        busy={submitting}
                        className={cn('submitButton')}
                      >
                        {submitting ? 'Sending...' : 'Send request'}
                      </SubmitButton>
                    </div>
                  </fieldset>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
