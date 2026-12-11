export interface AccessRoleDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  description?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
  grantsAdmin?: boolean | null;
  platformSuper?: boolean | null;
  locationScope?: 'ALL' | 'ASSIGNED' | 'NONE' | string | null;
}

export interface RetailerTypeDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  hint?: string | null;
  description?: string | null;
  moduleKey?: string | null;
  siteTypeCode?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}

export interface DomainOwnershipCatalogDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  hint?: string | null;
  description?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}

export interface SubscriptionPlanCatalogDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  hint?: string | null;
  description?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}

export interface SiteTypeCatalogDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  hint?: string | null;
  description?: string | null;
  moduleKey?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}

export interface RetailerSizeBandDTO {
  id?: number | null;
  tenantId?: string | null;
  retailerTypeCode: string;
  code: string;
  label: string;
  description?: string | null;
  minLocations?: number | null;
  maxLocations?: number | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}

export interface RecommendationCategoryDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  description?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}

/** profile_pack catalog row: the kind of person a personal profile site is for (ATHLETE, PHOTOGRAPHER, ...). */
export interface ProfilePackCatalogDTO {
  id?: number | null;
  tenantId?: string | null;
  code: string;
  label: string;
  hint?: string | null;
  description?: string | null;
  siteTypeCode?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
}
