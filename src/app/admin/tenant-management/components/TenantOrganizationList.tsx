'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { FaSearch, FaSort } from 'react-icons/fa';
import type { TenantOrganizationDTO, TenantOrganizationFilters } from '@/app/admin/tenant-management/types';
import TenantOrganizationDetailsTooltip from '@/app/admin/tenant-management/components/TenantOrganizationDetailsTooltip';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import { useAdminHoverTooltip } from '@/lib/admin/useAdminHoverTooltip';
import { useAdminAccess } from '@/app/admin/AdminTenantContext';
import OrganizationActiveStatusButton from '@/app/admin/tenant-management/organizations/OrganizationActiveStatusButton';
import CascadeDeleteOrganizationButton from '@/app/admin/tenant-management/organizations/CascadeDeleteOrganizationButton';
import { fetchTenantOrganizationListPageServer } from '@/app/admin/tenant-management/organizations/organizationSelectServerActions';

const SEARCH_DEBOUNCE_MS = 300;

interface TenantOrganizationListProps {
  initialData?: TenantOrganizationDTO[];
  initialTotalCount?: number;
  onRefresh?: () => void;
}

export default function TenantOrganizationList({
  initialData = [],
  initialTotalCount = 0,
  onRefresh
}: TenantOrganizationListProps) {
  const { isPlatformSuperAdmin } = useAdminAccess();
  const [organizations, setOrganizations] = useState<TenantOrganizationDTO[]>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(initialTotalCount);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  // Filter state (debouncedSearch drives the server query)
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState<TenantOrganizationFilters>({
    search: '',
    subscriptionStatus: '',
    isActive: undefined,
    sortBy: 'organizationName',
    sortOrder: 'asc'
  });

  // Selection state for bulk operations
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedSearchRef = useRef(debouncedSearch);
  debouncedSearchRef.current = debouncedSearch;

  const {
    item: tooltipOrg,
    anchorRect: tooltipAnchor,
    handleMouseEnter: handleTooltipEnter,
    handleMouseLeave: handleTooltipLeave,
    cancelClose: cancelTooltipClose,
    scheduleClose: scheduleTooltipClose,
    close: closeTooltip,
  } = useAdminHoverTooltip<TenantOrganizationDTO>();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchTenantOrganizationListPageServer({
        page: currentPage,
        pageSize,
        search: debouncedSearch,
        subscriptionStatus: filters.subscriptionStatus || undefined,
        isActive: filters.isActive,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      });

      setOrganizations(Array.isArray(result.data) ? result.data : []);
      setTotalCount(result.totalCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, debouncedSearch, filters.subscriptionStatus, filters.isActive, filters.sortBy, filters.sortOrder]);

  // Debounce search input → server query (reset page in same tick to avoid a stale-page fetch)
  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      const next = searchInput.trim();
      if (debouncedSearchRef.current === next) return;
      setCurrentPage(0);
      setDebouncedSearch(next);
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchInput]);

  // Load data on mount and when filters/pagination/search change
  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Handle search (debounced via searchInput effect)
  const handleSearch = (searchTerm: string) => {
    setSearchInput(searchTerm);
  };

  // Handle filter changes
  const handleFilterChange = (key: keyof TenantOrganizationFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setCurrentPage(0);
  };

  // Handle sorting
  const handleSort = (field: 'organizationName' | 'createdAt' | 'subscriptionStatus') => {
    setFilters(prev => ({
      ...prev,
      sortBy: field,
      sortOrder: prev.sortBy === field && prev.sortOrder === 'asc' ? 'desc' : 'asc'
    }));
  };

  // Handle selection
  const handleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? organizations.map(org => org.id!).filter(Boolean) : []);
  };

  const handleSelectOne = (id: number, checked: boolean) => {
    setSelectedIds(prev =>
      checked
        ? [...prev, id]
        : prev.filter(selectedId => selectedId !== id)
    );
  };

  const reloadList = () => {
    void loadData();
    onRefresh?.();
  };

  const totalPages = Math.ceil(totalCount / pageSize);
  const hasPrevPage = currentPage > 0;
  const hasNextPage = currentPage < totalPages - 1;
  const startItem = totalCount > 0 ? currentPage * pageSize + 1 : 0;
  const endItem = currentPage * pageSize + organizations.length;
  const tooltipRowIndex = tooltipOrg
    ? organizations.findIndex((o) => o.id === tooltipOrg.id)
    : -1;

  if (loading && organizations.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-4 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-3 sm:p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-4 sm:mb-6">
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white text-center sm:text-left">Tenant Organizations</h2>
        <Link
          href="/admin/tenant-management/organizations/new"
          className="flex-shrink-0 h-12 sm:h-14 rounded-xl bg-blue-100 hover:bg-blue-200 dark:bg-blue-900 dark:hover:bg-blue-800 flex items-center justify-center gap-2 sm:gap-3 transition-all duration-300 hover:scale-105 px-3 sm:px-6"
          title="Create New Organization"
          aria-label="Create New Organization"
        >
          <div className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-blue-200 dark:bg-blue-700 flex items-center justify-center">
            <svg className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <span className="font-semibold text-blue-700 dark:text-blue-300 text-xs sm:text-sm lg:text-base whitespace-nowrap">Create New</span>
        </Link>
      </div>

      {/* Search and Filters */}
      <div className="mb-4 sm:mb-6 space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
          <div className="flex-1">
            <div className="relative">
              <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500" />
              <input
                type="text"
                placeholder="Search by organization name, tenant ID, or domain..."
                value={searchInput}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 pr-4 py-2 w-full border border-gray-300 dark:border-gray-600 rounded-md focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white text-xs sm:text-sm"
              />
            </div>
          </div>
          <select
            value={filters.subscriptionStatus || ''}
            onChange={(e) => handleFilterChange('subscriptionStatus', e.target.value || undefined)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white text-xs sm:text-sm"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
          <select
            value={filters.isActive === undefined ? '' : filters.isActive.toString()}
            onChange={(e) => handleFilterChange('isActive', e.target.value === '' ? undefined : e.target.value === 'true')}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white text-xs sm:text-sm"
          >
            <option value="">All Organizations</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      <AdminMobileCardList>
        {organizations.map((org) => {
          const amount = org.monthlyFeeUsd != null ? Number(org.monthlyFeeUsd) : 0;
          const enabled = Number.isFinite(amount) && amount > 0;
          const formatted = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }).format(enabled ? amount : 0);
          return (
            <article key={org.id} className="rounded-xl border-2 border-indigo-200 bg-white dark:bg-gray-800 shadow-sm p-4">
              <div className="flex items-start gap-3 mb-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(org.id!)}
                  onChange={(e) => handleSelectOne(org.id!, e.target.checked)}
                  className="custom-checkbox mt-1"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-gray-900 dark:text-white break-words">{org.organizationName}</h3>
                  <p className="text-sm text-gray-500 break-all">{org.contactEmail}</p>
                </div>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full shrink-0 ${
                  org.subscriptionStatus === 'ACTIVE'
                    ? 'bg-green-100 text-green-800'
                    : org.subscriptionStatus === 'SUSPENDED'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-gray-100 text-gray-800'
                }`}>
                  {org.subscriptionStatus || 'Unknown'}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 dark:text-gray-300 mb-4">
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Domain</dt>
                  <dd className="break-all">{org.domain || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Charge</dt>
                  <dd>{enabled ? formatted : '—'}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2 mb-2">
                <AdminTableActionButtons
                  viewHref={`/admin/tenant-management/organizations/${org.id}`}
                  editHref={`/admin/tenant-management/organizations/${org.id}/edit`}
                  viewTitle="View Organization"
                  editTitle="Edit Organization"
                  size="compact"
                />
                <Link
                  href={`/admin/tenant-management/organizations/${org.id}#tenant-ids`}
                  className="inline-flex items-center h-10 px-3 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 font-semibold text-sm"
                >
                  Tenant IDs
                </Link>
              </div>
              {isPlatformSuperAdmin && org.id != null && (
                <div className="flex flex-wrap gap-2">
                  <OrganizationActiveStatusButton
                    organizationId={org.id}
                    organizationName={org.organizationName}
                    isActive={org.isActive !== false}
                    fullWidth={false}
                    onChanged={reloadList}
                  />
                  <CascadeDeleteOrganizationButton
                    organizationId={org.id}
                    organizationName={org.organizationName}
                    isActive={org.isActive !== false}
                    fullWidth={false}
                    onDeleted={reloadList}
                    onChanged={reloadList}
                  />
                </div>
              )}
            </article>
          );
        })}
        {organizations.length === 0 && !loading && (
          <div className="rounded-xl border-2 border-orange-300 bg-orange-50 p-4 text-center text-orange-700 text-sm">
            No organizations found
          </div>
        )}
      </AdminMobileCardList>

      {/* Table */}
      <div className="hidden md:block bg-white dark:bg-gray-800 shadow-md rounded-lg overflow-hidden">
        <div className="user-table-scroll-container">
          <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-600 border border-gray-300 dark:border-gray-600" style={{ minWidth: '680px', width: '100%' }}>
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left border-b border-r border-gray-300 dark:border-gray-600">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === organizations.length && organizations.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="custom-checkbox"
                  />
                </th>
                <th
                  className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 border-b border-r border-gray-300 dark:border-gray-600"
                  onClick={() => handleSort('organizationName')}
                >
                  <div className="flex items-center gap-2">
                    Organization Name
                    <FaSort className="text-xs" />
                  </div>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">
                  Actions
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">
                  Tenant IDs
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">
                  Website / Domain
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">
                  Contact Email
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-r border-gray-300 dark:border-gray-600">
                  Organization charge
                </th>
                <th
                  className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 border-b border-r border-gray-300 dark:border-gray-600"
                  onClick={() => handleSort('subscriptionStatus')}
                >
                  <div className="flex items-center gap-2">
                    Status
                    <FaSort className="text-xs" />
                  </div>
                </th>
                <th className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider border-b border-gray-300 dark:border-gray-600">
                  Active
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-300 dark:divide-gray-600">
            {organizations.map((org, index) => (
              <tr key={org.id} className={`${index % 2 === 0 ? 'bg-white dark:bg-gray-800' : 'bg-blue-50 dark:bg-gray-700'} hover:bg-yellow-100 dark:hover:bg-gray-700/50 transition-colors border-b border-gray-300 dark:border-gray-600`}>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap border-r border-gray-200 dark:border-gray-600">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(org.id!)}
                    onChange={(e) => handleSelectOne(org.id!, e.target.checked)}
                    className="custom-checkbox"
                    onClick={(e) => e.stopPropagation()}
                  />
                </td>
                <td
                  className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm font-medium text-gray-900 dark:text-white border-r border-gray-200 dark:border-gray-600 cursor-help"
                  onMouseEnter={(e) => handleTooltipEnter(org, e)}
                  onMouseLeave={handleTooltipLeave}
                  title="Hover for full organization details"
                >
                  {org.organizationName}
                </td>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-700 dark:text-gray-300 border-r border-gray-200 dark:border-gray-600">
                  <div className="flex flex-col items-start gap-2">
                    <AdminTableActionButtons
                      viewHref={`/admin/tenant-management/organizations/${org.id}`}
                      editHref={`/admin/tenant-management/organizations/${org.id}/edit`}
                      viewTitle="View Organization"
                      editTitle="Edit Organization"
                    />
                    {isPlatformSuperAdmin && org.id != null && (
                      <CascadeDeleteOrganizationButton
                        organizationId={org.id}
                        organizationName={org.organizationName}
                        isActive={org.isActive !== false}
                        fullWidth={false}
                        onDeleted={reloadList}
                        onChanged={reloadList}
                      />
                    )}
                  </div>
                </td>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 text-xs sm:text-sm border-r border-gray-200 dark:border-gray-600">
                  <Link
                    href={`/admin/tenant-management/organizations/${org.id}#tenant-ids`}
                    className="inline-flex items-center h-10 px-3 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 font-semibold"
                    title="View tenant IDs"
                    aria-label={`View tenant IDs for ${org.organizationName}`}
                  >
                    View tenant IDs
                  </Link>
                </td>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 dark:text-gray-400 border-r border-gray-200 dark:border-gray-600">
                  {org.domain || '-'}
                </td>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500 dark:text-gray-400 border-r border-gray-200 dark:border-gray-600">
                  {org.contactEmail}
                </td>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm border-r border-gray-200 dark:border-gray-600">
                  {(() => {
                    const amount = org.monthlyFeeUsd != null ? Number(org.monthlyFeeUsd) : 0;
                    const enabled = Number.isFinite(amount) && amount > 0;
                    const formatted = new Intl.NumberFormat('en-US', {
                      style: 'currency',
                      currency: 'USD',
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }).format(enabled ? amount : 0);
                    return enabled ? (
                      <Link href={`/admin/platform-billing?organizationId=${org.id}`} className="inline-flex flex-col items-start gap-1" title="Open billing area">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                          {org.billingScope === 'PER_TENANT' ? 'Per website' : 'Organization'}
                        </span>
                        <span className="font-semibold text-gray-900 dark:text-white">{formatted}</span>
                      </Link>
                    ) : (
                      <Link href={`/admin/platform-billing?organizationId=${org.id}`} className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-amber-100 text-amber-800" title="Open billing area">
                        {org.billingScope === 'ORGANIZATION' ? 'Organization' : 'Per website'}
                      </Link>
                    );
                  })()}
                </td>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap border-r border-gray-200 dark:border-gray-600">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${org.subscriptionStatus === 'ACTIVE'
                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                    : org.subscriptionStatus === 'SUSPENDED'
                      ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                      : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                    }`}>
                    {org.subscriptionStatus || 'Unknown'}
                  </span>
                </td>
                <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-4 whitespace-nowrap">
                  {isPlatformSuperAdmin && org.id != null ? (
                    <OrganizationActiveStatusButton
                      organizationId={org.id}
                      organizationName={org.organizationName}
                      isActive={org.isActive !== false}
                      fullWidth={false}
                      onChanged={reloadList}
                    />
                  ) : (
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-bold border-2 ${
                        org.isActive
                          ? 'bg-green-100 text-green-800 border-green-500'
                          : 'bg-red-100 text-red-800 border-red-500'
                      }`}
                    >
                      {org.isActive ? 'Active' : 'Inactive'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {organizations.length === 0 && !loading && (
              <tr>
                <td className="px-2 sm:px-4 lg:px-6 py-4 text-xs sm:text-sm text-gray-500 dark:text-gray-400 text-center" colSpan={8}>
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                    <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm font-medium text-orange-700">No organizations found</span>
                    <span className="text-sm text-orange-600">[No organizations match your criteria]</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      {tooltipOrg && (
        <TenantOrganizationDetailsTooltip
          organization={tooltipOrg}
          anchorRect={tooltipAnchor}
          serialNumber={tooltipRowIndex >= 0 ? startItem + tooltipRowIndex : undefined}
          onClose={closeTooltip}
          onTooltipMouseEnter={cancelTooltipClose}
          onTooltipMouseLeave={scheduleTooltipClose}
        />
      )}

      {/* Pagination Controls - Always visible, matching admin page style */}
      <div className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
          {/* Previous Button */}
          <button
            onClick={() => setCurrentPage(prev => prev - 1)}
            disabled={!hasPrevPage || loading}
            className="px-3 sm:px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
            title="Previous Page"
            aria-label="Previous Page"
            type="button"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Previous</span>
          </button>

          {/* Page Info */}
          <div className="px-2 sm:px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
            <span className="text-xs sm:text-sm font-bold text-blue-700">
              Page <span className="text-blue-600">{currentPage + 1}</span> of <span className="text-blue-600">{totalPages || 1}</span>
            </span>
          </div>

          {/* Next Button */}
          <button
            onClick={() => setCurrentPage(prev => prev + 1)}
            disabled={!hasNextPage || loading}
            className="px-3 sm:px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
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

        {/* Item Count Text */}
        <div className="text-center mt-3">
          {totalCount > 0 ? (
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Showing <span className="font-bold text-blue-600 dark:text-blue-400">{startItem}</span> to <span className="font-bold text-blue-600 dark:text-blue-400">{endItem}</span> of <span className="font-bold text-blue-600 dark:text-blue-400">{totalCount}</span> organizations
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-orange-700">No organizations found</span>
              <span className="text-sm text-orange-600">[No organizations match your criteria]</span>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
