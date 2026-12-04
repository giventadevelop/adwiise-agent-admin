'use server';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getAppUrl } from '@/lib/env';
import { withTenantId } from '@/lib/withTenantId';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';
import type { EventContactsDTO } from '@/types';

const API_BASE_URL = getApiBaseUrl();
const baseUrl = getAppUrl();

const CONTACT_SEARCH_FIELDS = ['name.contains', 'phone.contains', 'email.contains'];
const CONTACT_SEARCH_PAGE_SIZE = 200;

function readContactList(data: unknown): EventContactsDTO[] {
  if (Array.isArray(data)) return data as EventContactsDTO[];
  if (data && typeof data === 'object') {
    const embedded = (data as { _embedded?: { eventContacts?: EventContactsDTO[] } })._embedded;
    if (Array.isArray(embedded?.eventContacts)) return embedded.eventContacts;
    return [data as EventContactsDTO];
  }
  return [];
}

async function searchContactsServer(searchTerm: string): Promise<EventContactsDTO[]> {
  const settled = await Promise.allSettled(
    searchQueryVariants(searchTerm).flatMap((variant) =>
      CONTACT_SEARCH_FIELDS.map(async (field) => {
        const params = new URLSearchParams({ page: '0', size: String(CONTACT_SEARCH_PAGE_SIZE) });
        params.append(field, variant);
        const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-contacts?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!response.ok) throw new Error(response.statusText);
        return readContactList(await response.json());
      }),
    ),
  );
  const groups = settled
    .filter((result): result is PromiseFulfilledResult<EventContactsDTO[]> => result.status === 'fulfilled')
    .map((result) => result.value);
  return mergeById(groups);
}

export async function fetchEventContactsServer(eventId: number) {
  const params = new URLSearchParams();
  params.append('eventId.equals', eventId.toString());

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-contacts?${params.toString()}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch event contacts: ${response.statusText}`);
  }

  return await response.json();
}

export async function fetchEventContactServer(id: number) {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-contacts/${id}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch event contact: ${response.statusText}`);
  }

  return await response.json();
}

export async function createEventContactServer(contact: Omit<EventContactsDTO, 'id' | 'createdAt' | 'updatedAt'>) {
  console.log('🎯 createEventContactServer called!');
  const currentTime = new Date().toISOString();
  const payload = withTenantId({
    ...contact,
    createdAt: currentTime,
    updatedAt: currentTime,
  });

  // Debug logging
  console.log('🔍 Event Contact Creation Debug:');
  console.log('📥 Input contact:', contact);
  console.log('📤 Final payload:', payload);
  console.log('⏰ Timestamps:', { createdAt: currentTime, updatedAt: currentTime });

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-contacts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('❌ Event Contact Creation Failed:', errorText);
    throw new Error(`Failed to create event contact: ${errorText}`);
  }

  return await response.json();
}

export async function updateEventContactServer(id: number, contact: Partial<EventContactsDTO>) {
  const payload = withTenantId({ ...contact, id });

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-contacts/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to update event contact: ${errorText}`);
  }

  return await response.json();
}

/**
 * Associate a contact with an event using the dedicated associate endpoint.
 * This is the proper way to associate a contact with an event and avoids Hibernate ID change errors.
 */
export async function associateContactWithEventServer(contactId: number, eventId: number) {
  const response = await fetchWithJwtRetry(
    `${API_BASE_URL}/api/event-contacts/${contactId}/associate/${eventId}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to associate contact with event: ${errorText}`);
  }

  return await response.json();
}

/**
 * Disassociate a contact from an event (set event_id to null) using the dedicated disassociate endpoint.
 */
export async function disassociateContactFromEventServer(contactId: number) {
  const response = await fetchWithJwtRetry(
    `${API_BASE_URL}/api/event-contacts/${contactId}/disassociate`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to disassociate contact from event: ${errorText}`);
  }

  return await response.json();
}

export async function deleteEventContactServer(id: number) {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-contacts/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to delete event contact: ${errorText}`);
  }

  return true;
}

// Get available contacts (not mapped to current event) with pagination and search
export async function fetchAvailableContactsServer(eventId: number, page = 0, size = 20, searchTerm = '') {
  try {
    console.log('🔍 Fetching available contacts for event ID:', eventId, { page, size, searchTerm });

    // Step 1: Get all contacts assigned to the current event
    const assignedContacts = await fetchEventContactsServer(eventId);
    const assignedContactIds = new Set((Array.isArray(assignedContacts) ? assignedContacts : [assignedContacts]).map((contact: any) => contact.id).filter(Boolean));
    console.log('🔍 Contact IDs assigned to current event:', Array.from(assignedContactIds));

    // Step 2: Load candidate contacts (server All-fields OR-merge when searching)
    let candidateContacts: EventContactsDTO[] = [];
    try {
      if (searchTerm.trim()) {
        candidateContacts = await searchContactsServer(searchTerm.trim());
      } else {
        const params = new URLSearchParams();
        const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-contacts?${params.toString()}`, {
          cache: 'no-store',
        });
        if (response.ok) {
          candidateContacts = readContactList(await response.json());
        } else {
          console.warn('⚠️ Failed to fetch all contacts:', response.status, response.statusText);
        }
      }
      console.log('✅ Candidate contacts:', candidateContacts.length);
    } catch (error) {
      console.warn('⚠️ Error fetching contacts:', error instanceof Error ? error.message : String(error));
    }

    // Step 3: Filter out contacts that are assigned to the current event
    const availableContacts = candidateContacts.filter((contact: any) =>
      !assignedContactIds.has(contact.id)
    );

    console.log('🔍 Available contacts (not assigned to current event):', availableContacts.length);

    // Step 4: Apply pagination
    const paged = slicePage(availableContacts, page, size);

    return {
      content: paged.data,
      totalElements: paged.totalCount,
      totalPages: Math.ceil(paged.totalCount / size),
      assignedCount: assignedContactIds.size,
      totalContacts: candidateContacts.length
    };
  } catch (error) {
    console.warn('❌ Error fetching available contacts:', error);
    return { content: [], totalElements: 0, totalPages: 0, assignedCount: 0, totalContacts: 0 };
  }
}