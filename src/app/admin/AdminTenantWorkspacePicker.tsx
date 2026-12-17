'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { loadAdminWorkspaceTenants } from '@/app/admin/adminSessionActions';
import { searchWorkspaceOrganizationsServer } from '@/app/admin/tenant-management/organizations/organizationSelectServerActions';
import { ADMIN_SESSION_ALL_TENANTS, type AdminWorkspaceTenant } from '@/lib/adminSessionTenant';
import {
  selectAdminSessionTenantClient,
  syncAdminSessionFromUrlTenant,
} from '@/lib/adminSessionTenantClient';
import type { TenantOrganizationDTO, TenantWebsiteSummaryDTO } from '@/app/admin/tenant-management/types';
import { websiteTenantIdsOf } from '@/app/admin/tenant-management/organizations/websiteTenantIds';

const CARD_COLORS = [
  { card: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800', icon: 'bg-indigo-100', iconText: 'text-indigo-500', ring: 'ring-indigo-400' },
  { card: 'bg-teal-50 hover:bg-teal-100 text-teal-800', icon: 'bg-teal-100', iconText: 'text-teal-500', ring: 'ring-teal-400' },
  { card: 'bg-violet-50 hover:bg-violet-100 text-violet-800', icon: 'bg-violet-100', iconText: 'text-violet-500', ring: 'ring-violet-400' },
  { card: 'bg-amber-50 hover:bg-amber-100 text-amber-800', icon: 'bg-amber-100', iconText: 'text-amber-500', ring: 'ring-amber-400' },
  { card: 'bg-rose-50 hover:bg-rose-100 text-rose-800', icon: 'bg-rose-100', iconText: 'text-rose-500', ring: 'ring-rose-400' },
  { card: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-800', icon: 'bg-cyan-100', iconText: 'text-cyan-500', ring: 'ring-cyan-400' },
  { card: 'bg-lime-50 hover:bg-lime-100 text-lime-800', icon: 'bg-lime-100', iconText: 'text-lime-500', ring: 'ring-lime-400' },
  { card: 'bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-800', icon: 'bg-fuchsia-100', iconText: 'text-fuchsia-500', ring: 'ring-fuchsia-400' },
] as const;

const SEARCH_DEBOUNCE_MS = 280;
const PAGE_SIZE = 8;
const TENANT_ID_PAGE_SIZE = 8;
/** Dropdown suggestions; more matches are reached with Enter. */
const SUGGESTION_LIMIT = 20;
/** Cards per page when Enter opens the full server-side results. */
const RESULTS_PAGE_SIZE = 12;
const SITE_TYPE_OPTIONS = [
  'EVENT_ORG',
  'SPORTS_TEAM',
  'MUSIC_BAND',
  'CHURCH_ORG',
  'PERSONAL_PROFILE',
  'HYBRID',
  'RETAIL',
  'SCHOOL',
] as const;

type StatusFilter = '' | 'active' | 'inactive' | 'suspended';
type TenantIdFilter = '' | 'has' | 'none';

/** Normalizes a search string so pasted URLs (https://example.com/) match stored hostnames. */
function normalizeSearchQuery(raw: string): string {
  let q = raw.trim().toLowerCase();
  if (q.startsWith('https://')) q = q.slice('https://'.length);
  else if (q.startsWith('http://')) q = q.slice('http://'.length);
  while (q.endsWith('/')) q = q.slice(0, -1);
  return q;
}

/** Splits text so the first case-insensitive match of the query can be highlighted. */
function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = normalizeSearchQuery(query);
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded bg-yellow-200 px-0.5 text-inherit">{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}

type OrganizationSite = {
  tenantId: string;
  hostname?: string;
  domain?: string;
  domains: string[];
  displayName?: string;
  enabled?: boolean;
};

function siteMatchesQuery(site: OrganizationSite, normalizedQuery: string): boolean {
  if (!normalizedQuery) return false;
  return (
    site.tenantId.toLowerCase().includes(normalizedQuery) ||
    (site.hostname?.toLowerCase().includes(normalizedQuery) ?? false) ||
    (site.domain?.toLowerCase().includes(normalizedQuery) ?? false) ||
    site.domains.some((d) => d.toLowerCase().includes(normalizedQuery)) ||
    (site.displayName?.toLowerCase().includes(normalizedQuery) ?? false)
  );
}

function buildSitesFromOrg(tenantIds: string[], websiteSites?: TenantWebsiteSummaryDTO[]): OrganizationSite[] {
  const grouped = new Map<string, TenantWebsiteSummaryDTO[]>();
  for (const s of websiteSites ?? []) {
    const tid = s.tenantId?.trim();
    if (!tid) continue;
    const list = grouped.get(tid);
    if (list) list.push(s);
    else grouped.set(tid, [s]);
  }
  return tenantIds.map((tenantId) => {
    const rows = grouped.get(tenantId) ?? [];
    const primary = rows.find((r) => r.enabled !== false) ?? rows[0];
    const domainSet = new Set<string>();
    for (const r of rows) {
      if (r.hostname?.trim()) domainSet.add(r.hostname.trim());
      if (r.domain?.trim()) domainSet.add(r.domain.trim());
    }
    return {
      tenantId,
      hostname: primary?.hostname?.trim() || undefined,
      domain: primary?.domain?.trim() || undefined,
      domains: Array.from(domainSet),
      displayName: primary?.displayName?.trim() || undefined,
      enabled: primary ? primary.enabled !== false : undefined,
    };
  });
}

function mergeSites(existing: OrganizationSite[], incoming: OrganizationSite[], tenantIds: string[]): OrganizationSite[] {
  const byId = new Map<string, OrganizationSite>();
  for (const site of existing) {
    byId.set(site.tenantId, site);
  }
  for (const site of incoming) {
    const prev = byId.get(site.tenantId);
    if (!prev) {
      byId.set(site.tenantId, site);
      continue;
    }
    const mergedDomains = Array.from(new Set([...prev.domains, ...site.domains]));
    byId.set(site.tenantId, {
      tenantId: site.tenantId,
      hostname: prev.hostname || site.hostname,
      domain: prev.domain || site.domain,
      domains: mergedDomains,
      displayName: prev.displayName || site.displayName,
      enabled: prev.enabled ?? site.enabled,
    });
  }
  return tenantIds.map((tenantId) => byId.get(tenantId) ?? { tenantId, domains: [] });
}

function matchedSiteTenantIds(org: OrganizationCard, rawQuery: string): string[] {
  const q = normalizeSearchQuery(rawQuery);
  if (!q) return [];
  const sites: OrganizationSite[] =
    org.sites.length > 0 ? org.sites : org.tenantIds.map((tenantId) => ({ tenantId, domains: [] }));
  return sites.filter((site) => siteMatchesQuery(site, q)).map((site) => site.tenantId);
}

function tenantMatchesQuery(tenant: AdminWorkspaceTenant, rawQuery: string): boolean {
  const q = normalizeSearchQuery(rawQuery);
  if (!q) return true;
  return (
    tenant.organizationName.toLowerCase().includes(q) ||
    tenant.tenantId.toLowerCase().includes(q) ||
    (tenant.organizationDomain?.toLowerCase().includes(q) ?? false) ||
    (tenant.domain?.toLowerCase().includes(q) ?? false) ||
    (tenant.domains?.some((d) => d.toLowerCase().includes(q)) ?? false) ||
    (tenant.websiteDisplayName?.toLowerCase().includes(q) ?? false) ||
    tenant.role.toLowerCase().includes(q)
  );
}

type OrganizationCard = {
  key: string;
  organizationId?: number | null;
  organizationName: string;
  domain?: string;
  websiteUrl?: string;
  role: string;
  tenantCount: number;
  representativeTenantId: string;
  tenantIds: string[];
  sites: OrganizationSite[];
  /** True when the organization exists but no website Tenant ID is allocated yet. */
  hasNoTenantId: boolean;
  city?: string;
  stateProvince?: string;
  isActive?: boolean;
  suspended?: boolean;
};

function organizationKey(tenant: AdminWorkspaceTenant): string {
  if (tenant.organizationId != null) return `org:${tenant.organizationId}`;
  const orgDomain = tenant.organizationDomain || tenant.domain || '';
  return `name:${tenant.organizationName.trim().toLowerCase()}|${orgDomain.trim().toLowerCase()}`;
}

function orgNameKey(org: Pick<OrganizationCard, 'organizationId' | 'organizationName' | 'domain'>): string {
  if (org.organizationId != null) return `org:${org.organizationId}`;
  return `name:${org.organizationName.trim().toLowerCase()}|${(org.domain || '').trim().toLowerCase()}`;
}

function groupOrganizations(tenants: AdminWorkspaceTenant[]): OrganizationCard[] {
  const groups = new Map<string, OrganizationCard>();
  for (const tenant of tenants) {
    const key = organizationKey(tenant);
    const domainList = Array.from(
      new Set([...(tenant.domains ?? []), ...(tenant.domain ? [tenant.domain] : [])].filter(Boolean)),
    );
    const site: OrganizationSite = {
      tenantId: tenant.tenantId,
      hostname: tenant.domain && !tenant.domain.startsWith('http') ? tenant.domain : undefined,
      domain: tenant.domain,
      domains: domainList,
      displayName: tenant.websiteDisplayName,
      enabled: tenant.enabled,
    };
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        key,
        organizationId: tenant.organizationId ?? null,
        organizationName: tenant.organizationName,
        domain: tenant.organizationDomain || tenant.domain,
        role: tenant.role,
        tenantCount: 1,
        representativeTenantId: tenant.tenantId,
        tenantIds: [tenant.tenantId],
        sites: [site],
        hasNoTenantId: false,
      });
      continue;
    }
    if (!existing.tenantIds.includes(tenant.tenantId)) {
      existing.tenantIds.push(tenant.tenantId);
      existing.tenantCount = existing.tenantIds.length;
    }
    existing.sites = mergeSites(existing.sites, [site], existing.tenantIds);
    if (tenant.mappedToUser) existing.role = tenant.role;
  }
  return Array.from(groups.values());
}

