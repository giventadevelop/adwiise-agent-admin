'use server';

/**
 * Server actions for appointment booking on the Personal Profile Site page (the owner's own Calendly).
 * Every call checks assertCanEditProfileSite (tenant admin or the tenant's PROFILE_OWNER) and calls the backend
 * with fetchWithJwtRetry, per .cursor/rules/nextjs_api_routes.mdc. Client components never call the backend.
 */

import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import { assertCanEditProfileSite } from './profileOwnerServer';
import { fetchPublicProfileServer } from './ApiServerActions';
import type { TenantSettingsDTO } from '@/types';
import type {
  BookingDisplayMode,
  ProfileAppointmentDTO,
  ProfileBookingIntegrationDTO,
  PublicProfileDTO,
} from '@/types/profileSite';

const API_BASE_URL = getApiBaseUrl();

/** Backend call with this tenant in X-Tenant-ID (service JWT has no tenant claim). */
function backend(tenantId: string, path: string, init: RequestInit = {}) {
  return fetchWithJwtRetry(`${API_BASE_URL}${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      ...(init.headers as Record<string, string> | undefined),
      'X-Tenant-ID': tenantId,
    },
  });
}

function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { content?: unknown }).content)) {
    return (data as { content: T[] }).content;
  }
  return [];
}

/** What the owner reads for each backend error key (JHipster problem JSON "message": "error.<key>"). */
const ERROR_TEXT: Record<string, string> = {
  'error.calendlytokenrefused':
    'Calendly did not accept this token. In Calendly create a new personal access token and paste it again.',
  'error.calendlyunreachable': 'Calendly could not be reached. Try again in a few minutes.',
  'error.tokenrequired': 'Paste your Calendly personal access token.',
  'error.noprofile': 'Save the public profile above first.',
  'error.notconnected': 'Calendly is not connected.',
  'error.unknownbookingprovider': 'Choose a booking tool from the list.',
  'error.unknownbookingdisplaymode': 'Choose how the booking page shows from the list.',
  'error.endbeforestart': 'The end time is before the start time.',
  'error.unknownstatus': 'That status is not allowed.',
  'error.profilemismatch': 'This appointment belongs to another site.',
};

/** Readable message from a backend error response (JHipster problem JSON or plain text). */
async function backendErrorMessage(res: Response, fallback: string): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const body = JSON.parse(text) as { message?: string };
    return (body.message && ERROR_TEXT[body.message]) || fallback;
  } catch {
    return fallback;
  }
}

export interface ProfileBookingSwitches {
  settingsId: number | null;
  showProfileBookingSection: boolean;
  showHeaderBooking: boolean;
}

export interface ProfileBookingState {
  integration: ProfileBookingIntegrationDTO | null;
  switches: ProfileBookingSwitches;
}

/** Tenant settings row read directly, since a profile owner may not open Tenant Settings. */
async function fetchBookingSwitches(tenantId: string): Promise<ProfileBookingSwitches> {
  const params = new URLSearchParams({
    'tenantId.equals': tenantId,
    size: '1',
  });
  const res = await backend(tenantId, `/api/tenant-settings?${params}`, {
    cache: 'no-store',
  });
  const row = res.ok ? listOf<TenantSettingsDTO>(await res.json())[0] : undefined;
  return {
    settingsId: row?.id ?? null,
    showProfileBookingSection: Boolean(row?.showProfileBookingSection),
    showHeaderBooking: Boolean(row?.showHeaderBooking),
  };
}

export async function fetchProfileBookingStateServer(tenantId: string): Promise<ProfileBookingState | null> {
  try {
    await assertCanEditProfileSite(tenantId);
    const res = await backend(
      tenantId,
      `/api/profile-booking-integrations/calendly?${new URLSearchParams({ tenantId })}`,
      { cache: 'no-store' }
    );
    const integration = res.ok && res.status !== 204 ? ((await res.json()) as ProfileBookingIntegrationDTO) : null;
    return { integration, switches: await fetchBookingSwitches(tenantId) };
  } catch (error) {
    console.error('[fetchProfileBookingStateServer]', error);
    return null;
  }
}

export interface ProfileBookingSettingsInput {
  bookingUrl: string;
  /** '' lets the backend detect Calendly or Cal.com from the link. */
  bookingProvider: string;
  bookingDisplayMode: BookingDisplayMode;
  showProfileBookingSection: boolean;
  showHeaderBooking: boolean;
}

/** Saves the booking link and how it shows, plus the homepage and header switches. */
export async function saveProfileBookingSettingsServer(
  tenantId: string,
  input: ProfileBookingSettingsInput
): Promise<{
  profile?: PublicProfileDTO;
  switches?: ProfileBookingSwitches;
  error?: string;
}> {
  try {
    await assertCanEditProfileSite(tenantId);
    const existing = await fetchPublicProfileServer(tenantId);
    if (!existing?.id) return { error: 'Save the public profile above first.' };
    const profileRes = await backend(tenantId, `/api/public-profiles/${existing.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify({
        id: existing.id,
        bookingUrl: input.bookingUrl.trim(),
        bookingProvider: input.bookingProvider,
        bookingDisplayMode: input.bookingDisplayMode,
      }),
    });
    if (!profileRes.ok)
      return {
        error: await backendErrorMessage(profileRes, 'Saving the booking link failed.'),
      };
    const profile = (await profileRes.json()) as PublicProfileDTO;

    const current = await fetchBookingSwitches(tenantId);
    if (current.settingsId) {
      const settingsRes = await backend(tenantId, `/api/tenant-settings/${current.settingsId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/merge-patch+json' },
        body: JSON.stringify({
          id: current.settingsId,
          tenantId,
          showProfileBookingSection: input.showProfileBookingSection,
          showHeaderBooking: input.showHeaderBooking,
        }),
      });
      if (!settingsRes.ok) {
        return {
          profile,
          error: await backendErrorMessage(settingsRes, 'The link was saved, but the homepage switches were not.'),
        };
      }
    }
    return { profile, switches: await fetchBookingSwitches(tenantId) };
  } catch (error) {
    console.error('[saveProfileBookingSettingsServer]', error);
    return { error: 'Saving the booking settings failed.' };
  }
}

/** Connects the owner's Calendly with a personal access token. The token goes to the backend only, encrypted there. */
export async function connectCalendlyServer(
  tenantId: string,
  accessToken: string
): Promise<{ integration?: ProfileBookingIntegrationDTO; error?: string }> {
  try {
    await assertCanEditProfileSite(tenantId);
    const res = await backend(tenantId, `/api/profile-booking-integrations/calendly/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, accessToken }),
    });
    if (!res.ok)
      return {
        error: await backendErrorMessage(res, 'Connecting Calendly failed.'),
      };
    return { integration: (await res.json()) as ProfileBookingIntegrationDTO };
  } catch (error) {
    console.error('[connectCalendlyServer]', error);
    return { error: 'Connecting Calendly failed.' };
  }
}

