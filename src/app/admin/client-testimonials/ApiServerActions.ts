'use server';

import { appendUploadFile, type UploadFileInput } from '@/lib/media/stagedUploadField';
import { appendAdminTenantFilter, headersForAdminTenantScope, resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import type { TenantClientTestimonialDTO } from '@/types';
import { buildClientTestimonialSearchText } from '@/lib/search/buildSearchText';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';

export type TenantClientTestimonialListFilters = {
  search?: string;
  serviceFocus?: string;
  isActive?: boolean | null;
  isFeatured?: boolean | null;
};

const SEARCH_FIELDS = ['searchText.contains', 'clientName.contains', 'companyName.contains', 'quote.contains'];
const SEARCH_PAGE_SIZE = 200;
const API_BASE = '/api/tenant-client-testimonials';

function readList(data: unknown): TenantClientTestimonialDTO[] {
  if (data && typeof data === 'object' && '_embedded' in data) {
    const embedded = (data as {
      _embedded?: { tenantClientTestimonials?: TenantClientTestimonialDTO[] };
    })._embedded;
    if (Array.isArray(embedded?.tenantClientTestimonials)) {
      return embedded.tenantClientTestimonials;
    }
  }
  if (Array.isArray(data)) return data as TenantClientTestimonialDTO[];
  if (data && typeof data === 'object') return [data as TenantClientTestimonialDTO];
  return [];
}

async function requestList(params: URLSearchParams, tenantId?: string) {
  await appendAdminTenantFilter(params, tenantId);
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch client testimonials: ${response.statusText}`);
  }
  const totalCountHeader = response.headers.get('x-total-count');
  const parsedHeaderTotalCount =
    totalCountHeader && !Number.isNaN(Number(totalCountHeader)) ? Number(totalCountHeader) : null;
  const data = await response.json();
  const items = readList(data);
  const totalCount =
    parsedHeaderTotalCount ??
    Number((data as { page?: { totalElements?: number } })?.page?.totalElements ?? items.length);
  return { data: items, totalCount };
}

function criteriaParams(filters?: TenantClientTestimonialListFilters) {
  const params = new URLSearchParams();
  params.append('sort', 'priorityRanking,asc');
  if (filters?.serviceFocus) params.append('serviceFocus.equals', filters.serviceFocus);
  if (filters?.isActive === true) params.append('isActive.equals', 'true');
  if (filters?.isActive === false) params.append('isActive.equals', 'false');
  if (filters?.isFeatured === true) params.append('isFeatured.equals', 'true');
  if (filters?.isFeatured === false) params.append('isFeatured.equals', 'false');
  return params;
}

export async function fetchTenantClientTestimonialsServer(
  page: number = 0,
  pageSize: number = 10,
  tenantId?: string,
  filters?: TenantClientTestimonialListFilters,
) {
  const search = filters?.search?.trim() || '';
  if (!search) {
    const params = criteriaParams(filters);
    params.append('page', String(page));
    params.append('size', String(pageSize));
    return requestList(params, tenantId);
  }

  const variants = searchQueryVariants(search);
  const settled = await Promise.allSettled(
    variants.flatMap((variant) =>
      SEARCH_FIELDS.map((field) => {
        const params = criteriaParams(filters);
        params.append('page', '0');
        params.append('size', String(SEARCH_PAGE_SIZE));
        params.append(field, variant);
        return requestList(params, tenantId);
      }),
    ),
  );
  const groups = settled
    .filter(
      (result): result is PromiseFulfilledResult<{ data: TenantClientTestimonialDTO[]; totalCount: number }> =>
        result.status === 'fulfilled',
    )
    .map((result) => result.value.data);
  if (groups.length === 0) {
    const rejected = settled.find((result) => result.status === 'rejected') as PromiseRejectedResult | undefined;
    throw rejected?.reason ?? new Error('Failed to search client testimonials');
  }
  return slicePage(mergeById(groups), page, pageSize);
}

export async function fetchTenantClientTestimonialServer(id: number) {
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/${id}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Failed to fetch client testimonial: ${response.statusText}`);
  return (await response.json()) as TenantClientTestimonialDTO;
}

