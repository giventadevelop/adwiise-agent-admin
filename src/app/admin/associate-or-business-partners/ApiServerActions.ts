'use server';

import { appendUploadFile, isStagedFileRef, type UploadFileInput } from '@/lib/media/stagedUploadField';
import { appendAdminTenantFilter, headersForAdminTenantScope, resolveAdminMutationTenantId } from '@/app/admin/adminAccessServer';
import { stampCreateTimestamps } from '@/lib/api/createTimestamps';
import { fetchWithJwtRetry } from '@/lib/proxyHandler';
import { getApiBaseUrl } from '@/lib/env';
import type { TenantAssociateOrBusinessPartnerDTO } from '@/types';
import { buildAssociateOrBusinessPartnerSearchText } from '@/lib/search/buildSearchText';
import { mergeById, searchQueryVariants, slicePage } from '@/lib/admin/mergeContainsResults';

export type TenantAssociateOrBusinessPartnerListFilters = {
  search?: string;
  associateOrBusinessPartnerType?: string;
  isActive?: boolean | null;
};

const ASSOCIATE_SEARCH_FIELDS = [
  'searchText.contains',
  'name.contains',
  'companyName.contains',
  'contactEmail.contains',
];
const ASSOCIATE_SEARCH_PAGE_SIZE = 200;

const API_BASE = '/api/tenant-associate-or-business-partners';

function readAssociateList(data: unknown): TenantAssociateOrBusinessPartnerDTO[] {
  if (data && typeof data === 'object' && '_embedded' in data) {
    const embedded = (data as {
      _embedded?: { tenantAssociateOrBusinessPartners?: TenantAssociateOrBusinessPartnerDTO[] };
    })._embedded;
    if (Array.isArray(embedded?.tenantAssociateOrBusinessPartners)) {
      return embedded.tenantAssociateOrBusinessPartners;
    }
  }
  if (Array.isArray(data)) return data as TenantAssociateOrBusinessPartnerDTO[];
  if (data && typeof data === 'object') return [data as TenantAssociateOrBusinessPartnerDTO];
  return [];
}

async function requestAssociates(params: URLSearchParams, tenantId?: string) {
  await appendAdminTenantFilter(params, tenantId);
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch associates or business partners: ${response.statusText}`);
  }
  const totalCountHeader = response.headers.get('x-total-count');
  const parsedHeaderTotalCount =
    totalCountHeader && !Number.isNaN(Number(totalCountHeader))
      ? Number(totalCountHeader)
      : null;
  const data = await response.json();
  const associates = readAssociateList(data);
  const totalCount =
    parsedHeaderTotalCount ??
    Number((data as { page?: { totalElements?: number } })?.page?.totalElements ?? associates.length);
  return { data: associates, totalCount };
}

function associateCriteriaParams(filters?: TenantAssociateOrBusinessPartnerListFilters) {
  const params = new URLSearchParams();
  params.append('sort', 'priorityRanking,asc');
  if (filters?.associateOrBusinessPartnerType) {
    params.append('associateOrBusinessPartnerType.equals', filters.associateOrBusinessPartnerType);
  }
  if (filters?.isActive === true) params.append('isActive.equals', 'true');
  if (filters?.isActive === false) params.append('isActive.equals', 'false');
  return params;
}

export async function fetchTenantAssociateOrBusinessPartnersServer(
  page: number = 0,
  pageSize: number = 10,
  tenantId?: string,
  filters?: TenantAssociateOrBusinessPartnerListFilters,
) {
  const search = filters?.search?.trim() || '';
  if (!search) {
    const params = associateCriteriaParams(filters);
    params.append('page', String(page));
    params.append('size', String(pageSize));
    return requestAssociates(params, tenantId);
  }

  const variants = searchQueryVariants(search);
  const settled = await Promise.allSettled(
    variants.flatMap((variant) =>
      ASSOCIATE_SEARCH_FIELDS.map((field) => {
        const params = associateCriteriaParams(filters);
        params.append('page', '0');
        params.append('size', String(ASSOCIATE_SEARCH_PAGE_SIZE));
        params.append(field, variant);
        return requestAssociates(params, tenantId);
      }),
    ),
  );
  const groups = settled
    .filter(
      (
        result,
      ): result is PromiseFulfilledResult<{
        data: TenantAssociateOrBusinessPartnerDTO[];
        totalCount: number;
      }> => result.status === 'fulfilled',
    )
    .map((result) => result.value.data);
  if (groups.length === 0) {
    const rejected = settled.find((result) => result.status === 'rejected') as
      | PromiseRejectedResult
      | undefined;
    throw rejected?.reason ?? new Error('Failed to search associates or business partners');
  }
  return slicePage(mergeById(groups), page, pageSize);
}

export async function fetchTenantAssociateOrBusinessPartnerServer(id: number) {
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/${id}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch associate or business partner: ${response.statusText}`);
  }
  return (await response.json()) as TenantAssociateOrBusinessPartnerDTO;
}