async function calendlyAction(
  tenantId: string,
  action: 'disconnect' | 'sync'
): Promise<{
  integration?: ProfileBookingIntegrationDTO | null;
  error?: string;
}> {
  try {
    await assertCanEditProfileSite(tenantId);
    const res = await backend(
      tenantId,
      `/api/profile-booking-integrations/calendly/${action}?${new URLSearchParams({ tenantId })}`,
      { method: 'POST' }
    );
    if (!res.ok)
      return {
        error: await backendErrorMessage(res, `Calendly ${action} failed.`),
      };
    return {
      integration: res.status === 204 ? null : ((await res.json()) as ProfileBookingIntegrationDTO),
    };
  } catch (error) {
    console.error(`[calendly ${action}]`, error);
    return { error: `Calendly ${action} failed.` };
  }
}

export async function disconnectCalendlyServer(tenantId: string) {
  return calendlyAction(tenantId, 'disconnect');
}

export async function syncCalendlyServer(tenantId: string) {
  return calendlyAction(tenantId, 'sync');
}

/** Upcoming (not yet ended, soonest first) or past (newest first) appointments of the tenant. */
export async function fetchProfileAppointmentsServer(
  tenantId: string,
  when: 'upcoming' | 'past',
  status?: string
): Promise<ProfileAppointmentDTO[]> {
  try {
    await assertCanEditProfileSite(tenantId);
    const now = new Date().toISOString();
    const params = new URLSearchParams({
      'tenantId.equals': tenantId,
      size: '200',
    });
    if (when === 'upcoming') {
      params.set('endAt.greaterThanOrEqual', now);
      params.set('sort', 'startAt,asc');
    } else {
      params.set('endAt.lessThan', now);
      params.set('sort', 'startAt,desc');
    }
    if (status) params.set('status.equals', status);
    const res = await backend(tenantId, `/api/profile-appointments?${params}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    return listOf<ProfileAppointmentDTO>(await res.json());
  } catch (error) {
    console.error('[fetchProfileAppointmentsServer]', error);
    return [];
  }
}

/** The appointment must belong to this tenant before the owner may change it. */
async function assertAppointmentInTenant(id: number, tenantId: string): Promise<void> {
  const res = await backend(tenantId, `/api/profile-appointments/${id}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Appointment ${id} not found`);
  const row = (await res.json()) as { tenantId?: string | null };
  if (row.tenantId?.trim() !== tenantId.trim()) throw new Error('Appointment belongs to another tenant');
}

/** Owner changes on one appointment: status (COMPLETED, NO_SHOW, ...) and notes. */
export async function updateProfileAppointmentServer(
  tenantId: string,
  id: number,
  changes: Pick<Partial<ProfileAppointmentDTO>, 'status' | 'ownerNotes'>
): Promise<{ appointment?: ProfileAppointmentDTO; error?: string }> {
  try {
    await assertCanEditProfileSite(tenantId);
    await assertAppointmentInTenant(id, tenantId);
    const res = await backend(tenantId, `/api/profile-appointments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify({ ...changes, id }),
    });
    if (!res.ok)
      return {
        error: await backendErrorMessage(res, 'Updating the appointment failed.'),
      };
    return { appointment: (await res.json()) as ProfileAppointmentDTO };
  } catch (error) {
    console.error('[updateProfileAppointmentServer]', error);
    return { error: 'Updating the appointment failed.' };
  }
}

export type ManualAppointmentInput = Pick<
  ProfileAppointmentDTO,
  'inviteeName' | 'inviteeEmail' | 'inviteePhone' | 'startAt' | 'endAt' | 'eventTypeName' | 'ownerNotes'
>;

/** An appointment taken outside Calendly (phone, in person), typed by the owner. */
export async function createProfileAppointmentServer(
  tenantId: string,
  input: ManualAppointmentInput
): Promise<{ appointment?: ProfileAppointmentDTO; error?: string }> {
  try {
    await assertCanEditProfileSite(tenantId);
    const profile = await fetchPublicProfileServer(tenantId);
    if (!profile?.id) return { error: 'Save the public profile above first.' };
    const res = await backend(tenantId, `/api/profile-appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        tenantId,
        publicProfileId: profile.id,
        status: 'SCHEDULED',
      }),
    });
    if (!res.ok)
      return {
        error: await backendErrorMessage(res, 'Adding the appointment failed.'),
      };
    return { appointment: (await res.json()) as ProfileAppointmentDTO };
  } catch (error) {
    console.error('[createProfileAppointmentServer]', error);
    return { error: 'Adding the appointment failed.' };
  }
}
