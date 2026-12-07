'use server';
import { appendUploadFile, type UploadFileInput } from '@/lib/media/stagedUploadField';
import { resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';

import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl, getTenantId } from '@/lib/env';
import { getAdminProxyBaseUrl } from '@/lib/adminProxyBaseUrl';
import { withTenantId } from '@/lib/withTenantId';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';
import type { EventFeaturedPerformersDTO, EventMediaDTO } from '@/types';

const API_BASE_URL = getApiBaseUrl();

const PERFORMER_SEARCH_FIELDS = ['name.contains', 'stageName.contains', 'role.contains', 'email.contains'];
const PERFORMER_SEARCH_PAGE_SIZE = 200;

function readPerformerList(data: unknown): EventFeaturedPerformersDTO[] {
  if (Array.isArray(data)) return data as EventFeaturedPerformersDTO[];
  if (data && typeof data === 'object') {
    const embedded = (data as { _embedded?: { eventFeaturedPerformers?: EventFeaturedPerformersDTO[] } })._embedded;
    if (Array.isArray(embedded?.eventFeaturedPerformers)) return embedded.eventFeaturedPerformers;
    return [data as EventFeaturedPerformersDTO];
  }
  return [];
}

async function searchPerformersServer(searchTerm: string): Promise<EventFeaturedPerformersDTO[]> {
  const settled = await Promise.allSettled(
    searchQueryVariants(searchTerm).flatMap((variant) =>
      PERFORMER_SEARCH_FIELDS.map(async (field) => {
        const params = new URLSearchParams({ page: '0', size: String(PERFORMER_SEARCH_PAGE_SIZE) });
        params.append(field, variant);
        const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-featured-performers?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!response.ok) throw new Error(response.statusText);
        return readPerformerList(await response.json());
      }),
    ),
  );
  const groups = settled
    .filter((result): result is PromiseFulfilledResult<EventFeaturedPerformersDTO[]> => result.status === 'fulfilled')
    .map((result) => result.value);
  return mergeById(groups);
}

export async function fetchEventFeaturedPerformersServer(eventId: number) {
  const params = new URLSearchParams();
  params.append('eventId.equals', eventId.toString());

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-featured-performers?${params.toString()}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch event featured performers: ${response.statusText}`);
  }

  return await response.json();
}

export async function fetchEventFeaturedPerformerServer(id: number) {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-featured-performers/${id}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch event featured performer: ${response.statusText}`);
  }

  return await response.json();
}

export async function createEventFeaturedPerformerServer(performer: Omit<EventFeaturedPerformersDTO, 'id' | 'createdAt' | 'updatedAt'>) {
  // Ensure performanceDurationMinutes is at least 1 (backend validation requirement)
  const currentTime = new Date().toISOString();

  // Helper function to convert empty strings to null for URL fields
  const cleanUrlField = (value: string | undefined | null): string | null => {
    return (value && value.trim() !== '') ? value : null;
  };

  const payload = withTenantId({
    ...performer,
    createdAt: currentTime,
    updatedAt: currentTime,
    performanceDurationMinutes: Math.max(1, performer.performanceDurationMinutes || 1),
    // Convert empty URL fields to null to satisfy database constraints
    facebookUrl: cleanUrlField(performer.facebookUrl),
    twitterUrl: cleanUrlField(performer.twitterUrl),
    instagramUrl: cleanUrlField(performer.instagramUrl),
    youtubeUrl: cleanUrlField(performer.youtubeUrl),
    linkedinUrl: cleanUrlField(performer.linkedinUrl),
    tiktokUrl: cleanUrlField(performer.tiktokUrl),
    websiteUrl: cleanUrlField(performer.websiteUrl),
    portraitImageUrl: cleanUrlField(performer.portraitImageUrl),
    performanceImageUrl: cleanUrlField(performer.performanceImageUrl),
    galleryImageUrls: cleanUrlField(performer.galleryImageUrls),
  });

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-featured-performers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create event featured performer: ${errorText}`);
  }

  return await response.json();
}

export async function updateEventFeaturedPerformerServer(id: number, performer: Partial<EventFeaturedPerformersDTO>) {
  // Helper function to convert empty strings to null for URL fields
  const cleanUrlField = (value: string | undefined | null): string | null => {
    return (value && value.trim() !== '') ? value : null;
  };

  const payload = withTenantId({
    ...performer,
    id,
    // Convert empty URL fields to null to satisfy database constraints
    facebookUrl: performer.facebookUrl ? cleanUrlField(performer.facebookUrl) : undefined,
    twitterUrl: performer.twitterUrl ? cleanUrlField(performer.twitterUrl) : undefined,
    instagramUrl: performer.instagramUrl ? cleanUrlField(performer.instagramUrl) : undefined,
    youtubeUrl: performer.youtubeUrl ? cleanUrlField(performer.youtubeUrl) : undefined,
    linkedinUrl: performer.linkedinUrl ? cleanUrlField(performer.linkedinUrl) : undefined,
    tiktokUrl: performer.tiktokUrl ? cleanUrlField(performer.tiktokUrl) : undefined,
    websiteUrl: performer.websiteUrl ? cleanUrlField(performer.websiteUrl) : undefined,
    portraitImageUrl: performer.portraitImageUrl ? cleanUrlField(performer.portraitImageUrl) : undefined,
    performanceImageUrl: performer.performanceImageUrl ? cleanUrlField(performer.performanceImageUrl) : undefined,
    galleryImageUrls: performer.galleryImageUrls ? cleanUrlField(performer.galleryImageUrls) : undefined,
  });

  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-featured-performers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to update event featured performer: ${errorText}`);
  }

  return await response.json();
}

