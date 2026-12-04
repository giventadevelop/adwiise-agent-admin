'use server';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getAppUrl } from '@/lib/env';
import { withTenantId } from '@/lib/withTenantId';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';
import type { EventEmailsDTO } from '@/types';

const API_BASE_URL = getApiBaseUrl();
const baseUrl = getAppUrl();

const EMAIL_SEARCH_FIELDS = ['email.contains'];
const EMAIL_SEARCH_PAGE_SIZE = 200;

function readEmailList(data: unknown): EventEmailsDTO[] {
  if (Array.isArray(data)) return data as EventEmailsDTO[];
  if (data && typeof data === 'object') {
    const embedded = (data as { _embedded?: { eventEmails?: EventEmailsDTO[] } })._embedded;
    if (Array.isArray(embedded?.eventEmails)) return embedded.eventEmails;
    return [data as EventEmailsDTO];
  }
  return [];
}

async function searchEmailsServer(searchTerm: string): Promise<EventEmailsDTO[]> {
  const settled = await Promise.allSettled(
    searchQueryVariants(searchTerm).flatMap((variant) =>
      EMAIL_SEARCH_FIELDS.map(async (field) => {
        const params = new URLSearchParams({ page: '0', size: String(EMAIL_SEARCH_PAGE_SIZE) });
        params.append(field, variant);
        const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-emails?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!response.ok) throw new Error(response.statusText);
        return readEmailList(await response.json());
      }),
    ),
  );
  const groups = settled
    .filter((result): result is PromiseFulfilledResult<EventEmailsDTO[]> => result.status === 'fulfilled')
    .map((result) => result.value);
  return mergeById(groups);
}

export async function fetchEventEmailsServer(eventId: number) {
  const params = new URLSearchParams();
  params.append('eventId.equals', eventId.toString());

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-emails?${params.toString()}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch event emails: ${response.statusText}`);
  }

  return await response.json();
}

export async function fetchEventEmailServer(id: number) {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-emails/${id}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch event email: ${response.statusText}`);
  }

  return await response.json();
}

export async function createEventEmailServer(email: Omit<EventEmailsDTO, 'id' | 'createdAt' | 'updatedAt'>) {
  const currentTime = new Date().toISOString();
  const payload = withTenantId({
    ...email,
    createdAt: currentTime,
    updatedAt: currentTime,
  });

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-emails`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create event email: ${errorText}`);
  }

  return await response.json();
}

export async function updateEventEmailServer(id: number, email: Partial<EventEmailsDTO>) {
  const payload = withTenantId({ ...email, id });

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-emails/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to update event email: ${errorText}`);
  }

  return await response.json();
}

/**
 * Associate an email with an event using the dedicated associate endpoint.
 * This is the proper way to associate an email with an event and avoids Hibernate ID change errors.
 */
export async function associateEmailWithEventServer(emailId: number, eventId: number) {
  const response = await fetchWithJwtRetry(
    `${API_BASE_URL}/api/event-emails/${emailId}/associate/${eventId}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to associate email with event: ${errorText}`);
  }

  return await response.json();
}

/**
 * Disassociate an email from an event (set event_id to null) using the dedicated disassociate endpoint.
 */
export async function disassociateEmailFromEventServer(emailId: number) {
  const response = await fetchWithJwtRetry(
    `${API_BASE_URL}/api/event-emails/${emailId}/disassociate`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to disassociate email from event: ${errorText}`);
  }

  return await response.json();
}

export async function deleteEventEmailServer(id: number) {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-emails/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to delete event email: ${errorText}`);
  }

  return true;
}

// Get available emails (not mapped to current event) with pagination and search
export async function fetchAvailableEmailsServer(eventId: number, page = 0, size = 20, searchTerm = '') {
  try {
    console.log('🔍 Fetching available emails for event ID:', eventId, { page, size, searchTerm });

    // Step 1: Get all emails assigned to the current event
    const assignedEmails = await fetchEventEmailsServer(eventId);
    const assignedEmailIds = new Set((Array.isArray(assignedEmails) ? assignedEmails : [assignedEmails]).map((email: any) => email.id).filter(Boolean));
    console.log('🔍 Email IDs assigned to current event:', Array.from(assignedEmailIds));

    // Step 2: Load candidates (server All-fields when searching)
    let candidateEmails: EventEmailsDTO[] = [];
    try {
      if (searchTerm.trim()) {
        candidateEmails = await searchEmailsServer(searchTerm.trim());
      } else {
        const params = new URLSearchParams();
        const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-emails?${params.toString()}`, {
          cache: 'no-store',
        });
        if (response.ok) {
          candidateEmails = readEmailList(await response.json());
        } else {
          console.warn('⚠️ Failed to fetch all emails:', response.status, response.statusText);
        }
      }
      console.log('✅ Candidate emails:', candidateEmails.length);
    } catch (error) {
      console.warn('⚠️ Error fetching emails:', error instanceof Error ? error.message : String(error));
    }

    // Step 3: Filter out emails that are assigned to the current event
    const availableEmails = candidateEmails.filter((email: any) =>
      !assignedEmailIds.has(email.id)
    );

    console.log('🔍 Available emails (not assigned to current event):', availableEmails.length);

    // Step 4: Paginate
    const paged = slicePage(availableEmails, page, size);

    return {
      content: paged.data,
      totalElements: paged.totalCount,
      totalPages: Math.ceil(paged.totalCount / size),
      assignedCount: assignedEmailIds.size,
      totalEmails: candidateEmails.length
    };
  } catch (error) {
    console.warn('❌ Error fetching available emails:', error);
    return { content: [], totalElements: 0, totalPages: 0, assignedCount: 0, totalEmails: 0 };
  }
}
