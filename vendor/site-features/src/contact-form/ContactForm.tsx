'use client';

import { useState, type FormEvent } from 'react';
import {
  CONTACT_FORM_TEXT,
  validateContactForm,
  type ContactFormErrors,
  type ContactFormField,
} from './rules';
import { submitContactForm, type SubmitContactFormOptions } from './submit';

export interface ContactFormProps extends SubmitContactFormOptions {
  heading?: string;
  intro?: string;
  /** Show the optional phone field. Default true. */
  showPhone?: boolean;
  /** Show the optional subject field. Default false. */
  showSubject?: boolean;
  consentLabel?: string;
  submitLabel?: string;
  className?: string;
}

/** Ready-made contact form for sites that have none; styled with sf-* classes and --sf-* tokens. */
export function ContactForm({
  heading = 'Send us a message',
  intro = 'We will reply to the email address you enter.',
  showPhone = true,
  showSubject = false,
  consentLabel = 'I agree that my submitted data is being collected and stored (required).',
  submitLabel = 'Send message',
  className,
  ...sendOptions
}: ContactFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sent' | 'error'>('idle');
  const [statusText, setStatusText] = useState('');

  const clear = (field: ContactFormField) =>
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const values = { name, email, phone, subject, message, consent };
    const found = validateContactForm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStatus('error');
      setStatusText(CONTACT_FORM_TEXT.invalidSummary);
      return;
    }
    setBusy(true);
    setStatus('idle');
    setStatusText('');
    const result = await submitContactForm(values, sendOptions);
    setBusy(false);
    if (!result.ok) {
      console.error('[ContactForm] send failed', result);
      setStatus('error');
      setStatusText(CONTACT_FORM_TEXT.sendFailed);
      return;
    }
    setStatus('sent');
    setStatusText(CONTACT_FORM_TEXT.sent);
    setName('');
    setEmail('');
    setPhone('');
    setSubject('');
    setMessage('');
    setConsent(false);
  }

  const field = (id: ContactFormField) =>
    `sf-input${errors[id] ? ' is-invalid' : ''}`;

  return (
    <section className={`sf-card sf-contact${className ? ` ${className}` : ''}`} aria-labelledby="sf-contact-heading">
      <h2 id="sf-contact-heading" className="sf-section-heading sf-section-heading--lg">{heading}</h2>
      {intro && <p className="sf-muted sf-contact-intro">{intro}</p>}
      <form className="sf-contact-form" onSubmit={onSubmit} noValidate>
        <div className="sf-contact-row">
          <div>
            <label className="sf-label" htmlFor="sf-contact-name">Name <span className="sf-required">*</span></label>
            <input id="sf-contact-name" className={field('name')} autoComplete="name" value={name}
              aria-invalid={errors.name ? true : undefined}
              onChange={(e) => { setName(e.target.value); clear('name'); }} />
            {errors.name && <p className="sf-field-error">{errors.name}</p>}
          </div>
          <div>
            <label className="sf-label" htmlFor="sf-contact-email">Email <span className="sf-required">*</span></label>
            <input id="sf-contact-email" type="email" inputMode="email" className={field('email')} autoComplete="email"
              value={email} aria-invalid={errors.email ? true : undefined}
              onChange={(e) => { setEmail(e.target.value); clear('email'); }} />
            {errors.email && <p className="sf-field-error">{errors.email}</p>}
          </div>
        </div>
        {showPhone && (
          <div>
            <label className="sf-label" htmlFor="sf-contact-phone">Phone (optional)</label>
            <input id="sf-contact-phone" type="tel" inputMode="tel" className="sf-input" autoComplete="tel"
              value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        )}
        {showSubject && (
          <div>
            <label className="sf-label" htmlFor="sf-contact-subject">Subject (optional)</label>
            <input id="sf-contact-subject" className="sf-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
        )}
        <div>
          <label className="sf-label" htmlFor="sf-contact-message">Message <span className="sf-required">*</span></label>
          <textarea id="sf-contact-message" rows={6} className={`${field('message')} sf-contact-message`} value={message}
            aria-invalid={errors.message ? true : undefined}
            onChange={(e) => { setMessage(e.target.value); clear('message'); }} />
          {errors.message && <p className="sf-field-error">{errors.message}</p>}
        </div>
        <label className="sf-contact-consent" htmlFor="sf-contact-consent">
          <input id="sf-contact-consent" type="checkbox" className="sf-checkbox" checked={consent}
            onChange={(e) => { setConsent(e.target.checked); clear('consent'); }} />
          <span>{consentLabel}</span>
        </label>
        {errors.consent && <p className="sf-field-error">{errors.consent}</p>}
        {statusText && (
          <div className={`sf-contact-status${status === 'sent' ? ' is-sent' : ' is-error'}`} role={status === 'sent' ? 'status' : 'alert'}>
            <strong>{status === 'sent' ? 'Message sent' : 'Please check the form'}</strong>
            <p>{statusText}</p>
          </div>
        )}
        <button type="submit" className="sf-button sf-button--primary sf-button--inline" disabled={busy} aria-busy={busy || undefined}>
          {busy ? 'Sending…' : submitLabel}
        </button>
      </form>
    </section>
  );
}
