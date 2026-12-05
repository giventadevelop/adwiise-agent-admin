'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import EventSummary from './EventSummary';
import {
  AGE_GROUPS,
  ALLOWED_ATTACHMENT_EXTENSIONS,
  MAX_ATTACHMENTS,
  NOTES_MAX_LENGTH,
  attachmentProblem,
} from './rules';
import type {
  SfRegisterResult,
  SfRegistrationEvent,
  SfRegistrationGuestInput,
  SfRegistrationInput,
  SfRegistrationPrefill,
} from './types';

export interface EventRegistrationOptions {
  /** Status saved on a new registration: "REGISTERED" (default) or "PENDING" for sites that review sign-ups. */
  registrationStatus?: string;
  /** Show the optional file upload (default true). */
  attachments?: boolean;
  /** Show the guests section (default true). */
  guests?: boolean;
  eventsBasePath?: string;
}

export interface EventRegistrationFormProps {
  event: SfRegistrationEvent;
  eventId: number;
  flyerUrl?: string | null;
  prefill?: SfRegistrationPrefill | null;
  register: (input: SfRegistrationInput) => Promise<SfRegisterResult>;
  uploadAttachment?: (form: FormData) => Promise<{ ok: boolean; error?: string }>;
  options?: EventRegistrationOptions;
}

const emptyGuest = (): SfRegistrationGuestInput => ({ firstName: '', lastName: '', ageGroup: '', email: '', phone: '' });

