export const NOTES_MAX_LENGTH = 1500;
export const MAX_ATTACHMENTS = 2;
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'jpg', 'jpeg', 'png'];
export const AGE_GROUPS = ['Child', 'Teen', 'Adult', 'Senior'];

/** External registration link for an event that registers elsewhere, or null. */
export function externalRegistrationUrl(event?: { isRegistrationRequired?: boolean | null; externalTicketUrl?: string | null } | null): string | null {
  if (!event || event.isRegistrationRequired !== true) return null;
  const url = event.externalTicketUrl?.trim();
  return url && /^https?:\/\//i.test(url) ? url : null;
}

export function attachmentProblem(file: { name: string; size: number }): string | null {
  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext)) return `${file.name}: unsupported file type`;
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) return `${file.name}: exceeds 10MB size limit`;
  return null;
}

export function statusBadge(status?: string | null): { label: string; tone: 'good' | 'warn' } {
  const s = (status || '').trim().toUpperCase();
  if (s === 'PENDING' || s === 'PENDING_APPROVAL') return { label: 'Submitted, pending review', tone: 'warn' };
  if (s === 'REGISTERED') return { label: 'Registered', tone: 'good' };
  return { label: status || 'Registered', tone: 'good' };
}
