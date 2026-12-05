'use client';

import { useState, type FormEvent } from 'react';
import { useSiteFeaturesUI } from '../ui/SiteFeaturesProvider';
import type { SfFocusGroupInterestInput, SfInterestResult } from './types';

export interface FocusGroupInterestFormProps {
  focusGroupId: number;
  groupName: string;
  submit: (input: SfFocusGroupInterestInput) => Promise<SfInterestResult>;
}

const EMPTY = { firstName: '', lastName: '', email: '', phone: '', message: '' };

/** "Express interest without an account" for visitors who are not signed in. */
export default function FocusGroupInterestForm({ focusGroupId, groupName, submit }: FocusGroupInterestFormProps) {
  const { cn, components } = useSiteFeaturesUI();
  const { SubmitButton } = components;
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const r = await submit({ focusGroupId, ...form });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setDone(
        r.alreadyMember
          ? 'You are already on this group’s list. Sign in anytime to manage your membership.'
          : 'Thanks! Your interest was submitted. An organiser may follow up, or you can sign up later to join fully.',
      );
      setForm(EMPTY);
    } catch {
      setError('Could not submit your interest. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={cn('section', 'sf-fg-interest')} data-sf-part="focus-group-interest">
      <h3 className={cn('sectionHeading')}>Express interest without an account</h3>
      <p className="sf-small sf-muted">
        Leave a few details and we&apos;ll add you as a pending interest for {groupName}. You can create an account later to join fully.
      </p>
      <form onSubmit={onSubmit} className="sf-stack sf-stack--tight" noValidate={false}>
        <div className="sf-grid-2">
          <div>
            <label htmlFor="sf-fg-first" className={cn('label')}>First name <span aria-hidden="true">*</span></label>
            <input id="sf-fg-first" className={cn('input')} value={form.firstName} onChange={set('firstName')} autoComplete="given-name" required />
          </div>
          <div>
            <label htmlFor="sf-fg-last" className={cn('label')}>Last name <span aria-hidden="true">*</span></label>
            <input id="sf-fg-last" className={cn('input')} value={form.lastName} onChange={set('lastName')} autoComplete="family-name" required />
          </div>
          <div>
            <label htmlFor="sf-fg-email" className={cn('label')}>Email <span aria-hidden="true">*</span></label>
            <input id="sf-fg-email" type="email" className={cn('input')} value={form.email} onChange={set('email')} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="sf-fg-phone" className={cn('label')}>Phone (optional)</label>
            <input id="sf-fg-phone" type="tel" inputMode="tel" className={cn('input')} value={form.phone} onChange={set('phone')} autoComplete="tel" />
          </div>
        </div>
        <div>
          <label htmlFor="sf-fg-message" className={cn('label')}>Message (optional)</label>
          <textarea id="sf-fg-message" rows={3} maxLength={1000} className={cn('input', 'sf-textarea')} value={form.message} onChange={set('message')} />
        </div>
        {error && <p className="sf-notice is-error" role="alert">{error}</p>}
        {done && <p className="sf-notice" role="status">{done}</p>}
        <SubmitButton type="submit" disabled={busy} busy={busy} className={cn('submitButton')}>
          {busy ? 'Submitting…' : 'Submit interest'}
        </SubmitButton>
      </form>
    </section>
  );
}
