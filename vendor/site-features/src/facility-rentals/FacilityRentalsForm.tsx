'use client';

import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import {
  FACILITY_PURPOSE_MAX,
  FACILITY_RENTALS_TEXT,
  formatMoney,
  quoteAmount,
  ratePlanLabel,
  ratePlansForSpace,
  spaceImages,
  successText,
  validateFacilityBookingRequest,
} from './rules';
import type {
  FacilityRentalsOptions,
  SfFacilityBookingField,
  SfFacilityBookingRequest,
  SfFacilityBookingResult,
  SfFacilityRatePlan,
  SfFacilitySpace,
} from './types';

export interface FacilityRentalsFormProps {
  spaces: SfFacilitySpace[];
  rates: SfFacilityRatePlan[];
  loadFailed?: boolean;
  /** The site's 'use server' action (tenant from the site's environment). */
  submit: (input: SfFacilityBookingRequest) => Promise<SfFacilityBookingResult>;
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

/** datetime-local value (visitor's local time) to ISO; '' when empty or invalid. */
function localToIso(value: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

function nowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** Space list and booking request form (UI only; writes go through `submit`). */
export default function FacilityRentalsForm({ spaces, rates, loadFailed, submit, options = {} }: FacilityRentalsFormProps) {
  const { cn, components } = useSiteFeaturesUI();
  const { SubmitButton } = components;
  const showPhone = options.showPhoneField !== false;
  const showOrganization = options.showOrganizationField !== false;
  const currency = options.currency || 'USD';

  const [spaceId, setSpaceId] = useState<number | null>(spaces.length === 1 ? Number(spaces[0].id) : null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<SfFacilityBookingField, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [doneId, setDoneId] = useState<number | null | undefined>(undefined);

  const space = spaces.find((s) => Number(s.id) === spaceId) || null;
  const spaceRates = useMemo(() => ratePlansForSpace(rates, spaceId), [rates, spaceId]);
  const selectedRate = spaceRates.find((r) => String(r.id) === form.ratePlanId) || null;
  const startIso = localToIso(form.startAt);
  const endIso = localToIso(form.endAt);
  const estimate = selectedRate && startIso && endIso ? quoteAmount(selectedRate, startIso, endIso) : null;

  const onField = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name as SfFacilityBookingField]) setErrors((x) => ({ ...x, [name]: undefined }));
    if (error) setError(null);
  };