/**
 * Associate a performer with an event using the dedicated associate endpoint.
 * This is the proper way to associate a performer with an event and avoids Hibernate ID change errors.
 */
export async function associatePerformerWithEventServer(performerId: number, eventId: number) {
  const response = await fetchWithJwtRetry(
    `${API_BASE_URL}/api/event-featured-performers/${performerId}/associate/${eventId}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to associate performer with event: ${errorText}`);
  }

  return await response.json();
}

/**
 * Disassociate a performer from an event (set event_id to null) using the dedicated disassociate endpoint.
 */
export async function disassociatePerformerFromEventServer(performerId: number) {
  const response = await fetchWithJwtRetry(
    `${API_BASE_URL}/api/event-featured-performers/${performerId}/disassociate`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to disassociate performer from event: ${errorText}`);
  }

  return await response.json();
}

export async function deleteEventFeaturedPerformerServer(id: number) {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-featured-performers/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to delete event featured performer: ${errorText}`);
  }

  return true;
}

// Get available performers (not mapped to current event) with pagination and search
export async function fetchAvailablePerformersServer(eventId: number, page = 0, size = 20, searchTerm = '') {
  try {
    console.log('🔍 Fetching available performers for event ID:', eventId, { page, size, searchTerm });

    // Step 1: Get all performers assigned to the current event
    const assignedPerformers = await fetchEventFeaturedPerformersServer(eventId);
    const assignedPerformerIds = new Set((Array.isArray(assignedPerformers) ? assignedPerformers : [assignedPerformers]).map((performer: any) => performer.id).filter(Boolean));
    console.log('🔍 Performer IDs assigned to current event:', Array.from(assignedPerformerIds));

    // Step 2: Load candidates (server All-fields OR-merge when searching)
    let candidatePerformers: EventFeaturedPerformersDTO[] = [];
    try {
      if (searchTerm.trim()) {
        candidatePerformers = await searchPerformersServer(searchTerm.trim());
      } else {
        const params = new URLSearchParams();
        const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-featured-performers?${params.toString()}`, {
          cache: 'no-store',
        });
        if (response.ok) {
          candidatePerformers = readPerformerList(await response.json());
        } else {
          console.warn('⚠️ Failed to fetch all performers:', response.status, response.statusText);
        }
      }
      console.log('✅ Candidate performers:', candidatePerformers.length);
    } catch (error) {
      console.warn('⚠️ Error fetching performers:', error instanceof Error ? error.message : String(error));
    }

    // Step 3: Filter out performers that are assigned to the current event
    const availablePerformers = candidatePerformers.filter((performer: any) =>
      !assignedPerformerIds.has(performer.id)
    );

    console.log('🔍 Available performers (not assigned to current event):', availablePerformers.length);

    // Step 4: Paginate
    const paged = slicePage(availablePerformers, page, size);

    return {
      content: paged.data,
      totalElements: paged.totalCount,
      totalPages: Math.ceil(paged.totalCount / size),
      assignedCount: assignedPerformerIds.size,
      totalPerformers: candidatePerformers.length
    };
  } catch (error) {
    console.warn('❌ Error fetching available performers:', error);
    return { content: [], totalElements: 0, totalPages: 0, assignedCount: 0, totalPerformers: 0 };
  }
}

/**
 * Upload event-specific performer poster
 * Uses the generic /api/proxy/event-medias/upload endpoint with eventId, performerId, and eventMediaType
 */
export async function uploadEventPerformerPosterServer(
  eventId: number,
  performerId: number,
  file: UploadFileInput,
  title?: string,
  description?: string,
  tenantId?: string
): Promise<EventMediaDTO> {
  const formData = new FormData();
  appendUploadFile(formData, 'file', file);

  const params = new URLSearchParams();
  params.append('eventId', String(eventId));
  params.append('performerId', String(performerId));
  params.append('tenantId', await resolveAdminMutationTenantId(tenantId));
  params.append('isPublic', 'true');

  // Set eventMediaType to indicate this is a custom poster
  params.append('eventMediaType', 'EVENT_PERFORMER_POSTER');

  // Set storage type
  params.append('storageType', 'S3');

  // Set required flags
  params.append('eventFlyer', 'false');
  params.append('isEventManagementOfficialDocument', 'false');
  params.append('isHeroImage', 'false');
  params.append('isActiveHeroImage', 'false');
  params.append('isFeaturedImage', 'false');

  // Title and description
  if (title) {
    params.append('title', title);
  } else {
    params.append('title', `Custom Poster - Event ${eventId} - Performer ${performerId}`);
  }

  if (description) {
    params.append('description', description);
  } else {
    params.append('description', `Custom poster for event-performer combination`);
  }

  // Set startDisplayingFromDate to today's date (YYYY-MM-DD format) to satisfy NOT NULL constraint
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
  params.append('startDisplayingFromDate', today);

  const baseUrl = await getAdminProxyBaseUrl();
  const url = `${baseUrl}/api/proxy/event-medias/upload?${params.toString()}`;

  const response = await fetch(url, {
    method: 'POST',
    body: formData,
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to upload performer poster: ${errorText}`);
  }

  return await response.json();
}

/**
 * Fetch media for a specific event-performer combination
 */
export async function fetchEventPerformerMediaServer(
  eventId: number,
  performerId: number,
  _tenantId?: string
): Promise<EventMediaDTO[]> {
  const baseUrl = await getAdminProxyBaseUrl();
  const params = new URLSearchParams();

  // Use eventId.equals and performerId.equals query parameters (JHipster criteria syntax)
  params.append('eventId.equals', String(eventId));
  params.append('performerId.equals', String(performerId));

  // Sort by priority ranking (ascending - lower = higher priority)
  params.append('sort', 'priorityRanking,asc');

  const url = `${baseUrl}/api/proxy/event-medias?${params.toString()}`;

  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
  });

  if (!response.ok) {
    console.warn(`Failed to fetch event-performer media: ${response.status} ${response.statusText}`);
    return [];
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

/**
 * Update media priority ranking
 */
export async function updateMediaPriorityRankingServer(
  mediaId: number,
  priorityRanking: number
): Promise<EventMediaDTO> {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-medias/${mediaId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify({ priorityRanking }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to update media priority: ${errorText}`);
  }

  return await response.json();
}

/**
 * Delete event media
 */
export async function deleteEventMediaServer(mediaId: number): Promise<void> {
  const response = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-medias/${mediaId}`, {
    method: 'DELETE',
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to delete media: ${errorText}`);
  }
}