function orgMatchesQuery(org: TenantOrganizationDTO, rawQuery: string): boolean {
  const q = normalizeSearchQuery(rawQuery);
  if (!q) return true;
  return (
    (org.organizationName || '').toLowerCase().includes(q) ||
    (org.domain || '').toLowerCase().includes(q) ||
    (org.websiteUrl || '').toLowerCase().includes(q) ||
    (org.contactEmail || '').toLowerCase().includes(q) ||
    (org.city || '').toLowerCase().includes(q) ||
    websiteTenantIdsOf(org).some((id) => id.toLowerCase().includes(q)) ||
    (org.websiteSites ?? []).some(
      (s) =>
        (s.hostname || '').toLowerCase().includes(q) ||
        (s.domain || '').toLowerCase().includes(q) ||
        (s.displayName || '').toLowerCase().includes(q),
    )
  );
}

/** Build workspace tenants for orgs that already have Tenant IDs. */
function orgToWorkspaceTenants(
  org: TenantOrganizationDTO,
  mappedById: Map<string, AdminWorkspaceTenant>,
): AdminWorkspaceTenant[] {
  const sites = buildSitesFromOrg(websiteTenantIdsOf(org), org.websiteSites);
  return sites.map((site) => {
    const mapped = mappedById.get(site.tenantId);
    const primaryDomain =
      site.hostname || site.domain || org.domain?.trim() || mapped?.domain;
    return {
      tenantId: site.tenantId,
      organizationId: typeof org.id === 'number' ? org.id : mapped?.organizationId,
      organizationName: org.organizationName?.trim() || mapped?.organizationName || site.tenantId,
      organizationDomain: org.domain?.trim() || mapped?.organizationDomain,
      domain: primaryDomain,
      domains: site.domains.length > 0 ? site.domains : mapped?.domains,
      websiteDisplayName: site.displayName || mapped?.websiteDisplayName,
      enabled: site.enabled ?? mapped?.enabled,
      isActive: org.isActive ?? mapped?.isActive,
      role: mapped?.role ?? 'SUPER_ADMIN',
      mappedToUser: Boolean(mapped),
    };
  });
}

/** Card for a searched organization, including ones with no Tenant ID yet. */
function orgToOrganizationCard(
  org: TenantOrganizationDTO,
  mappedById: Map<string, AdminWorkspaceTenant>,
): OrganizationCard {
  const tenantIds = websiteTenantIdsOf(org);
  const mapped = tenantIds.map((id) => mappedById.get(id)).find((t) => t?.mappedToUser);
  const organizationName = org.organizationName?.trim() || 'Organization';
  const domain = org.domain?.trim() || undefined;
  return {
    key: orgNameKey({ organizationId: org.id, organizationName, domain }),
    organizationId: org.id ?? null,
    organizationName,
    domain,
    websiteUrl: org.websiteUrl?.trim() || undefined,
    role: mapped?.role ?? 'SUPER_ADMIN',
    tenantCount: tenantIds.length,
    representativeTenantId: tenantIds[0] || '',
    tenantIds,
    sites: buildSitesFromOrg(tenantIds, org.websiteSites),
    hasNoTenantId: tenantIds.length === 0,
    city: org.city?.trim() || undefined,
    stateProvince: org.stateProvince?.trim() || undefined,
    isActive: org.isActive ?? undefined,
    suspended: Boolean(org.websiteSuspended || org.dashboardSuspended),
  };
}

