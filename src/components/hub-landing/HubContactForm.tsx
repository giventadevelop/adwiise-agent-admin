'use client';

import { useState } from 'react';
import { buildContactFormPayload } from '@/lib/contactForm';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';

const SEND_FAILED =
  "We couldn't deliver your message just now. Please try again in a few minutes, or email sales@giventa.com.";

type FieldName = 'name' | 'email' | 'message' | 'consent';

export default function HubContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  function clearError(field: FieldName) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validateField(field: FieldName, values?: { name: string; email: string; message: string; consent: boolean }) {
    const current = values ?? { name, email, message, consent };
    let error = '';
    if (field === 'name' && current.name.trim().length < 2) error = 'Please enter your name.';
    if (field === 'email') {
      if (!current.email.trim()) error = 'Please enter your email address.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(current.email.trim())) {
        error = 'Please enter a valid email address.';
      }
    }
    if (field === 'message' && current.message.trim().length < 10) {
      error = 'Please enter a message (at least 10 characters).';
    }
    if (field === 'consent' && !current.consent) {
      error = 'Please agree to data collection to send your message.';
    }
    setErrors((prev) => {
      const next = { ...prev };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  }

  function validateAll() {
    const next: Partial<Record<FieldName, string>> = {};
    if (name.trim().length < 2) next.name = 'Please enter your name.';
    if (!email.trim()) next.email = 'Please enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (message.trim().length < 10) next.message = 'Please enter a message (at least 10 characters).';
    if (!consent) next.consent = 'Please agree to data collection to send your message.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!validateAll()) {
      setStatus('idle');
      setStatusMessage('');
      return;
    }

    setSubmitting(true);
    setStatus('idle');
    setStatusMessage('');

    const trimmedName = name.trim();
    const [firstName, ...rest] = trimmedName.split(/\s+/);
    const lastName = rest.join(' ').trim() || 'N/A';
    const phoneLine = phone.trim();
    const messageBody = phoneLine ? `${message.trim()}\n\nPhone: ${phoneLine}` : message.trim();

    try {
      const response = await fetch('/api/proxy/contact-form-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          buildContactFormPayload({
            firstName,
            lastName,
            senderEmail: email.trim(),
            messageBody,
          })
        ),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success === false) {
        setStatus('error');
        setStatusMessage(SEND_FAILED);
        return;
      }
      setStatus('success');
      setStatusMessage('Thank you. Your message was sent, and we will reply to the email address you entered.');
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
      setConsent(false);
      setErrors({});
    } catch {
      setStatus('error');
      setStatusMessage(SEND_FAILED);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="aa-form" onSubmit={handleSubmit} noValidate>
      <div className="aa-form-row">
        <div>
          <label htmlFor="contact-name">Name *</label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clearError('name');
            }}
            onBlur={() => validateField('name')}
            aria-invalid={errors.name ? true : undefined}
            className={errors.name ? 'is-invalid' : undefined}
          />
          {errors.name && <p className="aa-form-error">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="contact-email">Email *</label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError('email');
            }}
            onBlur={() => validateField('email')}
            aria-invalid={errors.email ? true : undefined}
            className={errors.email ? 'is-invalid' : undefined}
          />
          {errors.email && <p className="aa-form-error">{errors.email}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="contact-phone">Phone (optional)</label>
        <input
          id="contact-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="contact-message">Message *</label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            clearError('message');
          }}
          onBlur={() => validateField('message')}
          aria-invalid={errors.message ? true : undefined}
          className={errors.message ? 'is-invalid' : undefined}
        />
        {errors.message && <p className="aa-form-error">{errors.message}</p>}
      </div>
      <div>
        <label className="aa-consent" htmlFor="contact-consent">
          <input
            id="contact-consent"
            name="consent"
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              clearError('consent');
            }}
            onBlur={() => validateField('consent')}
          />
          <span>I agree that my submitted data is being collected and stored.</span>
        </label>
        {errors.consent && <p className="aa-form-error">{errors.consent}</p>}
      </div>
      {statusMessage && (
        <p className={`aa-status${status === 'success' ? ' is-success' : ' is-error'}`} role="status">
          {statusMessage}
        </p>
      )}
      <div>
        <AdminLabeledIconButton
          label={submitting ? 'Sending...' : 'Send Your Message'}
          intent="create"
          type="submit"
          size="md"
          disabled={submitting}
        />
      </div>
    </form>
  );
}