export default function EventRegistrationForm({
  event,
  eventId,
  flyerUrl,
  prefill,
  register,
  uploadAttachment,
  options,
}: EventRegistrationFormProps) {
  const router = useRouter();
  const { cn, components } = useSiteFeaturesUI();
  const { SubmitButton } = components;
  const base = options?.eventsBasePath ?? '/events';
  const showAttachments = options?.attachments !== false && Boolean(uploadAttachment);
  const showGuests = options?.guests !== false;

  const [form, setForm] = useState({
    firstName: prefill?.firstName || '',
    lastName: prefill?.lastName || '',
    email: prefill?.email || '',
    phone: prefill?.phone || '',
    notes: '',
  });
  const [guests, setGuests] = useState<SfRegistrationGuestInput[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onField = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'notes' ? value.slice(0, NOTES_MAX_LENGTH) : value }));
  };

  const onGuest = (idx: number, e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setGuests((gs) => gs.map((g, i) => (i === idx ? { ...g, [name]: value } : g)));
  };

  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    const merged = [...files, ...picked].filter(
      (f, i, all) => all.findIndex((o) => o.name === f.name && o.size === f.size && o.lastModified === f.lastModified) === i,
    );
    if (merged.length > MAX_ATTACHMENTS) {
      setFileError(`You can upload a maximum of ${MAX_ATTACHMENTS} attachments.`);
      return;
    }
    const problem = merged.map(attachmentProblem).find(Boolean);
    if (problem) {
      setFileError(problem);
      return;
    }
    setFileError('');
    setFiles(merged);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const result = await register({
        eventId,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        notes: form.notes.trim() || undefined,
        attendeeId: prefill?.attendeeId ?? null,
        registrationStatus: options?.registrationStatus || 'REGISTERED',
        guests: guests.map((g) => ({
          firstName: g.firstName.trim(),
          lastName: g.lastName.trim(),
          ageGroup: g.ageGroup,
          email: g.email?.trim() || undefined,
          phone: g.phone?.trim() || undefined,
        })),
      });
      if (!result.ok) throw new Error(result.error);

      if (showAttachments && uploadAttachment) {
        for (const file of files) {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('attendeeId', String(result.attendeeId));
          fd.append('eventId', String(eventId));
          const up = await uploadAttachment(fd);
          if (!up.ok) throw new Error(up.error || `Failed to upload attachment: ${file.name}`);
        }
      }
      router.push(`${base}/${eventId}/register/success?attendeeId=${result.attendeeId}`);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Registration failed. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className={cn('root', 'sf-event-registration')} data-sf-feature="event-registration">
      <div className="sf-container">
        <div className="sf-reg-layout">
          <EventSummary event={event} flyerUrl={flyerUrl} />

          <form onSubmit={onSubmit} className={cn('card', 'sf-card--page')} noValidate={false}>
            <h1 className={cn('title')}>Register for Event</h1>
            <p className="sf-muted sf-small sf-reg-intro">
              Complete your details{showAttachments ? ' and optionally upload up to two supporting files' : ''}.
            </p>

            {error && (
              <div className={cn('alert')} role="alert" data-sf-part="alert">
                <div className="sf-alert-body">
                  <h3 className="sf-alert-title">Unable to register</h3>
                  <p>{error}</p>
                </div>
              </div>
            )}

            <div className="sf-stack">
              <section className={cn('section')} data-sf-part="contact">
                <h2 className={cn('sectionHeading')}>Your details</h2>
                <div className="sf-grid-2">
                  <div>
                    <label htmlFor="sf-reg-first" className={cn('label')}>First Name <span className="sf-required">*</span></label>
                    <input id="sf-reg-first" name="firstName" value={form.firstName} onChange={onField} className={cn('input')} autoComplete="given-name" required />
                  </div>
                  <div>
                    <label htmlFor="sf-reg-last" className={cn('label')}>Last Name <span className="sf-required">*</span></label>
                    <input id="sf-reg-last" name="lastName" value={form.lastName} onChange={onField} className={cn('input')} autoComplete="family-name" required />
                  </div>
                  <div>
                    <label htmlFor="sf-reg-email" className={cn('label')}>Email <span className="sf-required">*</span></label>
                    <input id="sf-reg-email" name="email" type="email" value={form.email} onChange={onField} className={cn('input')} autoComplete="email" required />
                  </div>
                  <div>
                    <label htmlFor="sf-reg-phone" className={cn('label')}>Phone</label>
                    <input id="sf-reg-phone" name="phone" type="tel" inputMode="tel" value={form.phone} onChange={onField} className={cn('input')} autoComplete="tel" placeholder="e.g. (555) 123-4567" />
                  </div>
                </div>
                <div className="sf-reg-notes">
                  <div className="sf-reg-notes-head">
                    <label htmlFor="sf-reg-notes" className={cn('label')}>Notes <span className="sf-muted sf-normal">(optional)</span></label>
                    <span className="sf-muted sf-xsmall">{form.notes.length}/{NOTES_MAX_LENGTH}</span>
                  </div>
                  <textarea id="sf-reg-notes" name="notes" value={form.notes} onChange={onField} maxLength={NOTES_MAX_LENGTH} rows={4} className={cn('input', 'sf-textarea')} placeholder="Optional notes for the registration team" />
                </div>
              </section>

              {showAttachments && (
                <section className={cn('section')} data-sf-part="attachments">
                  <h2 className={cn('sectionHeading')}>Attachments <span className="sf-muted sf-normal sf-small">(optional)</span></h2>
                  <label className="sf-dropzone">
                    <span className="sf-strong">Upload up to {MAX_ATTACHMENTS} files</span>
                    <span className="sf-muted sf-xsmall">PDF, DOC/DOCX, XLS/XLSX, CSV, TXT, JPG, PNG (max 10MB each)</span>
                    <input type="file" multiple className="sf-visually-hidden" onChange={onFiles} accept={ALLOWED_ATTACHMENT_EXTENSIONS.map((x) => `.${x}`).join(',')} />
                  </label>
                  {fileError && <p className="sf-hint is-error">{fileError}</p>}
                  {files.length > 0 && (
                    <ul className="sf-file-list">
                      {files.map((f, i) => (
                        <li key={`${f.name}-${f.size}-${i}`}>
                          <span className="sf-file-name">{f.name}</span>
                          <span className="sf-muted sf-xsmall">({(f.size / (1024 * 1024)).toFixed(2)} MB)</span>
                          <button type="button" className="sf-link-button" onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {showGuests && (
                <section className={cn('section')} data-sf-part="guests">
                  <div className="sf-reg-guests-head">
                    <h2 className={cn('sectionHeading')}>Guests <span className="sf-muted sf-normal sf-small">(optional)</span></h2>
                    <button type="button" className="sf-button sf-button--secondary sf-button--inline" onClick={() => setGuests((g) => [...g, emptyGuest()])}>
                      + Add guest
                    </button>
                  </div>
                  {guests.length === 0 && <p className="sf-muted sf-small">Bringing someone? Add each guest here.</p>}
                  {guests.map((g, idx) => (
                    <div key={idx} className="sf-guest" data-sf-part="guest">
                      <div className="sf-guest-head">
                        <span className="sf-strong">Guest {idx + 1}</span>
                        <button type="button" className="sf-link-button" onClick={() => setGuests((gs) => gs.filter((_, i) => i !== idx))}>
                          Remove
                        </button>
                      </div>
                      <div className="sf-grid-2">
                        <div>
                          <label htmlFor={`sf-g${idx}-first`} className={cn('label')}>First Name <span className="sf-required">*</span></label>
                          <input id={`sf-g${idx}-first`} name="firstName" value={g.firstName} onChange={(e) => onGuest(idx, e)} className={cn('input')} required />
                        </div>
                        <div>
                          <label htmlFor={`sf-g${idx}-last`} className={cn('label')}>Last Name <span className="sf-required">*</span></label>
                          <input id={`sf-g${idx}-last`} name="lastName" value={g.lastName} onChange={(e) => onGuest(idx, e)} className={cn('input')} required />
                        </div>
                        <div>
                          <label htmlFor={`sf-g${idx}-age`} className={cn('label')}>Age Group <span className="sf-required">*</span></label>
                          <select id={`sf-g${idx}-age`} name="ageGroup" value={g.ageGroup} onChange={(e) => onGuest(idx, e)} className={cn('input')} required>
                            <option value="" disabled>Select age group</option>
                            {AGE_GROUPS.map((a) => (
                              <option key={a} value={a}>{a}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor={`sf-g${idx}-email`} className={cn('label')}>Email</label>
                          <input id={`sf-g${idx}-email`} name="email" type="email" value={g.email || ''} onChange={(e) => onGuest(idx, e)} className={cn('input')} />
                        </div>
                        <div>
                          <label htmlFor={`sf-g${idx}-phone`} className={cn('label')}>Phone</label>
                          <input id={`sf-g${idx}-phone`} name="phone" type="tel" inputMode="tel" value={g.phone || ''} onChange={(e) => onGuest(idx, e)} className={cn('input')} />
                        </div>
                      </div>
                    </div>
                  ))}
                </section>
              )}

              <div className="sf-actions">
                <SubmitButton type="submit" disabled={submitting} busy={submitting} className={cn('submitButton')}>
                  {submitting ? 'Registering...' : 'Register'}
                </SubmitButton>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