function mergeOrganizationCards(...lists: OrganizationCard[][]): OrganizationCard[] {
  const byKey = new Map<string, OrganizationCard>();
  const byNameDomain = new Map<string, string>();
  for (const list of lists) {
    for (const org of list) {
      const nameKey = `${org.organizationName.trim().toLowerCase()}|${(org.domain || '').trim().toLowerCase()}`;
      const existingKey = byKey.has(org.key) ? org.key : byNameDomain.get(nameKey);
      const existing = existingKey ? byKey.get(existingKey) : undefined;
      if (!existing) {
        byKey.set(org.key, org);
        byNameDomain.set(nameKey, org.key);
        continue;
      }
      const mergedTenantIds = [...new Set([...existing.tenantIds, ...org.tenantIds])];
      const merged: OrganizationCard = {
        ...existing,
        ...org,
        key: existing.organizationId != null ? existing.key : org.key,
        organizationId: existing.organizationId ?? org.organizationId,
        domain: existing.domain || org.domain,
        websiteUrl: existing.websiteUrl || org.websiteUrl,
        tenantIds: mergedTenantIds,
        sites: mergeSites(existing.sites, org.sites, mergedTenantIds),
        tenantCount: mergedTenantIds.length,
        representativeTenantId: mergedTenantIds[0] || '',
        hasNoTenantId: mergedTenantIds.length === 0,
        role: org.role || existing.role,
      };
      byKey.delete(existing.key);
      byKey.set(merged.key, merged);
      byNameDomain.set(nameKey, merged.key);
    }
  }
  return Array.from(byKey.values());
}