export async function createTenantClientTestimonialServer(
  item: Omit<TenantClientTestimonialDTO, 'id' | 'createdAt' | 'updatedAt'>,
  tenantId?: string,
) {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const searchText =
    item.searchText ??
    buildClientTestimonialSearchText({
      clientName: item.clientName,
      clientRoleTitle: item.clientRoleTitle,
      companyName: item.companyName,
      quote: item.quote,
      storyBody: item.storyBody,
      serviceFocus: item.serviceFocus,
    });
  const payload: Record<string, unknown> = stampCreateTimestamps({ ...item, searchText });
  if (tid != null) payload.tenantId = tid;

  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Failed to create client testimonial: ${await response.text()}`);
  return (await response.json()) as TenantClientTestimonialDTO;
}

export async function updateTenantClientTestimonialServer(
  id: number,
  item: Partial<TenantClientTestimonialDTO>,
  tenantId?: string,
) {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const touchesSearch =
    item.clientName !== undefined ||
    item.clientRoleTitle !== undefined ||
    item.companyName !== undefined ||
    item.quote !== undefined ||
    item.storyBody !== undefined ||
    item.serviceFocus !== undefined ||
    item.searchText !== undefined;

  let searchText = item.searchText;
  if (touchesSearch && searchText === undefined) {
    const existing = await fetchTenantClientTestimonialServer(id);
    searchText = buildClientTestimonialSearchText({
      clientName: item.clientName ?? existing?.clientName,
      clientRoleTitle: item.clientRoleTitle ?? existing?.clientRoleTitle,
      companyName: item.companyName ?? existing?.companyName,
      quote: item.quote ?? existing?.quote,
      storyBody: item.storyBody ?? existing?.storyBody,
      serviceFocus: item.serviceFocus ?? existing?.serviceFocus,
    });
  }

  const payload: Record<string, unknown> = {
    ...item,
    id,
    ...(searchText !== undefined ? { searchText } : {}),
  };
  if (tid != null) payload.tenantId = tid;

  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Failed to update client testimonial: ${await response.text()}`);
  return (await response.json()) as TenantClientTestimonialDTO;
}

export async function deleteTenantClientTestimonialServer(id: number) {
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/${id}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Failed to delete client testimonial: ${response.statusText}`);
  return true;
}

async function uploadImage(
  testimonialId: number,
  file: UploadFileInput,
  imageKind: 'photo' | 'banner',
  tenantId?: string,
): Promise<TenantClientTestimonialDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const scopeHeaders = await headersForAdminTenantScope(tenantId);
  const headers: Record<string, string> = { ...scopeHeaders, 'X-Tenant-ID': tid };
  delete headers['Content-Type'];
  delete headers['content-type'];

  const formData = new FormData();
  appendUploadFile(formData, 'file', file);
  formData.append('id', String(testimonialId));
  if (tid) formData.append('tenantId', tid);

  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/upload/${imageKind}`, {
    method: 'POST',
    body: formData,
    headers,
    timeout: 180000,
  });
  if (!response.ok) {
    throw new Error((await response.text()) || `Failed to upload testimonial ${imageKind}: ${response.status}`);
  }
  return (await response.json()) as TenantClientTestimonialDTO;
}

export async function uploadTenantClientTestimonialPhotoServer(
  id: number,
  file: UploadFileInput,
  tenantId?: string,
) {
  return uploadImage(id, file, 'photo', tenantId);
}

export async function uploadTenantClientTestimonialBannerServer(
  id: number,
  file: UploadFileInput,
  tenantId?: string,
) {
  return uploadImage(id, file, 'banner', tenantId);
}
