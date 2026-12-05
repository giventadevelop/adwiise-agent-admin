/**
 * Contact form rules shared by every satellite site: the same checks, the same wording,
 * and the same way a submission is turned into the backend's contact payload.
 */

export interface ContactFormValues {
  name: string;
  email: string;
  message: string;
  /** Optional; added to the message body as "Phone: ...". */
  phone?: string;
  /** Optional; added to the top of the message body as "Subject: ...". */
  subject?: string;
  consent: boolean;
}

export type ContactFormField = 'name' | 'email' | 'message' | 'consent';
export type ContactFormErrors = Partial<Record<ContactFormField, string>>;

export const CONTACT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CONTACT_NAME_MIN = 2;
export const CONTACT_MESSAGE_MIN = 10;

export const CONTACT_FORM_TEXT = {
  name: 'Please enter your name (at least 2 characters).',
  emailMissing: 'Please enter your email address.',
  emailInvalid: 'Please enter a valid email address.',
  message: 'Please enter a message (at least 10 characters).',
  consent: 'Please agree to data collection to send your message.',
  invalidSummary: 'Some fields need your attention. Please fix the highlighted fields and send again.',
  sendFailed:
    "We couldn't deliver your message just now. Please try again in a few minutes, or email us using the address on this page.",
  sent: 'Thank you. Your message was sent, and a copy is on its way to the email you entered.',
} as const;

const FIELD_ORDER: ContactFormField[] = ['name', 'email', 'message', 'consent'];

/** Field-level errors; an empty object means the form can be sent. */
export function validateContactForm(values: ContactFormValues): ContactFormErrors {
  const errors: ContactFormErrors = {};
  const email = values.email.trim();
  if (values.name.trim().length < CONTACT_NAME_MIN) errors.name = CONTACT_FORM_TEXT.name;
  if (!email) errors.email = CONTACT_FORM_TEXT.emailMissing;
  else if (!CONTACT_EMAIL_PATTERN.test(email)) errors.email = CONTACT_FORM_TEXT.emailInvalid;
  if (values.message.trim().length < CONTACT_MESSAGE_MIN) errors.message = CONTACT_FORM_TEXT.message;
  if (!values.consent) errors.consent = CONTACT_FORM_TEXT.consent;
  return errors;
}

/** The first error in form order, for forms that show one message at a time. */
export function firstContactFormError(errors: ContactFormErrors): string | null {
  for (const field of FIELD_ORDER) if (errors[field]) return errors[field] as string;
  return null;
}

export interface ContactMessage {
  firstName: string;
  lastName: string;
  senderEmail: string;
  messageBody: string;
}

/** Splits the name and folds subject and phone into the body (the backend has no fields for them). */
export function buildContactMessage(values: ContactFormValues): ContactMessage {
  const name = values.name.trim();
  const [firstName, ...rest] = name.split(/\s+/);
  const subject = values.subject?.trim();
  const phone = values.phone?.trim();
  const message = values.message.trim();
  const messageBody = [subject && `Subject: ${subject}`, message, phone && `Phone: ${phone}`]
    .filter(Boolean)
    .join('\n\n');
  return {
    firstName: firstName || name,
    lastName: rest.join(' ').trim() || 'N/A',
    senderEmail: values.email.trim(),
    messageBody,
  };
}
