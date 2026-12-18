'use client';

import { stageFileIfLarge } from '@/lib/media/directMediaUpload';
import React, { useState, useEffect, useRef } from 'react';
import { FaPlus, FaSearch, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { useAuth } from '@clerk/nextjs';
import DataTable, { Column } from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/Modal';
import AdminNavigation from '@/components/AdminNavigation';
import type { TenantAssociateOrBusinessPartnerDTO } from '@/types';
import {
  fetchTenantAssociateOrBusinessPartnersServer,
  createTenantAssociateOrBusinessPartnerServer,
  updateTenantAssociateOrBusinessPartnerServer,
  deleteTenantAssociateOrBusinessPartnerServer,
  uploadTenantAssociateOrBusinessPartnerLogoServer,
  uploadTenantAssociateOrBusinessPartnerBannerServer,
  uploadTenantAssociateOrBusinessPartnerHeroServer,
} from './ApiServerActions';
import { useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';
import AdminFilterToolbar from '@/components/admin/AdminFilterToolbar';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import { IMAGE_MAX_BYTES, IMAGE_TOO_LARGE_MESSAGE } from '@/lib/media/uploadLimits';

const ASSOCIATE_TYPES = ['PARTNER', 'REFERRAL', 'VENDOR', 'PROFESSIONAL'] as const;

const emptyForm = (): Partial<TenantAssociateOrBusinessPartnerDTO> => ({
  name: '',
  associateOrBusinessPartnerType: '',
  companyName: '',
  tagline: '',
  description: '',
  websiteUrl: '',
  contactEmail: '',
  contactPhone: '',
  logoUrl: '',
  bannerImageUrl: '',
  heroImageUrl: '',
  isActive: true,
  priorityRanking: 0,
});

type AssociateImageKind = 'logo' | 'banner' | 'hero';

export default function TenantAssociateOrBusinessPartnersPage() {
  const { userId } = useAuth();
  const tenantId = useAdminTenantId();

  const [associates, setAssociates] = useState<TenantAssociateOrBusinessPartnerDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(0);
  const [pageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedAssociate, setSelectedAssociate] = useState<TenantAssociateOrBusinessPartnerDTO | null>(null);

  const [formData, setFormData] = useState<Partial<TenantAssociateOrBusinessPartnerDTO>>(emptyForm());
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const [pendingBannerFile, setPendingBannerFile] = useState<File | null>(null);
  const [pendingHeroFile, setPendingHeroFile] = useState<File | null>(null);
  const [imageUploading, setImageUploading] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('');
  const [filterActive, setFilterActive] = useState<string>('all');
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const listQueryKey = `${debouncedSearch}|${filterType}|${filterActive}|${tenantId ?? ''}`;
  const listQueryKeyRef = useRef(listQueryKey);

  useEffect(() => {
    if (!userId) return;
    if (listQueryKeyRef.current !== listQueryKey) {
      listQueryKeyRef.current = listQueryKey;
      if (page !== 0) {
        setPage(0);
        return;
      }
    }
    void loadAssociates();
  }, [userId, page, listQueryKey]);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const loadAssociates = async () => {
    try {
      setLoading(true);
      setError(null);
      const isActive =
        filterActive === 'active' ? true : filterActive === 'inactive' ? false : null;
      const result = await fetchTenantAssociateOrBusinessPartnersServer(page, pageSize, tenantId, {
        search: debouncedSearch,
        associateOrBusinessPartnerType: filterType || undefined,
        isActive,
      });
      setAssociates(result.data || []);
      setTotalCount(result.totalCount || 0);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load associates or business partners';
      setError(message);
      setToastMessage({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData(emptyForm());
    setPendingLogoFile(null);
    setPendingBannerFile(null);
    setPendingHeroFile(null);
  };

  const handleCreate = async () => {
    if (!formData.name?.trim()) {
      setToastMessage({ type: 'error', message: 'Name is required' });
      return;
    }
    if (!formData.associateOrBusinessPartnerType?.trim()) {
      setToastMessage({ type: 'error', message: 'Type is required' });
      return;
    }
    try {
      setLoading(true);
      const payload: Omit<TenantAssociateOrBusinessPartnerDTO, 'id' | 'createdAt' | 'updatedAt'> = {
        name: formData.name!.trim(),
        associateOrBusinessPartnerType: formData.associateOrBusinessPartnerType!.trim(),
        companyName: formData.companyName?.trim() || undefined,
        tagline: formData.tagline?.trim() || undefined,
        description: formData.description?.trim() || undefined,
        websiteUrl: formData.websiteUrl?.trim() || undefined,
        contactEmail: formData.contactEmail?.trim() || undefined,
        contactPhone: formData.contactPhone?.trim() || undefined,
        logoUrl:
          formData.logoUrl?.trim() && !formData.logoUrl.startsWith('blob:')
            ? formData.logoUrl.trim()
            : undefined,
        bannerImageUrl:
          formData.bannerImageUrl?.trim() && !formData.bannerImageUrl.startsWith('blob:')
            ? formData.bannerImageUrl.trim()
            : undefined,
        heroImageUrl:
          formData.heroImageUrl?.trim() && !formData.heroImageUrl.startsWith('blob:')
            ? formData.heroImageUrl.trim()
            : undefined,
        isActive: formData.isActive ?? true,
        priorityRanking: formData.priorityRanking ?? 0,
      };
      const created = await createTenantAssociateOrBusinessPartnerServer(payload, tenantId);
      if (created.id) {
        const deferredUploads: Array<{
          kind: AssociateImageKind;
          file: File;
          upload: typeof uploadTenantAssociateOrBusinessPartnerLogoServer;
        }> = [];
        if (pendingLogoFile) {
          deferredUploads.push({
            kind: 'logo',
            file: pendingLogoFile,
            upload: uploadTenantAssociateOrBusinessPartnerLogoServer,
          });
        }
        if (pendingBannerFile) {
          deferredUploads.push({
            kind: 'banner',
            file: pendingBannerFile,
            upload: uploadTenantAssociateOrBusinessPartnerBannerServer,
          });
        }
        if (pendingHeroFile) {
          deferredUploads.push({
            kind: 'hero',
            file: pendingHeroFile,
            upload: uploadTenantAssociateOrBusinessPartnerHeroServer,
          });
        }
        for (const item of deferredUploads) {
          try {
            const staged = await stageFileIfLarge(item.file);
            await item.upload(created.id, staged, tenantId);
          } catch (uploadErr: unknown) {
            const msg = uploadErr instanceof Error ? uploadErr.message : `${item.kind} upload failed`;
            setToastMessage({
              type: 'error',
              message: `Associate created, but ${item.kind} upload failed: ${msg}`,
            });
            setIsCreateModalOpen(false);
            resetForm();
            await loadAssociates();
            return;
          }
        }
      }
      setIsCreateModalOpen(false);
      resetForm();
      setToastMessage({ type: 'success', message: 'Associate created successfully' });
      await loadAssociates();
    } catch (err: unknown) {
      setToastMessage({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to create associate',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedAssociate?.id) return;
    if (!formData.name?.trim() || !formData.associateOrBusinessPartnerType?.trim()) {
      setToastMessage({ type: 'error', message: 'Name and type are required' });
      return;
    }
    try {
      setLoading(true);
      await updateTenantAssociateOrBusinessPartnerServer(selectedAssociate.id, formData, tenantId);
      setIsEditModalOpen(false);
      setSelectedAssociate(null);
      resetForm();
      setToastMessage({ type: 'success', message: 'Associate updated successfully' });
      await loadAssociates();
    } catch (err: unknown) {
      setToastMessage({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to update associate',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedAssociate?.id) return;
    try {
      setLoading(true);
      await deleteTenantAssociateOrBusinessPartnerServer(selectedAssociate.id);
      setIsDeleteModalOpen(false);
      setSelectedAssociate(null);
      setToastMessage({ type: 'success', message: 'Associate deleted successfully' });
      await loadAssociates();
    } catch (err: unknown) {
      setToastMessage({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to delete associate',
      });
    } finally {
      setLoading(false);
    }
  };

  const openViewModal = (associate: TenantAssociateOrBusinessPartnerDTO) => {
    setSelectedAssociate(associate);
    setIsViewModalOpen(true);
  };

  const openEditModal = (associate: TenantAssociateOrBusinessPartnerDTO) => {
    setSelectedAssociate(associate);
    setFormData({ ...associate });
    setPendingLogoFile(null);
    setPendingBannerFile(null);
    setPendingHeroFile(null);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (associate: TenantAssociateOrBusinessPartnerDTO) => {
    setSelectedAssociate(associate);
    setIsDeleteModalOpen(true);
  };

  const handleImageFile = async (file: File, kind: AssociateImageKind, forCreate: boolean) => {
    if (!file.type.startsWith('image/')) {
      setToastMessage({ type: 'error', message: 'Please select an image file' });
      return;
    }
    if (file.size > IMAGE_MAX_BYTES) {
      setToastMessage({ type: 'error', message: IMAGE_TOO_LARGE_MESSAGE });
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    if (forCreate) {
      if (kind === 'logo') {
        setPendingLogoFile(file);
        setFormData((prev) => ({ ...prev, logoUrl: previewUrl }));
      } else if (kind === 'banner') {
        setPendingBannerFile(file);
        setFormData((prev) => ({ ...prev, bannerImageUrl: previewUrl }));
      } else {
        setPendingHeroFile(file);
        setFormData((prev) => ({ ...prev, heroImageUrl: previewUrl }));
      }
      return;
    }
    if (!selectedAssociate?.id) return;
    try {
      setImageUploading(true);
      const staged = await stageFileIfLarge(file);
      const uploadFn =
        kind === 'logo'
          ? uploadTenantAssociateOrBusinessPartnerLogoServer
          : kind === 'banner'
            ? uploadTenantAssociateOrBusinessPartnerBannerServer
            : uploadTenantAssociateOrBusinessPartnerHeroServer;
      const updated = await uploadFn(selectedAssociate.id, staged, tenantId);
      setFormData((prev) => ({
        ...prev,
        logoUrl: updated.logoUrl,
        bannerImageUrl: updated.bannerImageUrl,
        heroImageUrl: updated.heroImageUrl,
      }));
      setToastMessage({
        type: 'success',
        message: `${kind.charAt(0).toUpperCase()}${kind.slice(1)} uploaded`,
      });
    } catch (err: unknown) {
      setToastMessage({
        type: 'error',
        message: err instanceof Error ? err.message : `${kind} upload failed`,
      });
    } finally {
      setImageUploading(false);
    }
  };

  const handleSort = (key: string, direction: 'asc' | 'desc') => {
    setSortKey(key);
    setSortDirection(direction);
  };

  const sortedAssociates = [...associates].sort((a, b) => {
    if (!sortKey) return 0;
    const aVal = a[sortKey as keyof TenantAssociateOrBusinessPartnerDTO];
    const bVal = b[sortKey as keyof TenantAssociateOrBusinessPartnerDTO];
    if (aVal === undefined || aVal === null) return 1;
    if (bVal === undefined || bVal === null) return -1;
    if (sortDirection === 'asc') return aVal > bVal ? 1 : -1;
    return aVal < bVal ? 1 : -1;
  });

  const columns: Column<TenantAssociateOrBusinessPartnerDTO>[] = [
    { key: 'name', label: 'Name', sortable: true, render: (value) => value || '-' },
    {
      key: 'associateOrBusinessPartnerType',
      label: 'Type',
      sortable: true,
      render: (value) => value || '-',
    },
    { key: 'companyName', label: 'Company', sortable: true, render: (value) => value || '-' },
    { key: 'priorityRanking', label: 'Priority', sortable: true, render: (value) => value ?? 0 },
    {
      key: 'isActive',
      label: 'Status',
      sortable: true,
      render: (value) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            value ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
          }`}
        >
          {value ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const isPrevDisabled = page === 0 || loading;
  const isNextDisabled = page >= totalPages - 1 || loading;

  if (!userId) {
    return (
      <div className="flex justify-center items-center h-screen">
        <p className="font-body text-lg text-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <div className="w-full px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8">
        <AdminNavigation currentPage="associate-or-business-partners" />
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 space-y-6">
        <AdminBreadcrumb
          accent="indigo-teal"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Associates & Partners', tone: 'teal' },
          ]}
        />

        <AdminPageHero
          tone="indigo-teal"
          className="mb-0"
          badges={[
            { label: 'Directory', tone: 'teal', uppercase: true },
            { label: `${totalCount} ${totalCount === 1 ? 'partner' : 'partners'}`, tone: 'indigo' },
          ]}
          title="Associates or Business Partners"
          description="Manage partners, referrals, vendors, and business partners shown on the public site."
          actions={
            <button
              onClick={() => {
                resetForm();
                setIsCreateModalOpen(true);
              }}
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Add Associate or Business Partner"
              aria-label="Add Associate or Business Partner"
              type="button"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                <FaPlus className="w-5 h-5 text-indigo-600" />
              </div>
              <span className="font-semibold text-indigo-700 text-sm sm:text-base">
                Add Partner
              </span>
            </button>
          }
        />

        {toastMessage && (
          <div
            className={`p-3 sm:p-4 rounded-xl text-xs sm:text-sm ${
              toastMessage.type === 'success'
                ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300'
                : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
            }`}
          >
            {toastMessage.message}
          </div>
        )}

        {error && !loading && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
        )}

        <AdminViewSectionCard
          title="Search & Filters"
          subtitle="Filter partners by tenant, keyword, type, or active status"
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          }
        >
          <AdminFilterToolbar>
            <AdminTenantFilterField className="w-full" />
            <div className="w-full min-w-0">
              <div className="relative">
                <FaSearch className="pointer-events-none absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500" />
                <input
                  type="text"
                  placeholder="Search associates or business partners..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-10 py-2.5 border-2 border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                {searchTerm ? (
                  <SearchFieldClearButton
                    label="Clear associate or business partner search"
                    onClear={() => setSearchTerm('')}
                  />
                ) : null}
              </div>
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full border-2 border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="">All types</option>
              {ASSOCIATE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}
              className="w-full border-2 border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>

            <button
              onClick={() => {
                resetForm();
                setIsCreateModalOpen(true);
              }}
              className="w-full h-14 rounded-xl bg-blue-100 hover:bg-blue-200 dark:bg-blue-900 dark:hover:bg-blue-800 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Add Associate or Business Partner"
              aria-label="Add Associate or Business Partner"
              type="button"
            >
              <div className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-blue-200 dark:bg-blue-700 flex items-center justify-center">
                <FaPlus className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-300" />
              </div>
              <span className="font-semibold text-blue-700 dark:text-blue-300 text-base">
                Add Associate or Business Partner
              </span>
            </button>
          </AdminFilterToolbar>
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Partner Directory"
          subtitle="View, edit, reorder priority, or remove partner listings"
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
          bodyClassName="p-0"
        >
        <div className="hidden md:block bg-white dark:bg-gray-800 overflow-hidden">
          <DataTable
            data={sortedAssociates}
            columns={columns}
            loading={loading}
            onSort={handleSort}
            sortKey={sortKey}
            sortDirection={sortDirection}
            onView={(associate) => openViewModal(associate)}
            onEdit={(associate) => openEditModal(associate)}
            onDelete={(associate) => openDeleteModal(associate)}
            emptyMessage="No associates or business partners found"
          />
        </div>
        </AdminViewSectionCard>

        <AdminMobileCardList>
          {loading ? (
            <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
              Loading associates or business partners…
            </div>
          ) : sortedAssociates.length > 0 ? (
            sortedAssociates.map((associate) => (
              <article
                key={associate.id}
                className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <h3 className="text-base font-bold text-gray-900 break-words min-w-0 flex-1">
                    {associate.name || 'Unnamed associate'}
                  </h3>
                  <span
                    className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full shrink-0 ${
                      associate.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {associate.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-4">
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Type</dt>
                    <dd className="break-words">{associate.associateOrBusinessPartnerType || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Company</dt>
                    <dd className="break-words">{associate.companyName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-indigo-800 uppercase">Priority</dt>
                    <dd>{associate.priorityRanking ?? '—'}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <AdminLabeledIconButton
                    label="View"
                    intent="view"
                    size="sm"
                    onClick={() => openViewModal(associate)}
                  />
                  <AdminLabeledIconButton
                    label="Edit"
                    intent="edit"
                    size="sm"
                    onClick={() => openEditModal(associate)}
                  />
                  <AdminLabeledIconButton
                    label="Delete"
                    intent="delete"
                    size="sm"
                    onClick={() => openDeleteModal(associate)}
                  />
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
              No associates or business partners found
            </div>
          )}
        </AdminMobileCardList>

        <div className="mt-8">
          <div className="flex justify-between items-center">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={isPrevDisabled}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105"
              type="button"
              aria-label="Previous Page"
            >
              <FaChevronLeft className="w-5 h-5" />
              <span>Previous</span>
            </button>
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm font-bold text-blue-700">
                Page <span className="text-blue-600">{page + 1}</span> of{' '}
                <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={isNextDisabled}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105"
              type="button"
              aria-label="Next Page"
            >
              <span>Next</span>
              <FaChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          resetForm();
        }}
        title="Add Associate or Business Partner"
        size="xl"
      >
        <AssociateForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleCreate}
          loading={loading}
          submitText="Create"
          imageUploading={imageUploading}
          onImageFile={(file, kind) => void handleImageFile(file, kind, true)}
          deferImages
        />
      </Modal>

      <Modal
        isOpen={isViewModalOpen}
        onClose={() => {
          setIsViewModalOpen(false);
          setSelectedAssociate(null);
        }}
        title="Partner details"
        size="xl"
      >
        {selectedAssociate ? (
          <AssociateViewPanel
            associate={selectedAssociate}
            onEdit={() => {
              setIsViewModalOpen(false);
              openEditModal(selectedAssociate);
            }}
            onClose={() => {
              setIsViewModalOpen(false);
              setSelectedAssociate(null);
            }}
          />
        ) : null}
      </Modal>

      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedAssociate(null);
          resetForm();
        }}
        title="Edit Associate or Business Partner"
        size="xl"
      >
        <AssociateForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleEdit}
          loading={loading}
          submitText="Save Changes"
          imageUploading={imageUploading}
          onImageFile={(file, kind) => void handleImageFile(file, kind, false)}
        />
      </Modal>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedAssociate(null);
        }}
        onConfirm={handleDelete}
        title="Delete Associate or Business Partner"
        message={`Delete "${selectedAssociate?.name ?? 'this record'}"? This cannot be undone.`}
        confirmText="Delete"
      />
    </AdminPageShell>
  );
}

function AssociateViewPanel({
  associate,
  onEdit,
  onClose,
}: {
  associate: TenantAssociateOrBusinessPartnerDTO;
  onEdit: () => void;
  onClose: () => void;
}) {
  const previewImage = associate.bannerImageUrl || associate.logoUrl || associate.heroImageUrl || '';
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: 'Name', value: associate.name },
    { label: 'Type', value: associate.associateOrBusinessPartnerType },
    { label: 'Company', value: associate.companyName || '—' },
    { label: 'Tagline', value: associate.tagline || '—' },
    {
      label: 'Status',
      value: (
        <span
          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
            associate.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {associate.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    { label: 'Priority', value: associate.priorityRanking ?? 0 },
    { label: 'Contact email', value: associate.contactEmail || '—' },
    { label: 'Contact phone', value: associate.contactPhone || '—' },
    {
      label: 'Website',
      value: associate.websiteUrl ? (
        <a
          href={associate.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:underline break-all"
        >
          {associate.websiteUrl}
        </a>
      ) : (
        '—'
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {previewImage ? (
        <div className="rounded-xl border border-border bg-muted/40 p-4 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImage}
            alt={associate.name}
            className="max-h-40 w-auto object-contain"
          />
        </div>
      ) : null}

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {row.label}
            </dt>
            <dd className="mt-1 text-sm text-foreground break-words">{row.value}</dd>
          </div>
        ))}
      </dl>

      {associate.description ? (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
            Description
          </h3>
          <p className="text-sm text-foreground whitespace-pre-wrap">{associate.description}</p>
        </div>
      ) : null}

      {(associate.logoUrl || associate.bannerImageUrl || associate.heroImageUrl) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Logo', url: associate.logoUrl },
            { label: 'Banner', url: associate.bannerImageUrl },
            { label: 'Hero', url: associate.heroImageUrl },
          ]
            .filter((item) => item.url)
            .map((item) => (
              <div key={item.label} className="rounded-lg border border-border bg-white p-3">
                <p className="text-xs font-semibold text-muted-foreground mb-2">{item.label}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url!}
                  alt={`${associate.name} ${item.label}`}
                  className="h-16 w-full object-contain"
                />
              </div>
            ))}
        </div>
      )}

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold transition-all"
        >
          Close
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
        >
          Edit
        </button>
      </div>
    </div>
  );
}

type AssociateFormProps = {
  formData: Partial<TenantAssociateOrBusinessPartnerDTO>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<TenantAssociateOrBusinessPartnerDTO>>>;
  onSubmit: () => void;
  loading: boolean;
  submitText: string;
  imageUploading: boolean;
  onImageFile: (file: File, kind: AssociateImageKind) => void;
  deferImages?: boolean;
};

function AssociateForm({
  formData,
  setFormData,
  onSubmit,
  loading,
  submitText,
  imageUploading,
  onImageFile,
  deferImages = false,
}: AssociateFormProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData((prev) => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else if (type === 'number') {
      setFormData((prev) => ({ ...prev, [name]: Number(value) }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-6"
    >
      <section className="rounded-2xl border-2 border-blue-200 bg-blue-50 p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Name *</label>
            <input
              type="text"
              name="name"
              value={formData.name || ''}
              onChange={handleChange}
              required
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Type *</label>
            <select
              name="associateOrBusinessPartnerType"
              value={formData.associateOrBusinessPartnerType || ''}
              onChange={handleChange}
              required
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            >
              <option value="">Select type</option>
              {ASSOCIATE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Company</label>
            <input
              type="text"
              name="companyName"
              value={formData.companyName || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Priority ranking</label>
            <input
              type="number"
              name="priorityRanking"
              value={formData.priorityRanking ?? 0}
              onChange={handleChange}
              min={0}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
            <p className="mt-1 text-xs text-muted-foreground">Lower numbers appear first.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Contact email</label>
            <input
              type="email"
              name="contactEmail"
              value={formData.contactEmail || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Contact phone</label>
            <input
              type="tel"
              name="contactPhone"
              value={formData.contactPhone || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-foreground mb-1">Website URL</label>
            <input
              type="url"
              name="websiteUrl"
              value={formData.websiteUrl || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
              placeholder="https://example.com"
            />
          </div>
          <div className="flex items-center">
            <input
              type="checkbox"
              name="isActive"
              checked={formData.isActive ?? true}
              onChange={handleChange}
              className="h-4 w-4"
            />
            <label className="ml-2 text-sm">Active</label>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border-2 border-teal-200 bg-teal-50 p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-teal-800 mb-1">Tagline</label>
          <input
            type="text"
            name="tagline"
            value={formData.tagline || ''}
            onChange={handleChange}
            maxLength={500}
            className="w-full border border-border rounded-lg px-3 py-2 bg-input"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-teal-800 mb-1">Description</label>
          <textarea
            name="description"
            value={formData.description || ''}
            onChange={handleChange}
            rows={4}
            className="w-full border border-border rounded-lg px-3 py-2 bg-input"
          />
        </div>
      </section>

      <section className="rounded-2xl border-2 border-indigo-200 bg-indigo-50 p-5 space-y-6">
        <div className="rounded-lg border border-indigo-200 bg-white/70 px-3 py-2 text-xs text-indigo-800 space-y-1">
          <p className="font-semibold text-indigo-900">Images upload to S3 (portable URLs)</p>
          <p>
            Choose a file for logo, banner, or hero — the API stores an HTTPS media URL on the
            partner row. Do not paste <code className="font-mono">localhost</code> or relative
            paths; those break on other machines and in SQL exports.
          </p>
          <p>
            Homepage cards use the <strong>logo</strong>; the public partners list prefers the{' '}
            <strong>banner</strong> (falls back to logo).
          </p>
        </div>
        <div>
          <h3 className="font-semibold text-indigo-800 mb-1">Logo</h3>
          <p className="text-xs text-indigo-700 mb-3">
            Shown on the homepage Associates or Business Partners section.
          </p>
          {formData.logoUrl && (
            <div className="mb-3 space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={formData.logoUrl}
                alt=""
                className="h-20 w-auto object-contain rounded border border-indigo-200 bg-white p-1"
              />
              {!formData.logoUrl.startsWith('blob:') && (
                <p className="text-[11px] text-indigo-600 break-all font-mono">{formData.logoUrl}</p>
              )}
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            disabled={loading || imageUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImageFile(file, 'logo');
              e.target.value = '';
            }}
            className="block w-full text-sm"
          />
        </div>

        <div>
          <h3 className="font-semibold text-amber-800 mb-1">Banner (list card)</h3>
          <p className="text-xs text-amber-800 mb-3">
            Preferred image on the public /associate-or-business-partners catalog cards.
          </p>
          {formData.bannerImageUrl && (
            <div className="mb-3 space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={formData.bannerImageUrl}
                alt=""
                className="h-32 w-auto object-contain rounded border border-amber-200 bg-white p-1"
              />
              {!formData.bannerImageUrl.startsWith('blob:') && (
                <p className="text-[11px] text-amber-700 break-all font-mono">
                  {formData.bannerImageUrl}
                </p>
              )}
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            disabled={loading || imageUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImageFile(file, 'banner');
              e.target.value = '';
            }}
            className="block w-full text-sm"
          />
        </div>

        <div>
          <h3 className="font-semibold text-purple-800 mb-1">Hero image</h3>
          <p className="text-xs text-purple-800 mb-3">Optional wide image; stored as heroImageUrl.</p>
          {formData.heroImageUrl && (
            <div className="mb-3 space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={formData.heroImageUrl}
                alt=""
                className="h-24 w-auto object-contain rounded border border-purple-200 bg-white p-1"
              />
              {!formData.heroImageUrl.startsWith('blob:') && (
                <p className="text-[11px] text-purple-700 break-all font-mono">
                  {formData.heroImageUrl}
                </p>
              )}
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            disabled={loading || imageUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImageFile(file, 'hero');
              e.target.value = '';
            }}
            className="block w-full text-sm"
          />
        </div>

        {deferImages && (
          <p className="text-xs text-indigo-700">
            Images upload to S3 after you create the associate or business partner.
          </p>
        )}
        {!deferImages && imageUploading && (
          <p className="text-xs text-indigo-700">Uploading image to S3…</p>
        )}
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || imageUploading}
          className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {submitText}
        </button>
      </div>
    </form>
  );
}