export async function createTenantAssociateOrBusinessPartnerServer(
  associate: Omit<TenantAssociateOrBusinessPartnerDTO, 'id' | 'createdAt' | 'updatedAt'>,
  tenantId?: string,
) {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const searchText =
    associate.searchText ??
    buildAssociateOrBusinessPartnerSearchText({
      name: associate.name,
      companyName: associate.companyName,
      tagline: associate.tagline,
      description: associate.description,
      associateOrBusinessPartnerType: associate.associateOrBusinessPartnerType,
    });
  const payload: Record<string, unknown> = stampCreateTimestamps({
    ...associate,
    searchText,
    tiktokUrl: associate.tiktokUrl?.trim() ? associate.tiktokUrl.trim() : null,
  });
  if (tid != null) payload.tenantId = tid;

  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Failed to create associate or business partner: ${await response.text()}`);
  }
  return (await response.json()) as TenantAssociateOrBusinessPartnerDTO;
}

export async function updateTenantAssociateOrBusinessPartnerServer(
  id: number,
  associate: Partial<TenantAssociateOrBusinessPartnerDTO>,
  tenantId?: string,
) {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const touchesSearchFields =
    associate.name !== undefined ||
    associate.companyName !== undefined ||
    associate.tagline !== undefined ||
    associate.description !== undefined ||
    associate.associateOrBusinessPartnerType !== undefined ||
    associate.searchText !== undefined;

  let searchText = associate.searchText;
  if (touchesSearchFields && searchText === undefined) {
    const existing = await fetchTenantAssociateOrBusinessPartnerServer(id);
    searchText = buildAssociateOrBusinessPartnerSearchText({
      name: associate.name ?? existing?.name,
      companyName: associate.companyName ?? existing?.companyName,
      tagline: associate.tagline ?? existing?.tagline,
      description: associate.description ?? existing?.description,
      associateOrBusinessPartnerType:
        associate.associateOrBusinessPartnerType ?? existing?.associateOrBusinessPartnerType,
    });
  }

  const payload: Record<string, unknown> = {
    ...associate,
    id,
    ...(searchText !== undefined ? { searchText } : {}),
    ...(associate.tiktokUrl !== undefined
      ? { tiktokUrl: associate.tiktokUrl?.trim() ? associate.tiktokUrl.trim() : null }
      : {}),
  };
  if (tid != null) payload.tenantId = tid;

  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/merge-patch+json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Failed to update associate or business partner: ${await response.text()}`);
  }
  return (await response.json()) as TenantAssociateOrBusinessPartnerDTO;
}

export async function deleteTenantAssociateOrBusinessPartnerServer(id: number) {
  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`Failed to delete associate or business partner: ${response.statusText}`);
  }
  return true;
}

async function uploadTenantAssociateOrBusinessPartnerImageServer(
  associateId: number,
  file: UploadFileInput,
  imageKind: 'logo' | 'banner' | 'hero',
  tenantId?: string,
): Promise<TenantAssociateOrBusinessPartnerDTO> {
  const tid = await resolveAdminMutationTenantId(tenantId);
  const scopeHeaders = await headersForAdminTenantScope(tenantId);
  const headers: Record<string, string> = { ...scopeHeaders, 'X-Tenant-ID': tid };
  delete headers['Content-Type'];
  delete headers['content-type'];

  const formData = new FormData();
  appendUploadFile(formData, 'file', file);
  formData.append('id', String(associateId));
  if (tid) formData.append('tenantId', tid);

  const response = await fetchWithJwtRetry(`${getApiBaseUrl()}${API_BASE}/upload/${imageKind}`, {
    method: 'POST',
    body: formData,
    headers,
    timeout: 180000,
  });
  if (!response.ok) {
    throw new Error(
      (await response.text()) ||
        `Failed to upload associate or business partner ${imageKind}: ${response.status}`,
    );
  }
  return (await response.json()) as TenantAssociateOrBusinessPartnerDTO;
}

export async function uploadTenantAssociateOrBusinessPartnerLogoServer(
  associateId: number,
  file: UploadFileInput,
  tenantId?: string,
): Promise<TenantAssociateOrBusinessPartnerDTO> {
  return uploadTenantAssociateOrBusinessPartnerImageServer(associateId, file, 'logo', tenantId);
}

export async function uploadTenantAssociateOrBusinessPartnerBannerServer(
  associateId: number,
  file: UploadFileInput,
  tenantId?: string,
): Promise<TenantAssociateOrBusinessPartnerDTO> {
  return uploadTenantAssociateOrBusinessPartnerImageServer(associateId, file, 'banner', tenantId);
}

export async function uploadTenantAssociateOrBusinessPartnerHeroServer(
  associateId: number,
  file: UploadFileInput,
  tenantId?: string,
): Promise<TenantAssociateOrBusinessPartnerDTO> {
  return uploadTenantAssociateOrBusinessPartnerImageServer(associateId, file, 'hero', tenantId);
}