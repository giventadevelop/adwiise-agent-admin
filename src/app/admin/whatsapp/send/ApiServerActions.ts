'use server';

import { resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { getApiBaseUrl } from '@/lib/env';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import type {
  UserProfileDTO,
  WhatsAppBulkSendRequestDTO,
  WhatsAppBulkSendResultDTO,
  WhatsAppCampaignProgressDTO,
  WhatsAppConnectionStatusDTO,
  WhatsAppLogRowDTO,
  WhatsAppMemberRecipientDTO,
  WhatsAppSendRequestDTO,
  WhatsAppSendResultDTO,
  WhatsAppTemplateDTO,
} from '@/types';

/**
 * Server actions for /admin/whatsapp/send. Every action resolves the tenant through
 * resolveAdminMutationTenantId (signed-in admin, tenant on the allowlist), then calls the
 * backend directly with fetchWithJwtRetry and an explicit X-Tenant-ID. There is deliberately
 * no /api/proxy/whatsapp route: proxies are public, and a public send endpoint could be abused.
 */

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // WhatsApp image limit
const IMAGE_TYPES = ['image/jpeg', 'image/png'];

function tenantHeaders(tenantId: string, json = true): Record<string, string> {
  return json ? { 'Content-Type': 'application/json', 'X-Tenant-ID': tenantId } : { 'X-Tenant-ID': tenantId };
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const body = JSON.parse(text);
    return body.detail || body.title || body.message || text || `HTTP ${res.status}`;
  } catch {
    return text || `HTTP ${res.status}`;
  }
}

/** Twilio account, sender and whether it is the sandbox, for the selected tenant. */
export async function testWhatsAppConnectionServer(tenantId?: string): Promise<WhatsAppConnectionStatusDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/whatsapp/test-connection?tenantId=${encodeURIComponent(tid)}`,
    { headers: tenantHeaders(tid), cache: 'no-store' },
    'whatsapp-test-connection'
  );
  if (!res.ok) {
    return { success: false, message: await readError(res), tenantId: tid };
  }
  return res.json();
}

/** Templates on the tenant's Twilio account with their WhatsApp approval status. */
export async function fetchWhatsAppTemplatesServer(tenantId?: string): Promise<WhatsAppTemplateDTO[]> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/whatsapp/templates?tenantId=${encodeURIComponent(tid)}`,
    { headers: tenantHeaders(tid), cache: 'no-store' },
    'whatsapp-templates'
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

/** Send one message (the test send). */
export async function sendWhatsAppMessageServer(
  input: Omit<WhatsAppSendRequestDTO, 'tenantId'> & { tenantId?: string }
): Promise<WhatsAppSendResultDTO> {
  const tid = await resolveAdminMutationTenantId(input.tenantId);
  const payload: WhatsAppSendRequestDTO = { ...input, tenantId: tid };
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/whatsapp/send-message`,
    { method: 'POST', headers: tenantHeaders(tid), body: JSON.stringify(payload), cache: 'no-store' },
    'whatsapp-send-message'
  );
  if (!res.ok) {
    return { status: 'FAILED', errorCode: String(res.status), errorMessage: await readError(res) };
  }
  return res.json();
}

/** Queue a bulk send. The service sends one message at a time; poll fetchWhatsAppCampaignProgressServer. */
export async function sendWhatsAppBulkServer(
  input: Omit<WhatsAppBulkSendRequestDTO, 'tenantId'> & { tenantId?: string }
): Promise<{ ok: true; result: WhatsAppBulkSendResultDTO } | { ok: false; error: string }> {
  const tid = await resolveAdminMutationTenantId(input.tenantId);
  const payload: WhatsAppBulkSendRequestDTO = { ...input, tenantId: tid };
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/whatsapp/send-bulk`,
    { method: 'POST', headers: tenantHeaders(tid), body: JSON.stringify(payload), cache: 'no-store' },
    'whatsapp-send-bulk'
  );
  if (!res.ok) {
    return { ok: false, error: await readError(res) };
  }
  return { ok: true, result: await res.json() };
}