  const chooseSpace = (id: number) => {
    setSpaceId(id);
    setForm((f) => ({ ...f, ratePlanId: '' }));
    setErrors((x) => ({ ...x, facilitySpaceId: undefined, ratePlanId: undefined }));
    setDoneId(undefined);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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
    };
    const invalid = validateFacilityBookingRequest(input, { ratePlanCount: spaceRates.length, options });
    if (Object.keys(invalid).length) {
      setErrors(invalid);
      setError(Object.values(invalid)[0] as string);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await submit(input);
      if (result.ok) {
        setDoneId(result.bookingId);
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

        <div className="sf-fr-layout">
          <section className="sf-fr-spaces" data-sf-part="space-list" aria-label="Available spaces">
            <h2 className={cn('sectionHeading')}>Available spaces</h2>
            {loadFailed ? (
              <div className={cn('notice')} role="status">We couldn&apos;t load the spaces just now. Please try again later.</div>
            ) : spaces.length === 0 ? (
              <div className={cn('notice')} role="status">No spaces are open for booking yet.</div>
            ) : (
              <ul className="sf-fr-space-list">
                {spaces.map((s) => {
                  const id = Number(s.id);
                  const img = spaceImages(s)[0];
                  const from = ratePlansForSpace(rates, id)[0];
                  const selected = id === spaceId;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className={cn('card', 'sf-fr-space', selected && 'is-selected')}
                        aria-pressed={selected}
                        onClick={() => chooseSpace(id)}
                        data-sf-part="space"
                      >
                        {img ? <img src={img} alt="" className="sf-fr-space-img" loading="lazy" /> : null}
                        <span className="sf-fr-space-body">
                          <span className="sf-fr-space-name">{s.name}</span>
                          <span className="sf-fr-space-meta sf-muted sf-small">
                            {[s.capacity != null ? `Up to ${s.capacity} people` : '', s.addressText?.trim() || '']
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          {s.description ? <span className="sf-fr-space-desc sf-small">{s.description}</span> : null}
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

          <section className="sf-fr-request" aria-label="Booking request">
            {doneId !== undefined ? (
              <div className={cn('card', 'sf-fr-success')} data-sf-part="success" role="status">
                <h2 className={cn('sectionHeading')}>Request sent</h2>
                <p>{successText(options, doneId)}</p>
                <button type="button" className="sf-button sf-button--quiet sf-button--inline" onClick={() => setDoneId(undefined)}>
                  Send another request
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className={cn('card', 'sf-fr-form')} data-sf-part="booking-form" noValidate>
                <h2 className={cn('sectionHeading')}>Request a booking</h2>
                {space ? (
                  <p className="sf-small">
                    Space: <span className="sf-strong">{space.name}</span>
                  </p>
                ) : (
                  <p className="sf-muted sf-small">Choose a space to continue.</p>
                )}
                {fieldError('facilitySpaceId')}

                {error && (
                  <div className={cn('alert')} role="alert" data-sf-part="alert">
                    <div className="sf-alert-body">
                      <h3 className="sf-alert-title">Request not sent</h3>
                      <p>{error}</p>
                    </div>
                  </div>
                )}

                <fieldset className="sf-fr-fields" disabled={!space || submitting}>
                  {spaceRates.length > 0 && (
                    <div>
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
                    <div>
                      <label htmlFor="sf-fr-start" className={cn('label')}>Start <span className="sf-required">*</span></label>
                      <input id="sf-fr-start" name="startAt" type="datetime-local" min={nowLocalInput()} value={form.startAt} onChange={onField} className={cn('input')} required {...invalidProps('startAt')} />
                      {fieldError('startAt')}
                    </div>
                    <div>
                      <label htmlFor="sf-fr-end" className={cn('label')}>End <span className="sf-required">*</span></label>
                      <input id="sf-fr-end" name="endAt" type="datetime-local" min={form.startAt || nowLocalInput()} value={form.endAt} onChange={onField} className={cn('input')} required {...invalidProps('endAt')} />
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

                  <div className="sf-grid-2">
                    <div>
                      <label htmlFor="sf-fr-name" className={cn('label')}>Your name <span className="sf-required">*</span></label>
                      <input id="sf-fr-name" name="requesterName" value={form.requesterName} onChange={onField} className={cn('input')} autoComplete="name" required {...invalidProps('requesterName')} />
                      {fieldError('requesterName')}
                    </div>
                    <div>
                      <label htmlFor="sf-fr-email" className={cn('label')}>Email <span className="sf-required">*</span></label>
                      <input id="sf-fr-email" name="requesterEmail" type="email" value={form.requesterEmail} onChange={onField} className={cn('input')} autoComplete="email" required {...invalidProps('requesterEmail')} />
                      {fieldError('requesterEmail')}
                    </div>
                    {showPhone && (
                      <div>
                        <label htmlFor="sf-fr-phone" className={cn('label')}>Phone</label>
                        <input id="sf-fr-phone" name="requesterPhone" type="tel" inputMode="tel" value={form.requesterPhone} onChange={onField} className={cn('input')} autoComplete="tel" />
                      </div>
                    )}
                    {showOrganization && (
                      <div>
                        <label htmlFor="sf-fr-org" className={cn('label')}>Organization</label>
                        <input id="sf-fr-org" name="organizationName" value={form.organizationName} onChange={onField} className={cn('input')} autoComplete="organization" />
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="sf-fr-purpose" className={cn('label')}>Purpose <span className="sf-muted sf-normal">(optional)</span></label>
                    <textarea id="sf-fr-purpose" name="purpose" rows={3} maxLength={FACILITY_PURPOSE_MAX} value={form.purpose} onChange={onField} className={cn('input', 'sf-textarea')} placeholder="Type of event, expected guests, setup needs" />
                  </div>

                  <div className="sf-actions">
                    <SubmitButton type="submit" disabled={!space || submitting} busy={submitting} className={cn('submitButton')}>
                      {submitting ? 'Sending...' : 'Send request'}
                    </SubmitButton>
                  </div>
                </fieldset>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
