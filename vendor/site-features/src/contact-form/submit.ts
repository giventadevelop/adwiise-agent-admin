import { buildContactMessage, type ContactFormValues } from './rules';

/** Site proxy for the backend POST /api/contact-form-email/send (tenantId injected). */
export const CONTACT_FORM_ENDPOINT = '/api/proxy/contact-form-email';

export interface SubmitContactFormOptions {
  /** Defaults to CONTACT_FORM_ENDPOINT. kcnj-prod uses its HTML sender at .../send-html. */
  endpoint?: string;
  /** Inbox that receives the message. Omit to use the tenant's CONTACT address. */
  toEmail?: string;
  /** Tenant email address type. Defaults to CONTACT. */
  emailType?: string;
}

export type SubmitContactFormResult =
  | { ok: true }
  | { ok: false; status: number; detail: string; body?: unknown };

/** Reads the backend's "success: false" replies, which can arrive with HTTP 200. */
export function contactSendFailure(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as { success?: boolean; error?: unknown; message?: unknown };
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  if (d.success === false) return text(d.error) || text(d.message) || '(success=false, no error string)';
  if (d.success !== true && text(d.error)) return text(d.error);
  return null;
}

/** Sends a validated contact form. Call validateContactForm first. */
export async function submitContactForm(
  values: ContactFormValues,
  options: SubmitContactFormOptions = {}
): Promise<SubmitContactFormResult> {
  const msg = buildContactMessage(values);
  const payload: Record<string, string> = {
    firstName: msg.firstName,
    lastName: msg.lastName,
    senderEmail: msg.senderEmail,
    messageBody: msg.messageBody,
    message: msg.messageBody,
    emailType: options.emailType || 'CONTACT',
  };
  if (options.toEmail?.trim()) payload.toEmail = options.toEmail.trim();
  try {
    const response = await fetch(options.endpoint || CONTACT_FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    const failure = contactSendFailure(body);
    if (response.ok && !failure) return { ok: true };
    return { ok: false, status: response.status, detail: failure || `HTTP ${response.status}`, body };
  } catch (error) {
    return { ok: false, status: 0, detail: error instanceof Error ? error.message : String(error) };
  }
}