export async function fetchWhatsAppCampaignProgressServer(
  campaignId: string | number,
  tenantId?: string
): Promise<WhatsAppCampaignProgressDTO | null> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/whatsapp/campaigns/${encodeURIComponent(String(campaignId))}/progress?tenantId=${encodeURIComponent(tid)}`,
    { headers: tenantHeaders(tid), cache: 'no-store' },
    'whatsapp-campaign-progress'
  );
  if (!res.ok) return null;
  return res.json();
}

/** Ask Twilio for the latest status of one message (also updates its log row). */
export async function refreshWhatsAppMessageStatusServer(messageSid: string, tenantId?: string): Promise<WhatsAppSendResultDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/whatsapp/delivery-status/${encodeURIComponent(messageSid)}?tenantId=${encodeURIComponent(tid)}`,
    { headers: tenantHeaders(tid), cache: 'no-store' },
    'whatsapp-delivery-status'
  );
  if (!res.ok) {
    return { messageId: messageSid, status: 'ERROR', errorMessage: await readError(res) };
  }
  return res.json();
}

/** Recent messages for the tenant, newest first, optionally one campaign only. */
export async function fetchWhatsAppLogsServer(params: {
  tenantId?: string;
  campaignId?: string | number;
  size?: number;
}): Promise<WhatsAppLogRowDTO[]> {
  const tid = await resolveAdminMutationTenantId(params.tenantId);
  const qs = new URLSearchParams({
    'tenantId.equals': tid,
    sort: 'id,desc',
    size: String(params.size ?? 50),
  });
  if (params.campaignId != null && params.campaignId !== '') {
    qs.set('campaignId.equals', String(params.campaignId));
  }
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/whats-app-logs?${qs.toString()}`,
    { headers: tenantHeaders(tid), cache: 'no-store' },
    'whatsapp-logs'
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

/** Members of the tenant that have a phone number, for picking bulk recipients. */
export async function fetchWhatsAppMemberRecipientsServer(tenantId?: string): Promise<WhatsAppMemberRecipientDTO[]> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const qs = new URLSearchParams({
    'tenantId.equals': tid,
    'phone.specified': 'true',
    sort: 'firstName,asc',
    size: '1000',
  });
  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/user-profiles?${qs.toString()}`,
    { headers: tenantHeaders(tid), cache: 'no-store' },
    'whatsapp-member-recipients'
  );
  if (!res.ok) return [];
  const data = (await res.json()) as UserProfileDTO[];
  if (!Array.isArray(data)) return [];
  return data
    .filter((p) => (p.phone || '').trim() !== '')
    .map((p) => ({
      id: p.id,
      name: [p.firstName, p.lastName].filter(Boolean).join(' ').trim() || p.email || `Member ${p.id}`,
      phone: (p.phone || '').trim(),
    }));
}

/**
 * Upload an image for a WhatsApp message. Stored as a public tenant media item (S3), because
 * Twilio downloads the image from its URL. Returns that URL.
 */
export async function uploadWhatsAppImageServer(formData: FormData): Promise<{ url: string } | { error: string }> {
  const file = formData.get('file');
  const tid = await resolveAdminMutationTenantId((formData.get('tenantId') as string) || undefined);
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Choose an image file' };
  }
  if (!IMAGE_TYPES.includes(file.type)) {
    return { error: 'WhatsApp accepts JPG or PNG images' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { error: 'WhatsApp images must be 5 MB or smaller' };
  }

  const upload = new FormData();
  upload.append('file', file, file.name);
  upload.append('title', `WhatsApp image ${new Date().toISOString().slice(0, 10)}`);
  upload.append('description', 'Uploaded from the admin WhatsApp send page');
  upload.append('tenantId', tid);
  upload.append('isPublic', 'true');

  const res = await fetchWithJwtRetry(
    `${getApiBaseUrl()}/api/event-medias/upload`,
    { method: 'POST', headers: tenantHeaders(tid, false), body: upload, cache: 'no-store', timeout: 60000 },
    'whatsapp-image-upload'
  );
  if (!res.ok) {
    return { error: await readError(res) };
  }
  const media = await res.json();
  const url: string | undefined = media?.fileUrl || media?.url || media?.preSignedUrl;
  return url ? { url } : { error: 'Upload succeeded but no image URL came back' };
}