export default function AdminTenantWorkspacePicker({
  onSelectionChange,
}: {
  onSelectionChange?: (hasSelection: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tenants, setTenants] = useState<AdminWorkspaceTenant[]>([]);
  const [searchHits, setSearchHits] = useState<AdminWorkspaceTenant[]>([]);
  /** Server search cards (includes organizations that still have no Tenant ID). */
  const [searchOrgCards, setSearchOrgCards] = useState<OrganizationCard[]>([]);
  const [canQueryAllTenants, setCanQueryAllTenants] = useState(false);
  const [sessionTenantId, setSessionTenantId] = useState<string | null>(null);
  const [sessionAllTenants, setSessionAllTenants] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  /** Total server matches for the typed text (the dropdown shows at most SUGGESTION_LIMIT). */
  const [suggestTotal, setSuggestTotal] = useState(0);
  /** Keyboard-highlighted dropdown row, -1 for none. */
  const [activeIndex, setActiveIndex] = useState(-1);
  /** Text committed with Enter: the grid then shows every server match, paged. Null = normal grid. */
  const [committedQuery, setCommittedQuery] = useState<string | null>(null);
  const [resultsPage, setResultsPage] = useState(0);
  const [resultsOrgs, setResultsOrgs] = useState<OrganizationCard[]>([]);
  const [resultsTotal, setResultsTotal] = useState(0);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [tenantIdFilter, setTenantIdFilter] = useState<TenantIdFilter>('');
  const [siteTypeFilter, setSiteTypeFilter] = useState('');
  /** Organization whose tenant IDs are being chosen from (only for organizations with more than one). */
  const [pickingOrg, setPickingOrg] = useState<OrganizationCard | null>(null);
  const [tenantIdQuery, setTenantIdQuery] = useState('');
  const [tenantIdPage, setTenantIdPage] = useState(0);
  /** Preserves the picked organization past the 200-org initial load when search is cleared. */
  const [selectedOrgSnapshot, setSelectedOrgSnapshot] = useState<{ tenantId: string; org: OrganizationCard } | null>(null);
  const pendingModalQueryRef = useRef('');
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const didAutoSelectRef = useRef(false);
  const onSelectionChangeRef = useRef(onSelectionChange);
  onSelectionChangeRef.current = onSelectionChange;

  const hasSelection = sessionAllTenants || Boolean(sessionTenantId);

  const applyUrlTenant = useCallback(
    (tenantId: string | null) => {
      const next = new URLSearchParams(searchParams?.toString() ?? '');
      if (tenantId) {
        next.set('tenant', tenantId);
      } else {
        next.delete('tenant');
      }
      const qs = next.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
      router.refresh();
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const data = await loadAdminWorkspaceTenants();
        if (cancelled) return;
        const visible = data.tenants;
        setTenants(visible);
        setCanQueryAllTenants(data.canQueryAllTenants);
        setSessionTenantId(data.sessionTenantId);
        setSessionAllTenants(data.sessionAllTenants);
        onSelectionChangeRef.current?.(data.sessionAllTenants || Boolean(data.sessionTenantId));

        // Concrete ?tenant= wins over a stale session cookie (banner already follows URL).
        const urlTenant = (searchParams?.get('tenant') ?? '').trim();
        const syncResult = await syncAdminSessionFromUrlTenant({
          urlTenant,
          currentSessionTenantId: data.sessionTenantId,
          sessionAllTenants: data.sessionAllTenants,
          allowedTenantIds: visible.map((t) => t.tenantId),
          canQueryAllTenants: data.canQueryAllTenants,
        });
        if (cancelled) return;
        if (syncResult?.ok) {
          setSessionTenantId(syncResult.tenantId);
          setSessionAllTenants(syncResult.allTenants);
          onSelectionChangeRef.current?.(syncResult.allTenants || Boolean(syncResult.tenantId));
          router.refresh();
          return;
        }

        if (!didAutoSelectRef.current && !data.sessionAllTenants && !data.sessionTenantId) {
          if (data.canQueryAllTenants) {
            didAutoSelectRef.current = true;
            const result = await selectAdminSessionTenantClient(ADMIN_SESSION_ALL_TENANTS);
            if (cancelled) return;
            if (result.ok) {
              setSessionTenantId(result.tenantId);
              setSessionAllTenants(result.allTenants);
              onSelectionChangeRef.current?.(true);
              applyUrlTenant(null);
            }
          } else if (visible.length === 1) {
            didAutoSelectRef.current = true;
            const only = visible[0].tenantId;
            const result = await selectAdminSessionTenantClient(only);
            if (cancelled) return;
            if (result.ok) {
              setSessionTenantId(result.tenantId);
              setSessionAllTenants(result.allTenants);
              onSelectionChangeRef.current?.(true);
              applyUrlTenant(result.tenantId);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load your organizations');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
    // Load once on mount — URL updates after auto-select must not re-fetch in a loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    // An organization admin's own list is already complete, so only a super admin needs the server search.
    if (!trimmed || !canQueryAllTenants) {
      setSearchHits([]);
      setSearchOrgCards([]);
      setSuggestTotal(0);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const { organizations: orgs, totalCount } = await searchWorkspaceOrganizationsServer({
          query: trimmed,
          page: 0,
          pageSize: SUGGESTION_LIMIT,
        });
        setSuggestTotal(totalCount);
        const mappedById = new Map(tenants.map((t) => [t.tenantId, t]));
        // Re-check locally so a loose backend contains-match cannot surface unrelated tenants.
        const matchedOrgs = orgs.filter((org) => orgMatchesQuery(org, trimmed));
        setSearchHits(
          matchedOrgs
            .flatMap((org) => orgToWorkspaceTenants(org, mappedById))
            .filter((tenant) => tenantMatchesQuery(tenant, trimmed)),
        );
        // Keep organizations with no Tenant ID yet so they still appear in results.
        setSearchOrgCards(matchedOrgs.map((org) => orgToOrganizationCard(org, mappedById)));
      } catch {
        setSearchHits([]);
        setSearchOrgCards([]);
        setSuggestTotal(0);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, tenants, canQueryAllTenants]);

  const filteredTenants = useMemo(() => {
    const localHits = tenants.filter((t) => tenantMatchesQuery(t, query));
    if (!query.trim()) return localHits;
    const byId = new Map<string, AdminWorkspaceTenant>();
    for (const tenant of [...searchHits, ...localHits]) {
      const existing = byId.get(tenant.tenantId);
      if (!existing || tenant.mappedToUser) byId.set(tenant.tenantId, tenant);
    }
    return Array.from(byId.values());
  }, [tenants, searchHits, query]);

  const organizations = useMemo(() => {
    const localCards = groupOrganizations(filteredTenants);
    if (!query.trim()) return localCards;
    return mergeOrganizationCards(searchOrgCards, localCards);
  }, [filteredTenants, searchOrgCards, query]);

  useEffect(() => {
    setPage(0);
    setActiveIndex(-1);
  }, [query]);

  // Enter (or the "see all" row) shows every server match in the grid, paged, with filters.
  useEffect(() => {
    if (committedQuery === null || !canQueryAllTenants) return;
    let cancelled = false;
    setResultsLoading(true);
    void (async () => {
      const { organizations: orgs, totalCount } = await searchWorkspaceOrganizationsServer({
        query: committedQuery,
        page: resultsPage,
        pageSize: RESULTS_PAGE_SIZE,
        isActive: statusFilter === 'active' ? true : statusFilter === 'inactive' ? false : undefined,
        suspended: statusFilter === 'suspended' ? true : undefined,
        hasTenantId: tenantIdFilter === 'has' ? true : tenantIdFilter === 'none' ? false : undefined,
        siteType: siteTypeFilter || undefined,
      });
      if (cancelled) return;
      const mappedById = new Map(tenants.map((t) => [t.tenantId, t]));
      setResultsOrgs(orgs.map((org) => orgToOrganizationCard(org, mappedById)));
      setResultsTotal(totalCount);
      setResultsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [committedQuery, resultsPage, statusFilter, tenantIdFilter, siteTypeFilter, canQueryAllTenants, tenants]);

  // Each time the tenant ID dialog opens it starts with any pre-filled site search on page 1.
  useEffect(() => {
    setTenantIdQuery(pendingModalQueryRef.current);
    pendingModalQueryRef.current = '';
    setTenantIdPage(0);
  }, [pickingOrg]);

  const pickingSites = useMemo(() => {
    if (!pickingOrg) return [];
    const allSites: OrganizationSite[] =
      pickingOrg.sites.length > 0
        ? pickingOrg.sites
        : pickingOrg.tenantIds.map((tenantId) => ({ tenantId, domains: [] }));
    const q = normalizeSearchQuery(tenantIdQuery);
    return q ? allSites.filter((site) => siteMatchesQuery(site, q)) : allSites;
  }, [pickingOrg, tenantIdQuery]);
  const tenantIdTotalPages = Math.ceil(pickingSites.length / TENANT_ID_PAGE_SIZE) || 1;
  const tenantIdCurrentPage = Math.min(tenantIdPage, tenantIdTotalPages - 1);
  const pageSites = pickingSites.slice(
    tenantIdCurrentPage * TENANT_ID_PAGE_SIZE,
    tenantIdCurrentPage * TENANT_ID_PAGE_SIZE + TENANT_ID_PAGE_SIZE,
  );

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const inResults = canQueryAllTenants && committedQuery !== null;
  const gridPageSize = inResults ? RESULTS_PAGE_SIZE : PAGE_SIZE;
  const totalCount = inResults ? resultsTotal : organizations.length;
  const totalPages = Math.ceil(totalCount / gridPageSize) || 1;
  const currentPage = inResults ? resultsPage : Math.min(page, totalPages - 1);
  const startItem = totalCount > 0 ? currentPage * gridPageSize + 1 : 0;
  const endItem =
    totalCount > 0
      ? currentPage * gridPageSize + Math.min(gridPageSize, totalCount - currentPage * gridPageSize)
      : 0;
  const pageOrganizations = inResults
    ? resultsOrgs
    : organizations.slice(currentPage * gridPageSize, currentPage * gridPageSize + gridPageSize);
  const showPagination = totalCount > gridPageSize;
  // Dropdown: a super admin's total comes from the server; an org admin's list is complete locally.
  const suggestions = organizations.slice(0, SUGGESTION_LIMIT);
  const matchTotal = canQueryAllTenants ? Math.max(suggestTotal, organizations.length) : organizations.length;
  const hasMoreMatches = matchTotal > suggestions.length;
  const goToPage = (next: number) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, next));
    if (inResults) setResultsPage(clamped);
    else setPage(clamped);
  };
  const isPrevDisabled = currentPage === 0 || saving !== null;
  const isNextDisabled = currentPage >= totalPages - 1 || saving !== null;
  const searchNormalized = query.trim().toLowerCase();
  const showAllTenantsCard =
    canQueryAllTenants &&
    !inResults &&
    currentPage === 0 &&
    (!searchNormalized ||
      'all tenants'.startsWith(searchNormalized) ||
      searchNormalized.includes('all tenant') ||
      'super admin'.startsWith(searchNormalized) ||
      searchNormalized.includes('super admin'));

  const clearTenantSearch = () => {
    setQuery('');
    setSearchHits([]);
    setSearchOrgCards([]);
    setSuggestTotal(0);
    setSearchOpen(false);
    setPage(0);
    setCommittedQuery(null);
    setResultsPage(0);
    setResultsOrgs([]);
    setResultsTotal(0);
  };

  /** Enter with several matches: show them all below. Super admins get server paging + filters. */
  const commitSearch = (text: string) => {
    const trimmed = text.trim();
    setSearchOpen(false);
    setActiveIndex(-1);
    if (!trimmed) {
      clearTenantSearch();
      return;
    }
    if (canQueryAllTenants) {
      setCommittedQuery(trimmed);
      setResultsPage(0);
    } else {
      setPage(0);
    }
  };

  const handleSelect = async (tenantId: string, orgHint?: OrganizationCard) => {
    setSaving(tenantId);
    setError(null);
    try {
      // API route (not Server Action) — survives Amplify deploys without a hard refresh.
      const result = await selectAdminSessionTenantClient(tenantId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSessionTenantId(result.tenantId);
      setSessionAllTenants(result.allTenants);
      if (result.allTenants || !result.tenantId) {
        setSelectedOrgSnapshot(null);
      } else {
        const resolvedOrg =
          orgHint ??
          pickingOrg ??
          resultsOrgs.find((org) => org.tenantIds.includes(result.tenantId!)) ??
          organizations.find((org) => org.tenantIds.includes(result.tenantId!)) ??
          null;
        if (resolvedOrg) {
          setSelectedOrgSnapshot({ tenantId: result.tenantId, org: resolvedOrg });
        }
      }
      setPickingOrg(null);
      // Always clear search after a session pick so the grid shows the full
      // paginated list again (Return to all tenants / card click).
      clearTenantSearch();
      onSelectionChange?.(true);
      applyUrlTenant(result.tenantId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not select tenant');
    } finally {
      setSaving(null);
    }
  };

  // An organization with several tenant IDs asks which one to work on, unless the search
  // uniquely matched a single tenant ID or domain — in which case select it directly.
  // Orgs with no Tenant ID yet open the organization page so one can be allocated.
  const handleOrgClick = (org: OrganizationCard) => {
    if (org.hasNoTenantId || org.tenantIds.length === 0) {
      setError(null);
      setSearchOpen(false);
      if (org.organizationId != null) {
        router.push(`/admin/tenant-management/organizations/${org.organizationId}`);
        return;
      }
      setError(
        `"${org.organizationName}" has no Tenant ID associated yet. Open Tenant Organizations to allocate one.`,
      );
      return;
    }
    if (org.tenantIds.length > 1) {
      const activeSearch = (committedQuery ?? query).trim();
      const matched = activeSearch ? matchedSiteTenantIds(org, activeSearch) : [];
      if (matched.length === 1) {
        void handleSelect(matched[0], org);
        return;
      }
      setError(null);
      pendingModalQueryRef.current = matched.length > 0 ? activeSearch : '';
      setPickingOrg(org);
      return;
    }
    void handleSelect(org.representativeTenantId, org);
  };

  const selectedOrg =
    !sessionAllTenants && sessionTenantId
      ? organizations.find((org) => org.tenantIds.includes(sessionTenantId)) ??
        (selectedOrgSnapshot?.tenantId === sessionTenantId ? selectedOrgSnapshot.org : null)
      : null;

  if (loading) {
    return (
      <div className="mb-8 rounded-xl border-2 border-indigo-200 bg-indigo-50 px-4 py-6 text-center text-indigo-800">
        Loading the sites you can administer…
      </div>
    );
  }

  return (
    <section className="mb-10" aria-labelledby="admin-workspace-heading">
      <div className="mb-4 text-center">
        <h2 id="admin-workspace-heading" className="text-lg sm:text-xl font-bold text-indigo-900">
          Choose an organization for this session
        </h2>
        <p className="mt-1 text-sm text-gray-600 max-w-2xl mx-auto">
          {canQueryAllTenants
            ? 'Every tenant site is listed here. Search by name, tenant ID, or domain, then pick the site you want to work on.'
            : 'These are the sites in your organization. Search and pick one. The tools below, including settings, apply only to the site you select.'}
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {hasSelection && (
        <div className="mb-4 flex w-full flex-wrap items-center justify-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-lg border-2 border-green-300 bg-green-50 px-4 py-2 text-sm text-green-800">
            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>
              Working on{' '}
              <span className="font-semibold">
                {sessionAllTenants ? 'all tenants' : selectedOrg?.organizationName || 'this organization'}
              </span>
              {!sessionAllTenants && sessionTenantId ? (
                <>
                  {' '}
                  (Tenant ID: <span className="font-mono font-semibold">{sessionTenantId}</span>)
                </>
              ) : null}
            </span>
          </div>
          {selectedOrg && selectedOrg.tenantIds.length > 1 ? (
            <button
              type="button"
              onClick={() => setPickingOrg(selectedOrg)}
              disabled={saving !== null}
              className="flex-shrink-0 h-14 rounded-xl bg-amber-100 hover:bg-amber-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              title="Pick another tenant ID in this organization"
              aria-label="Change tenant ID"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-amber-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <span className="font-semibold text-amber-800">Change tenant ID ({selectedOrg.tenantIds.length})</span>
            </button>
          ) : null}
          {!sessionAllTenants && sessionTenantId ? (
            <Link
              href="/admin/tenant-management/settings"
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Edit settings for this tenant"
              aria-label="Edit settings for this tenant"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Edit settings</span>
            </Link>
          ) : null}
          {!sessionAllTenants && canQueryAllTenants ? (
            <button
              type="button"
              onClick={() => void handleSelect(ADMIN_SESSION_ALL_TENANTS)}
              disabled={saving !== null}
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              title="Clear this tenant and work across all tenants"
              aria-label="Return to all tenants"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-indigo-700">
                {saving === ADMIN_SESSION_ALL_TENANTS ? 'Returning…' : 'Return to all tenants'}
              </span>
            </button>
          ) : null}
        </div>
      )}

      {(tenants.length >= 2 || canQueryAllTenants) && (
        <div ref={searchBoxRef} className="relative w-full max-w-3xl mx-auto mb-8">
          <div className="mb-3 flex flex-col items-center gap-2 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-indigo-500 bg-indigo-600 px-4 py-1.5 text-xs sm:text-sm font-bold uppercase tracking-wide text-white shadow-md">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Find a site
            </span>
            <div className="w-full rounded-xl border-2 border-indigo-400 bg-gradient-to-r from-indigo-100 via-indigo-50 to-violet-100 px-5 py-3 shadow-md">
              <p className="text-base sm:text-lg font-bold text-indigo-950 leading-snug">
                Search organizations by name, Tenant ID, or domain
              </p>
              <p className="mt-1 text-sm font-semibold text-indigo-800 leading-snug">
                Same lookup as Tenant Settings — type a few letters to filter the cards below
              </p>
            </div>
          </div>
          <div
            className={`relative rounded-2xl border-4 p-2 sm:p-3 shadow-lg ring-4 transition-all duration-300 ${
              query.trim()
                ? 'border-indigo-500 bg-indigo-100 ring-indigo-200'
                : 'border-indigo-400 bg-indigo-50 ring-indigo-100 hover:border-indigo-500 hover:ring-indigo-200'
            }`}
          >
            <div className="relative">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-6 w-6 -translate-y-1/2 text-indigo-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              id="admin-workspace-tenant-search"
              type="text"
              role="combobox"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && suggestions.length > 0) {
                  e.preventDefault();
                  setSearchOpen(true);
                  setActiveIndex((i) => (i + 1) % suggestions.length);
                } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
                  e.preventDefault();
                  setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  const highlighted = searchOpen && activeIndex >= 0 ? suggestions[activeIndex] : undefined;
                  if (highlighted) {
                    handleOrgClick(highlighted);
                    setSearchOpen(false);
                  } else if (organizations.length === 1 && matchTotal === 1) {
                    handleOrgClick(organizations[0]);
                    setSearchOpen(false);
                  } else {
                    commitSearch(query);
                  }
                } else if (e.key === 'Escape') {
                  setSearchOpen(false);
                  setActiveIndex(-1);
                }
              }}
              placeholder="Search by Tenant ID, organization name, or domain…"
              title="Type to search organizations by name, Tenant ID, or domain"
              aria-label="Search by Tenant ID, organization name, or domain"
              aria-expanded={searchOpen}
              aria-activedescendant={
                searchOpen && activeIndex >= 0 ? `admin-workspace-tenant-option-${activeIndex}` : undefined
              }
              aria-controls="admin-workspace-tenant-listbox"
              aria-autocomplete="list"
              className={`box-border block w-full h-14 border-2 rounded-xl focus:ring-4 focus:ring-indigo-300 focus:border-indigo-600 pl-12 pr-12 text-base sm:text-lg font-medium shadow-inner ${
                query.trim()
                  ? 'border-indigo-500 bg-white text-indigo-950'
                  : 'border-indigo-300 bg-white text-gray-900'
              }`}
              autoComplete="off"
              spellCheck={false}
            />
            {query ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={clearTenantSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-indigo-100 hover:bg-indigo-200 px-2 py-1 text-indigo-700 font-bold"
                title="Clear search"
                aria-label="Clear search"
              >
                ×
              </button>
            ) : null}
            </div>
            {searchOpen && query.trim() && (
              <div
                id="admin-workspace-tenant-listbox"
                className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-72 overflow-y-auto"
                role="listbox"
              >
                {organizations.length === 0 ? (
                  <div className="p-4 text-center text-gray-500 text-sm">No matching organizations.</div>
                ) : (
                  <ul className="py-1">
                    {suggestions.map((org, index) => {
                      const current = org.tenantIds.includes(sessionTenantId || '');
                      const place = [org.city, org.stateProvince].filter(Boolean).join(', ');
                      const normalizedQ = normalizeSearchQuery(query);
                      const allSites: OrganizationSite[] =
                        org.sites.length > 0
                          ? org.sites
                          : org.tenantIds.map((tenantId) => ({ tenantId, domains: [] }));
                      const orderedSites = normalizedQ
                        ? [
                            ...allSites.filter((s) => siteMatchesQuery(s, normalizedQ)),
                            ...allSites.filter((s) => !siteMatchesQuery(s, normalizedQ)),
                          ]
                        : allSites;
                      const shownSites = orderedSites.slice(0, 3);
                      return (
                        <li key={org.key}>
                          <button
                            id={`admin-workspace-tenant-option-${index}`}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setActiveIndex(index)}
                            onClick={() => {
                              handleOrgClick(org);
                              setSearchOpen(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 transition-colors ${
                              index === activeIndex ? 'bg-indigo-50' : current ? 'bg-blue-100' : 'hover:bg-blue-50'
                            }`}
                            role="option"
                            aria-selected={index === activeIndex || current}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-gray-900">
                                <HighlightMatch text={org.organizationName} query={query} />
                              </span>
                              {org.isActive === false ? (
                                <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-700">
                                  Inactive
                                </span>
                              ) : null}
                              {org.suspended ? (
                                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">
                                  Suspended
                                </span>
                              ) : null}
                            </div>
                            {org.hasNoTenantId ? (
                              <div className="mt-1 text-sm font-medium text-amber-700">No Tenant ID associated yet</div>
                            ) : (
                              <div className="mt-0.5 flex flex-wrap gap-1">
                                {shownSites.map((site) => {
                                  const siteHost = site.hostname || site.domain;
                                  const showHost =
                                    siteHost &&
                                    siteHost.toLowerCase() !== (org.domain || '').toLowerCase();
                                  return (
                                    <span
                                      key={site.tenantId}
                                      className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-800"
                                    >
                                      <span className="font-mono">
                                        <HighlightMatch text={site.tenantId} query={query} />
                                      </span>
                                      {showHost ? (
                                        <span className="text-indigo-600">
                                          · <HighlightMatch text={siteHost} query={query} />
                                        </span>
                                      ) : null}
                                    </span>
                                  );
                                })}
                                {org.tenantIds.length > shownSites.length ? (
                                  <span className="text-xs text-gray-500">+{org.tenantIds.length - shownSites.length} more</span>
                                ) : null}
                              </div>
                            )}
                            {org.domain || place ? (
                              <div className="text-sm text-gray-500">
                                {org.domain ? <HighlightMatch text={org.domain} query={query} /> : null}
                                {org.domain && place ? ' · ' : null}
                                {place}
                              </div>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {hasMoreMatches ? (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => commitSearch(query)}
                    className="sticky bottom-0 w-full border-t border-gray-200 bg-indigo-50 px-4 py-2.5 text-left text-sm font-semibold text-indigo-800 hover:bg-indigo-100"
                  >
                    Showing {suggestions.length} of {matchTotal} matches. Press Enter to see all
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {inResults ? (
        <div className="mb-4 rounded-xl border-2 border-indigo-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm sm:text-base text-indigo-950" aria-live="polite">
              {resultsLoading ? (
                'Searching…'
              ) : (
                <>
                  Results for <span className="font-bold">“{committedQuery}”</span>:{' '}
                  <span className="font-bold">{resultsTotal}</span>{' '}
                  {resultsTotal === 1 ? 'organization' : 'organizations'}
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/tenant-management/organizations/search?organizationName=${encodeURIComponent(committedQuery ?? '')}`}
                className="rounded-lg bg-violet-100 px-3 py-1.5 text-sm font-semibold text-violet-800 hover:bg-violet-200"
              >
                Advanced search
              </Link>
              <button
                type="button"
                onClick={clearTenantSearch}
                className="rounded-lg bg-indigo-100 px-3 py-1.5 text-sm font-semibold text-indigo-800 hover:bg-indigo-200"
              >
                Clear results
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Filter results">
            {(
              [
                ['', 'Any status'],
                ['active', 'Active'],
                ['inactive', 'Inactive'],
                ['suspended', 'Suspended'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={`status-${value || 'any'}`}
                type="button"
                onClick={() => {
                  setStatusFilter(value);
                  setResultsPage(0);
                }}
                aria-pressed={statusFilter === value}
                className={`rounded-full border px-3 py-1 font-medium ${
                  statusFilter === value
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                }`}
              >
                {label}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-indigo-200" aria-hidden="true" />
            {(
              [
                ['', 'Any Tenant ID'],
                ['has', 'Has Tenant ID'],
                ['none', 'No Tenant ID'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={`tid-${value || 'any'}`}
                type="button"
                onClick={() => {
                  setTenantIdFilter(value);
                  setResultsPage(0);
                }}
                aria-pressed={tenantIdFilter === value}
                className={`rounded-full border px-3 py-1 font-medium ${
                  tenantIdFilter === value
                    ? 'border-teal-600 bg-teal-600 text-white'
                    : 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                }`}
              >
                {label}
              </button>
            ))}
            <label className="ml-1 flex items-center gap-2 text-indigo-900">
              <span className="font-medium">Site type</span>
              <select
                value={siteTypeFilter}
                onChange={(e) => {
                  setSiteTypeFilter(e.target.value);
                  setResultsPage(0);
                }}
                className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-sm"
              >
                <option value="">Any</option>
                {SITE_TYPE_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ) : null}

      {inResults && !resultsLoading && resultsTotal === 0 ? (
        <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-600">
          No organizations match. Try fewer letters or clear a filter.
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {showAllTenantsCard && (
          <button
            type="button"
            onClick={() => handleSelect(ADMIN_SESSION_ALL_TENANTS)}
            disabled={saving !== null}
            className={`flex flex-col items-center justify-center bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-lg shadow-md p-4 text-xs transition-all group ${
              sessionAllTenants ? 'ring-4 ring-blue-400' : ''
            }`}
            title="Work across all tenants"
            aria-label="Work across all tenants"
            aria-pressed={sessionAllTenants}
          >
            <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-blue-100 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-10 h-10 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <span className="font-semibold text-center leading-tight">All tenants</span>
            <span className="mt-1 text-center opacity-80">Platform super admin</span>
          </button>
        )}

        {pageOrganizations.map((org, index) => {
          const colors = CARD_COLORS[(currentPage * gridPageSize + index) % CARD_COLORS.length];
          const selected = !sessionAllTenants && org.tenantIds.includes(sessionTenantId || '');
          const countLabel = org.hasNoTenantId
            ? 'No Tenant ID associated yet'
            : `${org.tenantCount} tenant ${org.tenantCount === 1 ? 'ID' : 'IDs'}`;
          return (
            <button
              key={org.key}
              type="button"
              onClick={() => handleOrgClick(org)}
              disabled={saving !== null}
              className={`flex flex-col items-center justify-center ${
                org.hasNoTenantId ? 'bg-amber-50 hover:bg-amber-100 text-amber-900' : colors.card
              } rounded-lg shadow-md p-4 text-xs transition-all group ${
                selected ? `ring-4 ${colors.ring}` : ''
              }`}
              title={
                org.hasNoTenantId
                  ? `${org.organizationName} — no Tenant ID associated yet`
                  : `Work on ${org.organizationName}`
              }
              aria-label={
                org.hasNoTenantId
                  ? `${org.organizationName}, no Tenant ID associated yet. Open organization to allocate one.`
                  : `Work on ${org.organizationName}, ${countLabel}`
              }
              aria-pressed={selected}
            >
              <div
                className={`flex-shrink-0 w-14 h-14 rounded-xl ${
                  org.hasNoTenantId ? 'bg-amber-100' : colors.icon
                } flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300`}
              >
                <svg
                  className={`w-10 h-10 ${org.hasNoTenantId ? 'text-amber-600' : colors.iconText}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <span className="font-semibold text-center leading-tight">{org.organizationName}</span>
              {org.hasNoTenantId ? (
                <div className="mt-2 w-full rounded-lg border-2 border-amber-300 bg-amber-100 px-2 py-2 text-center">
                  <div className="flex items-start justify-center gap-1.5">
                    <svg
                      className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-700"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                      />
                    </svg>
                    <span className="font-semibold text-amber-800 leading-snug">
                      No Tenant ID associated yet
                    </span>
                  </div>
                  <span className="mt-1 block text-amber-700 leading-snug">
                    Click to open the organization and allocate a Tenant ID
                  </span>
                </div>
              ) : (
                <span className="mt-1 text-center">{countLabel}</span>
              )}
              {org.domain ? (
                <span className="mt-0.5 text-center opacity-80">{org.domain}</span>
              ) : null}
              {inResults && org.tenantIds.length > 0 ? (
                <span className="mt-1 text-center font-mono opacity-90">
                  {org.tenantIds.slice(0, 2).join(', ')}
                  {org.tenantIds.length > 2 ? ` +${org.tenantIds.length - 2}` : ''}
                </span>
              ) : null}
              {inResults && (org.city || org.stateProvince) ? (
                <span className="mt-0.5 text-center opacity-80">
                  {[org.city, org.stateProvince].filter(Boolean).join(', ')}
                </span>
              ) : null}
              {org.isActive === false || org.suspended ? (
                <span className="mt-1 rounded-full bg-white/80 px-2 py-0.5 font-semibold text-rose-700">
                  {org.suspended ? 'Suspended' : 'Inactive'}
                </span>
              ) : null}
              {!org.hasNoTenantId ? <span className="mt-1 font-medium">{org.role}</span> : null}
              {org.tenantIds.length > 1 ? <span className="mt-1 opacity-80">Click to pick a tenant ID</span> : null}
              {saving && org.tenantIds.includes(saving) ? <span className="mt-1">Selecting…</span> : null}
            </button>
          );
        })}
      </div>

      {showPagination && (
        <div className="mt-8">
          <div className="flex justify-between items-center">
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={isPrevDisabled}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
              title="Previous Page"
              aria-label="Previous Page"
              type="button"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </button>

            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm font-bold text-blue-700">
                Page <span className="text-blue-600">{currentPage + 1}</span> of{' '}
                <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>

            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={isNextDisabled}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
              title="Next Page"
              aria-label="Next Page"
              type="button"
            >
              <span>Next</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          <div className="text-center mt-3">
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm text-gray-700">
                Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                <span className="font-bold text-blue-600">{totalCount}</span> organizations
              </span>
            </div>
          </div>
        </div>
      )}

      {pickingOrg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-tenant-id-picker-heading"
          onClick={() => saving === null && setPickingOrg(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border-2 border-indigo-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start gap-4 bg-gradient-to-r from-indigo-100 via-violet-100 to-teal-100 px-6 py-5">
              <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-indigo-200 flex items-center justify-center">
                <svg className="w-10 h-10 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div className="min-w-0">
                <h3 id="admin-tenant-id-picker-heading" className="text-lg font-bold text-indigo-900 leading-snug">
                  Which tenant ID of {pickingOrg.organizationName}?
                </h3>
                <p className="mt-1 text-sm text-indigo-800">
                  This organization has{' '}
                  <span className="inline-flex items-center rounded-full bg-violet-200 px-2 py-0.5 text-xs font-bold text-violet-800">
                    {pickingOrg.tenantIds.length} tenant {pickingOrg.tenantIds.length === 1 ? 'ID' : 'IDs'}
                  </span>
                  . The admin tools work on the one you pick.
                </p>
              </div>
            </div>

            <div className="px-6 py-5">
              {/* Search (always shown, even for an organization with only a few tenant IDs) */}
              <div className="relative mb-4">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={tenantIdQuery}
                  onChange={(e) => {
                    setTenantIdQuery(e.target.value);
                    setTenantIdPage(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && pickingSites.length === 1) {
                      e.preventDefault();
                      void handleSelect(pickingSites[0].tenantId, pickingOrg);
                    }
                  }}
                  placeholder="Search tenant IDs or domains…"
                  aria-label="Search tenant IDs or domains"
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  className={`box-border block w-full h-12 border-2 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 pl-10 pr-10 text-base font-mono ${
                    tenantIdQuery.trim() ? 'border-indigo-500 bg-indigo-50' : 'border-indigo-200 bg-white'
                  }`}
                />
                {tenantIdQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTenantIdQuery('');
                      setTenantIdPage(0);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-rose-100 hover:bg-rose-200 flex items-center justify-center transition-all duration-300 hover:scale-110"
                    title="Clear search"
                    aria-label="Clear tenant ID search"
                  >
                    <svg className="w-5 h-5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                ) : null}
              </div>

              {pickingSites.length === 0 ? (
                <p className="rounded-xl border-2 border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-800">
                  No tenant IDs or domains match your search.
                </p>
              ) : null}

              {/* Tenant ID rows */}
              <ul className="space-y-3">
                {pageSites.map((site, index) => {
                  const tenantId = site.tenantId;
                  const siteHost = site.hostname || site.domain;
                  const showDisplayName =
                    site.displayName &&
                    site.displayName.toLowerCase() !== pickingOrg.organizationName.toLowerCase();
                  const current = !sessionAllTenants && sessionTenantId === tenantId;
                  const colors = CARD_COLORS[(tenantIdCurrentPage * TENANT_ID_PAGE_SIZE + index) % CARD_COLORS.length];
                  return (
                    <li key={tenantId}>
                      <button
                        type="button"
                        onClick={() => void handleSelect(tenantId, pickingOrg)}
                        disabled={saving !== null}
                        className={`group w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left shadow-sm transition-all duration-300 hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${
                          current ? 'bg-green-50 ring-4 ring-green-300' : colors.card
                        }`}
                        title={`Work on ${tenantId}${siteHost ? ` (${siteHost})` : ''}`}
                        aria-label={`Work on tenant ID ${tenantId}${siteHost ? `, ${siteHost}` : ''}`}
                      >
                        <div
                          className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform duration-300 ${
                            current ? 'bg-green-200' : colors.icon
                          }`}
                        >
                          <svg className={`w-6 h-6 ${current ? 'text-green-600' : colors.iconText}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="break-all font-mono text-sm font-semibold text-gray-900">
                              <HighlightMatch text={tenantId} query={tenantIdQuery} />
                            </span>
                            {site.enabled === false ? (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                Disabled
                              </span>
                            ) : null}
                          </div>
                          {siteHost || showDisplayName ? (
                            <div className="mt-0.5 break-all text-xs text-gray-700">
                              {siteHost ? <HighlightMatch text={siteHost} query={tenantIdQuery} /> : null}
                              {siteHost && showDisplayName ? ' · ' : null}
                              {showDisplayName ? <HighlightMatch text={site.displayName!} query={tenantIdQuery} /> : null}
                            </div>
                          ) : null}
                        </div>
                        <span
                          className={`flex-shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                            current ? 'bg-green-200 text-green-800' : 'bg-white/80 text-indigo-700'
                          }`}
                        >
                          {saving === tenantId ? (
                            <>
                              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                              </svg>
                              Selecting…
                            </>
                          ) : current ? (
                            <>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                              </svg>
                              Current
                            </>
                          ) : (
                            <>
                              Work on this
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                              </svg>
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* Pager (always shown) */}
              <div className="mt-5">
                <div className="flex justify-between items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTenantIdPage(Math.max(0, tenantIdCurrentPage - 1))}
                    disabled={tenantIdCurrentPage === 0 || saving !== null}
                    className="px-4 py-2 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-1 transition-all duration-300 hover:scale-105 disabled:hover:scale-100"
                    title="Previous Page"
                    aria-label="Previous page of tenant IDs"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                    </svg>
                    <span>Previous</span>
                  </button>
                  <div className="px-3 py-1.5 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                    <span className="text-sm font-bold text-blue-700">
                      Page <span className="text-blue-600">{tenantIdCurrentPage + 1}</span> of{' '}
                      <span className="text-blue-600">{tenantIdTotalPages}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTenantIdPage(Math.min(tenantIdTotalPages - 1, tenantIdCurrentPage + 1))}
                    disabled={tenantIdCurrentPage >= tenantIdTotalPages - 1 || saving !== null}
                    className="px-4 py-2 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-1 transition-all duration-300 hover:scale-105 disabled:hover:scale-100"
                    title="Next Page"
                    aria-label="Next page of tenant IDs"
                  >
                    <span>Next</span>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
                <div className="text-center mt-3">
                  <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                    <span className="text-sm text-gray-700">
                      Showing{' '}
                      <span className="font-bold text-blue-600">
                        {pickingSites.length > 0 ? tenantIdCurrentPage * TENANT_ID_PAGE_SIZE + 1 : 0}
                      </span>{' '}
                      to{' '}
                      <span className="font-bold text-blue-600">
                        {tenantIdCurrentPage * TENANT_ID_PAGE_SIZE + pageSites.length}
                      </span>{' '}
                      of <span className="font-bold text-blue-600">{pickingSites.length}</span> tenant IDs
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="mt-5 flex flex-row gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => setPickingOrg(null)}
                  disabled={saving !== null}
                  className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                  title="Close without changing the tenant ID"
                  aria-label="Cancel"
                >
                  <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <span className="font-semibold text-blue-700">Cancel</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {totalCount === 0 && (
        <div className="mt-4 rounded-lg border-2 border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-800 text-center">
          {query.trim()
            ? 'No organizations match your search.'
            : canQueryAllTenants
              ? 'No tenant IDs are mapped to this login. Use All tenants, or ask for ADMIN on a tenant.'
              : 'No sites are available for your organization. Ask a platform admin to grant you ADMIN on a tenant.'}
        </div>
      )}
    </section>
  );
}
