'use server';
import { appendAdminTenantFilter, resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { appendTenantIfPresent, effectiveTenantId, getApiBaseUrl, getDefaultPageSize } from '@/lib/env';
import { getAdminProxyBaseUrl } from '@/lib/adminProxyBaseUrl';
import type { EventMediaDTO } from '@/types';
import { withTenantId } from '@/lib/withTenantId';

const API_BASE_URL = getApiBaseUrl();

export async function fetchUserProfileServer(userId: string, tenantId?: string) {
  if (!userId) return null;
  const params = new URLSearchParams();
  await appendAdminTenantFilter(params, tenantId);
  const qs = params.toString();
  const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/user-profiles/by-user/${userId}${qs ? `?${qs}` : ''}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return await res.json();
}

export async function fetchMediaServer(eventId: string, tenantId?: string) {
  const params = new URLSearchParams();
  params.set('eventId.equals', eventId);
  params.set('isEventManagementOfficialDocument.equals', 'false');
  params.set('sort', 'updatedAt,desc');
  await appendAdminTenantFilter(params, tenantId);
  const url = `${API_BASE_URL}/api/event-medias?${params.toString()}`;
  const res = await fetchWithJwtRetry(url, { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [data];
}

export async function fetchMediaFilteredServer(
  eventId: string,
  page: number = 0,
  size: number = 10,
  searchTerm: string = '',
  eventFlyerOnly: boolean = false,
  filters: {
    isFeaturedVideo?: boolean;
    isHeroImage?: boolean;
    isActiveHeroImage?: boolean;
    isHomePageHeroImage?: boolean;
    isFeaturedEventImage?: boolean;
    isLiveEventImage?: boolean;
    isAgendaFlyer?: boolean;
  } = {},
  tenantId?: string,
  searchField: 'all' | 'title' = 'all'
) {
  const params = new URLSearchParams({
    'eventId.equals': eventId,
    'isEventManagementOfficialDocument.equals': 'false',
    sort: 'updatedAt,desc',
    page: page.toString(),
    size: String(size ?? getDefaultPageSize()),
  });
  await appendAdminTenantFilter(params, tenantId);

  if (searchTerm.trim()) {
    if (searchField === 'title') {
      params.append('title.contains', searchTerm.trim());
    } else {
      params.append('search.contains', searchTerm.trim());
    }
  }

  if (eventFlyerOnly) {
    params.append('eventFlyer.equals', 'true');
  }

  // Add boolean field filters
  if (filters.isFeaturedVideo !== undefined) {
    params.append('isFeaturedVideo.equals', String(filters.isFeaturedVideo));
  }
  if (filters.isHeroImage !== undefined) {
    params.append('isHeroImage.equals', String(filters.isHeroImage));
  }
  if (filters.isActiveHeroImage !== undefined) {
    params.append('isActiveHeroImage.equals', String(filters.isActiveHeroImage));
  }
  if (filters.isHomePageHeroImage !== undefined) {
    params.append('isHomePageHeroImage.equals', String(filters.isHomePageHeroImage));
  }
  if (filters.isFeaturedEventImage !== undefined) {
    params.append('isFeaturedEventImage.equals', String(filters.isFeaturedEventImage));
  }
  if (filters.isLiveEventImage !== undefined) {
    params.append('isLiveEventImage.equals', String(filters.isLiveEventImage));
  }
  if (filters.isAgendaFlyer !== undefined) {
    params.append('isAgendaFlyer.equals', String(filters.isAgendaFlyer));
  }

  const url = `${API_BASE_URL}/api/event-medias?${params.toString()}`;

  const response = await fetchWithJwtRetry(url, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!response.ok) {
    console.error(`Failed to fetch media for event ${eventId}: ${response.statusText}`);
    return { data: [], totalCount: 0 };
  }

  const totalCount = parseInt(response.headers.get('X-Total-Count') || '0', 10);
  const data = await response.json();

  return {
    data: Array.isArray(data) ? data : [],
    totalCount,
  };
}

export async function fetchOfficialDocsServer(eventId: string, tenantId?: string) {
  const params = new URLSearchParams();
  params.set('eventId.equals', eventId);
  params.set('isEventManagementOfficialDocument.equals', 'true');
  params.set('sort', 'updatedAt,desc');
  await appendAdminTenantFilter(params, tenantId);
  const url = `${API_BASE_URL}/api/event-medias?${params.toString()}`;
  const res = await fetchWithJwtRetry(url, { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [data];
}

export async function fetchAgendaFlyerServer(eventId: string | number, tenantId?: string): Promise<EventMediaDTO | null> {
  const params = new URLSearchParams();
  params.set('eventId.equals', String(eventId));
  params.set('isAgendaFlyer.equals', 'true');
  params.set('size', '1');
  await appendAdminTenantFilter(params, tenantId);
  const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-medias?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = await res.json();
  const list = Array.isArray(data) ? data : data ? [data] : [];
  return (list[0] as EventMediaDTO) || null;
}

export interface MediaUploadParams {
  title: string; // Required parameter
  description: string;
  eventMediaType?: string; // Optional in new schema
  storageType?: string; // Optional in new schema
  fileUrl?: string; // Optional in new schema
  eventFlyer: boolean;
  isAgendaFlyer?: boolean;
  isEventManagementOfficialDocument: boolean;
  isHeroImage: boolean;
  isActiveHeroImage: boolean;
  isPublic: boolean;
  altText?: string; // Optional in new schema
  displayOrder?: number; // Optional in new schema
  userProfileId?: number | null; // Optional in new schema
  files: File[];
  isTeamMemberProfileImage?: boolean; // Add optional parameter for team member profile images
  startDisplayingFromDate: string; // Required parameter - date when media should start being displayed
  tenantId?: string; // Optional tenant scope for all-tenants admin
}

export async function uploadMedia(eventId: number, {
  title,
  description,
  eventMediaType,
  storageType,
  fileUrl,
  eventFlyer,
  isAgendaFlyer = false,
  isEventManagementOfficialDocument,
  isHeroImage,
  isActiveHeroImage,
  isPublic,
  altText,
  displayOrder,
  userProfileId,
  files,
  isTeamMemberProfileImage = false, // Default to false for regular event media
  startDisplayingFromDate,
  tenantId,
}: MediaUploadParams) {
  // Validate required fields
  if (!title || title.trim() === '') {
    throw new Error('Title is required');
  }

  if (!startDisplayingFromDate || startDisplayingFromDate.trim() === '') {
    throw new Error('Start Displaying From date is required');
  }

  if (!files || files.length === 0) {
    throw new Error('At least one file is required');
  }

  const formData = new FormData();

  // Append each file with the 'files' parameter (plural as expected by backend)
  files.forEach(file => {
    formData.append('files', file);
  });

  // Append other parameters as form data (not query params)
  formData.append('eventId', String(eventId));
  formData.append('eventFlyer', String(eventFlyer));
  formData.append('isAgendaFlyer', String(Boolean(isAgendaFlyer)));
  formData.append('isEventManagementOfficialDocument', String(isEventManagementOfficialDocument));
  formData.append('isHeroImage', String(isHeroImage));
  formData.append('isActiveHeroImage', String(isActiveHeroImage));
  formData.append('isPublic', String(isPublic));
  formData.append('isTeamMemberProfileImage', String(isTeamMemberProfileImage));
  const tid = await resolveAdminMutationTenantId(tenantId);
  if (tid != null) formData.append('tenantId', tid);

  // Append title and description for each file (backend expects arrays)
  files.forEach(() => {
    formData.append('titles', title);
    formData.append('descriptions', description || '');
  });

  if (userProfileId) {
    formData.append('upLoadedById', String(userProfileId));
  }

  if (altText) {
    formData.append('altText', altText);
  }

  if (displayOrder !== undefined) {
    formData.append('displayOrder', String(displayOrder));
  }

  // Append startDisplayingFromDate (required field)
  formData.append('startDisplayingFromDate', startDisplayingFromDate);

  // Use the proxy endpoint (not direct backend call)
  const base = await getAdminProxyBaseUrl();
  const url = `${base}/api/proxy/event-medias/upload-multiple`;

  const res = await fetch(url, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(err);
  }

  return await res.json();
}

export async function deleteMediaServer(mediaId: number | string, tenantId?: string) {
  const params = new URLSearchParams();
  await appendAdminTenantFilter(params, tenantId);
  const qs = params.toString();
  const url = `${API_BASE_URL}/api/event-medias/${mediaId}${qs ? `?${qs}` : ''}`;
  const res = await fetchWithJwtRetry(url, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err);
  }
  return true;
}

/**
 * When media M is set as Home Page Hero and/or Hero, clear those same flags on
 * other media for the same event so public pickers (first matching row) stay correct.
 */
export async function clearSiblingHeroFlagsServer(options: {
  eventId: number | string;
  keepMediaId: number | string;
  clearHomePageHero?: boolean;
  clearHero?: boolean;
  tenantId?: string;
}): Promise<void> {
  const { eventId, keepMediaId, clearHomePageHero, clearHero, tenantId } = options;
  if (!clearHomePageHero && !clearHero) return;

  const keepId = Number(keepMediaId);
  const params = new URLSearchParams({
    'eventId.equals': String(eventId),
    size: '200',
    sort: 'id,asc',
  });
  await appendAdminTenantFilter(params, tenantId);

  const listUrl = `${API_BASE_URL}/api/event-medias?${params.toString()}`;
  const listRes = await fetchWithJwtRetry(listUrl, { cache: 'no-store' });
  if (!listRes.ok) {
    console.warn('[clearSiblingHeroFlagsServer] Failed to list sibling media:', listRes.status);
    return;
  }

  const data = await listRes.json();
  const siblings: EventMediaDTO[] = Array.isArray(data) ? data : [];

  for (const sibling of siblings) {
    if (sibling.id == null || Number(sibling.id) === keepId) continue;

    const patch: Partial<EventMediaDTO> & { id: number; updatedAt: string } = {
      id: Number(sibling.id),
      updatedAt: new Date().toISOString(),
    };
    let needsPatch = false;

    if (clearHomePageHero && sibling.isHomePageHeroImage) {
      patch.isHomePageHeroImage = false;
      needsPatch = true;
    }
    if (clearHero && (sibling.isHeroImage || sibling.isActiveHeroImage)) {
      if (sibling.isHeroImage) patch.isHeroImage = false;
      if (sibling.isActiveHeroImage) patch.isActiveHeroImage = false;
      needsPatch = true;
    }

    if (!needsPatch) continue;

    const patchPayload = withTenantId({
      ...patch,
      eventMediaType: sibling.eventMediaType || 'gallery',
      storageType: sibling.storageType || 's3',
      createdAt: sibling.createdAt || new Date().toISOString(),
    });

    const patchRes = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-medias/${sibling.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: JSON.stringify(patchPayload),
    });
    if (!patchRes.ok) {
      console.warn(
        `[clearSiblingHeroFlagsServer] Failed to clear flags on media ${sibling.id}:`,
        await patchRes.text()
      );
    }
  }
}

export async function editMediaServer(mediaId: number | string, payload: Partial<EventMediaDTO>) {
  try {
    console.log('Starting direct-to-backend editMediaServer with payload:', payload);

    const url = `${API_BASE_URL}/api/event-medias/${mediaId}`;

    // Clean and prepare the payload according to rules - include all required fields
    const cleanedPayload = withTenantId({
      ...payload,
      id: Number(mediaId),
      // Include required fields that backend expects
      eventMediaType: payload.eventMediaType || 'gallery', // Default to gallery if not provided
      storageType: payload.storageType || 's3', // Default to s3 if not provided
      createdAt: payload.createdAt || new Date().toISOString(), // Use existing or current time
      updatedAt: new Date().toISOString(),
    });

    console.log(`Sending PATCH request directly to backend: ${url}`);

    const response = await fetchWithJwtRetry(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/merge-patch+json', // Use correct content type for PATCH
      },
      body: JSON.stringify(cleanedPayload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Direct backend media update failed:', errorText);
      throw new Error(errorText || 'Failed to update media');
    }

    const result = await response.json();
    console.log('Media update successful:', result);

    // Exclusive Home Page Hero / Hero: only one media per event should hold these flags
    const eventId = result?.eventId ?? payload.eventId;
    const clearHomePageHero = Boolean(result?.isHomePageHeroImage);
    const clearHero = Boolean(result?.isHeroImage);
    if (eventId != null && (clearHomePageHero || clearHero)) {
      await clearSiblingHeroFlagsServer({
        eventId,
        keepMediaId: mediaId,
        clearHomePageHero,
        clearHero,
        tenantId: typeof payload.tenantId === 'string' ? payload.tenantId : undefined,
      });
    }

    return result;
  } catch (error) {
    console.error('Error in editMediaServer:', error);
    throw error;
  }
}

// Keep the server action for backward compatibility, but it should not be used for file uploads
export async function uploadMediaServer(params: {
  eventId: string;
  files: File[];
  title: string;
  description: string;
  eventFlyer: boolean;
  isAgendaFlyer?: boolean;
  isEventManagementOfficialDocument: boolean;
  isHeroImage: boolean;
  isActiveHeroImage: boolean;
  isPublic: boolean;
  altText: string;
  displayOrder?: number;
  userProfileId?: number | null;
  isTeamMemberProfileImage?: boolean; // Add optional parameter for team member profile images
  startDisplayingFromDate: string; // Required parameter - date when media should start being displayed
}) {
  const { eventId, files, ...rest } = params;

  // Assuming a single file upload for simplicity of infering type,
  // the backend seems to handle multiple files.
  // A more robust solution might be needed if multiple file types are uploaded at once.
  const eventMediaType = files.length > 0 ? inferEventMediaType(files[0]) : 'other';

  const uploadParams: MediaUploadParams = {
    ...rest,
    files,
    eventMediaType: eventMediaType || 'gallery', // Default to gallery if not specified
    storageType: 's3', // Default storage type
    fileUrl: '', // This seems to be handled by the backend
    isTeamMemberProfileImage: params.isTeamMemberProfileImage || false, // Pass through the parameter
  };

  return await uploadMedia(Number(eventId), uploadParams);
}

function inferEventMediaType(file: File): string {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (!ext) return 'other';
  if (["jpg", "jpeg", "png", "gif", "bmp", "webp"].includes(ext)) return "gallery";
  if (["mp4", "mov", "avi", "webm", "mkv"].includes(ext)) return "video";
  if (["pdf"].includes(ext)) return "document";
  if (["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext)) return "document";
  if (["svg"].includes(ext)) return "image";
  return "other";
}

export async function fetchEventDetailsByIdServer(eventId: number, tenantId?: string) {
  if (!eventId) return null;
  const params = new URLSearchParams();
  await appendAdminTenantFilter(params, tenantId);
  const qs = params.toString();
  const res = await fetchWithJwtRetry(`${API_BASE_URL}/api/event-details/${eventId}${qs ? `?${qs}` : ''}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    console.error(`Failed to fetch event details for event ${eventId}: ${res.statusText}`);
    return null;
  }
  return await res.json();
}

// Add upload and delete actions as needed