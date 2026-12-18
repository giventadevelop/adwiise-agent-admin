'use client';

import { stageFileIfLarge } from '@/lib/media/directMediaUpload';
import React, { useState, useEffect, useRef } from 'react';
import { FaPlus, FaSearch, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { useAuth } from '@clerk/nextjs';
import DataTable, { Column } from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/Modal';
import AdminNavigation from '@/components/AdminNavigation';
import type { TenantClientTestimonialDTO } from '@/types';
import {
  fetchTenantClientTestimonialsServer,
  createTenantClientTestimonialServer,
  updateTenantClientTestimonialServer,
  deleteTenantClientTestimonialServer,
  uploadTenantClientTestimonialPhotoServer,
  uploadTenantClientTestimonialBannerServer,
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

const SERVICE_FOCUSES = ['Retirement', 'Tax-aware', 'Estate', 'Insurance', 'Investments', 'Business'] as const;

const emptyForm = (): Partial<TenantClientTestimonialDTO> => ({
  clientName: '',
  clientRoleTitle: '',
  companyName: '',
  quote: '',
  storyBody: '',
  serviceFocus: '',
  rating: undefined,
  photoUrl: '',
  bannerImageUrl: '',
  sourceLabel: '',
  sourceUrl: '',
  testimonialDate: '',
  isFeatured: false,
  isActive: true,
  priorityRanking: 0,
});

type ImageKind = 'photo' | 'banner';

export default function TenantClientTestimonialsPage() {
  const { userId } = useAuth();
  const tenantId = useAdminTenantId();

  const [items, setItems] = useState<TenantClientTestimonialDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<TenantClientTestimonialDTO | null>(null);

  const [formData, setFormData] = useState<Partial<TenantClientTestimonialDTO>>(emptyForm());
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [pendingBannerFile, setPendingBannerFile] = useState<File | null>(null);
  const [imageUploading, setImageUploading] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterFocus, setFilterFocus] = useState('');
  const [filterActive, setFilterActive] = useState('all');
  const [sortKey, setSortKey] = useState('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const listQueryKey = `${debouncedSearch}|${filterFocus}|${filterActive}|${tenantId ?? ''}`;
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
    void loadItems();
  }, [userId, page, listQueryKey]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const loadItems = async () => {
    try {
      setLoading(true);
      setError(null);
      const isActive = filterActive === 'active' ? true : filterActive === 'inactive' ? false : null;
      const result = await fetchTenantClientTestimonialsServer(page, pageSize, tenantId, {
        search: debouncedSearch,
        serviceFocus: filterFocus || undefined,
        isActive,
      });
      setItems(result.data || []);
      setTotalCount(result.totalCount || 0);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load client testimonials';
      setError(message);
      setToastMessage({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData(emptyForm());
    setPendingPhotoFile(null);
    setPendingBannerFile(null);
  };

  const handleCreate = async () => {
    if (!formData.clientName?.trim()) {
      setToastMessage({ type: 'error', message: 'Client name is required' });
      return;
    }
    if (!formData.quote?.trim()) {
      setToastMessage({ type: 'error', message: 'Quote is required' });
      return;
    }
    try {
      setLoading(true);
      const payload: Omit<TenantClientTestimonialDTO, 'id' | 'createdAt' | 'updatedAt'> = {
        clientName: formData.clientName!.trim(),
        clientRoleTitle: formData.clientRoleTitle?.trim() || undefined,
        companyName: formData.companyName?.trim() || undefined,
        quote: formData.quote!.trim(),
        storyBody: formData.storyBody?.trim() || undefined,
        serviceFocus: formData.serviceFocus?.trim() || undefined,
        rating: formData.rating ?? undefined,
        photoUrl:
          formData.photoUrl?.trim() && !formData.photoUrl.startsWith('blob:')
            ? formData.photoUrl.trim()
            : undefined,
        bannerImageUrl:
          formData.bannerImageUrl?.trim() && !formData.bannerImageUrl.startsWith('blob:')
            ? formData.bannerImageUrl.trim()
            : undefined,
        sourceLabel: formData.sourceLabel?.trim() || undefined,
        sourceUrl: formData.sourceUrl?.trim() || undefined,
        testimonialDate: formData.testimonialDate?.trim() || undefined,
        isFeatured: formData.isFeatured ?? false,
        isActive: formData.isActive ?? true,
        priorityRanking: formData.priorityRanking ?? 0,
      };
      const created = await createTenantClientTestimonialServer(payload, tenantId);
      if (created.id) {
        const uploads: Array<{ kind: ImageKind; file: File; upload: typeof uploadTenantClientTestimonialPhotoServer }> =
          [];
        if (pendingPhotoFile) {
          uploads.push({ kind: 'photo', file: pendingPhotoFile, upload: uploadTenantClientTestimonialPhotoServer });
        }
        if (pendingBannerFile) {
          uploads.push({ kind: 'banner', file: pendingBannerFile, upload: uploadTenantClientTestimonialBannerServer });
        }
        for (const item of uploads) {
          try {
            const staged = await stageFileIfLarge(item.file);
            await item.upload(created.id, staged, tenantId);
          } catch (uploadErr: unknown) {
            const msg = uploadErr instanceof Error ? uploadErr.message : `${item.kind} upload failed`;
            setToastMessage({ type: 'error', message: `Created, but ${item.kind} upload failed: ${msg}` });
            setIsCreateModalOpen(false);
            resetForm();
            await loadItems();
            return;
          }
        }
      }
      setIsCreateModalOpen(false);
      resetForm();
      setToastMessage({ type: 'success', message: 'Testimonial created successfully' });
      await loadItems();
    } catch (err: unknown) {
      setToastMessage({ type: 'error', message: err instanceof Error ? err.message : 'Failed to create testimonial' });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedItem?.id) return;
    if (!formData.clientName?.trim() || !formData.quote?.trim()) {
      setToastMessage({ type: 'error', message: 'Client name and quote are required' });
      return;
    }
    try {
      setLoading(true);
      await updateTenantClientTestimonialServer(selectedItem.id, formData, tenantId);
      setIsEditModalOpen(false);
      setSelectedItem(null);
      resetForm();
      setToastMessage({ type: 'success', message: 'Testimonial updated successfully' });
      await loadItems();
    } catch (err: unknown) {
      setToastMessage({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update testimonial' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem?.id) return;
    try {
      setLoading(true);
      await deleteTenantClientTestimonialServer(selectedItem.id);
      setIsDeleteModalOpen(false);
      setSelectedItem(null);
      setToastMessage({ type: 'success', message: 'Testimonial deleted successfully' });
      await loadItems();
    } catch (err: unknown) {
      setToastMessage({ type: 'error', message: err instanceof Error ? err.message : 'Failed to delete testimonial' });
    } finally {
      setLoading(false);
    }
  };

  const openEditModal = (item: TenantClientTestimonialDTO) => {
    setSelectedItem(item);
    setFormData({ ...item });
    setPendingPhotoFile(null);
    setPendingBannerFile(null);
    setIsEditModalOpen(true);
  };

  const handleImageFile = async (file: File, kind: ImageKind, forCreate: boolean) => {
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
      if (kind === 'photo') {
        setPendingPhotoFile(file);
        setFormData((prev) => ({ ...prev, photoUrl: previewUrl }));
      } else {
        setPendingBannerFile(file);
        setFormData((prev) => ({ ...prev, bannerImageUrl: previewUrl }));
      }
      return;
    }
    if (!selectedItem?.id) return;
    try {
      setImageUploading(true);
      const staged = await stageFileIfLarge(file);
      const uploadFn =
        kind === 'photo' ? uploadTenantClientTestimonialPhotoServer : uploadTenantClientTestimonialBannerServer;
      const updated = await uploadFn(selectedItem.id, staged, tenantId);
      setFormData((prev) => ({
        ...prev,
        photoUrl: updated.photoUrl,
        bannerImageUrl: updated.bannerImageUrl,
      }));
      setToastMessage({ type: 'success', message: `${kind} uploaded` });
    } catch (err: unknown) {
      setToastMessage({ type: 'error', message: err instanceof Error ? err.message : `${kind} upload failed` });
    } finally {
      setImageUploading(false);
    }
  };

  const sortedItems = [...items].sort((a, b) => {
    if (!sortKey) return 0;
    const aVal = a[sortKey as keyof TenantClientTestimonialDTO];
    const bVal = b[sortKey as keyof TenantClientTestimonialDTO];
    if (aVal === undefined || aVal === null) return 1;
    if (bVal === undefined || bVal === null) return -1;
    if (sortDirection === 'asc') return aVal > bVal ? 1 : -1;
    return aVal < bVal ? 1 : -1;
  });

  const columns: Column<TenantClientTestimonialDTO>[] = [
    { key: 'clientName', label: 'Client', sortable: true, render: (value) => value || '-' },
    { key: 'serviceFocus', label: 'Focus', sortable: true, render: (value) => value || '-' },
    {
      key: 'quote',
      label: 'Quote',
      sortable: false,
      render: (value) => {
        const text = typeof value === 'string' ? value : '';
        return text.length > 80 ? `${text.slice(0, 80)}…` : text || '-';
      },
    },
    { key: 'priorityRanking', label: 'Priority', sortable: true, render: (value) => value ?? 0 },
    {
      key: 'isFeatured',
      label: 'Featured',
      sortable: true,
      render: (value) => (value ? 'Yes' : 'No'),
    },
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
        <AdminNavigation currentPage="client-testimonials" />
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 space-y-6">
        <AdminBreadcrumb
          accent="emerald-teal"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Client Testimonials', tone: 'emerald' },
          ]}
        />

        <AdminPageHero
          tone="emerald-teal"
          className="mb-0"
          badges={[
            { label: 'Social Proof', tone: 'emerald', uppercase: true },
            { label: `${totalCount} ${totalCount === 1 ? 'testimonial' : 'testimonials'}`, tone: 'teal' },
          ]}
          title="Client Testimonials"
          description="Curate client stories for the public testimonials page and homepage carousel."
          actions={
            <button
              onClick={() => {
                resetForm();
                setIsCreateModalOpen(true);
              }}
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              type="button"
              title="Add Testimonial"
              aria-label="Add Testimonial"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                <FaPlus className="w-5 h-5 text-indigo-600" />
              </div>
              <span className="font-semibold text-indigo-700">Add Testimonial</span>
            </button>
          }
        />

        {toastMessage && (
          <div
            className={`p-3 sm:p-4 rounded-xl text-xs sm:text-sm ${
              toastMessage.type === 'success'
                ? 'bg-green-50 border border-green-200 text-green-700'
                : 'bg-red-50 border border-red-200 text-red-700'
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
          subtitle="Filter testimonials by tenant, keyword, service focus, or status"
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
                <FaSearch className="pointer-events-none absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search testimonials..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-10 py-2.5 border-2 border-gray-300 rounded-lg bg-white text-gray-900"
                />
                {searchTerm ? (
                  <SearchFieldClearButton label="Clear testimonial search" onClear={() => setSearchTerm('')} />
                ) : null}
              </div>
            </div>
            <select
              value={filterFocus}
              onChange={(e) => setFilterFocus(e.target.value)}
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2.5 bg-white"
            >
              <option value="">All focuses</option>
              {SERVICE_FOCUSES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}
              className="w-full border-2 border-gray-300 rounded-lg px-3 py-2.5 bg-white"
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
              className="w-full h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              type="button"
              title="Add Testimonial"
              aria-label="Add Testimonial"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <FaPlus className="w-6 h-6 text-blue-600" />
              </div>
              <span className="font-semibold text-blue-700">Add Testimonial</span>
            </button>
          </AdminFilterToolbar>
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Testimonials Directory"
          subtitle="Edit quotes, visibility, photos, or remove entries"
          tone={ADMIN_VIEW_TONES.emerald}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
          }
          bodyClassName="p-0"
        >
        <div className="hidden md:block bg-white overflow-hidden">
          <DataTable
            data={sortedItems}
            columns={columns}
            loading={loading}
            onSort={(key, direction) => {
              setSortKey(key);
              setSortDirection(direction);
            }}
            sortKey={sortKey}
            sortDirection={sortDirection}
            onEdit={(item) => openEditModal(item)}
            onDelete={(item) => {
              setSelectedItem(item);
              setIsDeleteModalOpen(true);
            }}
            emptyMessage="No client testimonials found"
          />
        </div>
        </AdminViewSectionCard>

        <AdminMobileCardList>
          {loading ? (
            <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
              Loading testimonials…
            </div>
          ) : sortedItems.length > 0 ? (
            sortedItems.map((item) => (
              <article key={item.id} className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <h3 className="text-base font-bold text-gray-900 break-words min-w-0 flex-1">
                    {item.clientName || 'Unnamed'}
                  </h3>
                  <span
                    className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full shrink-0 ${
                      item.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {item.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-sm text-gray-700 mb-3 line-clamp-3">{item.quote}</p>
                <div className="flex flex-wrap gap-2">
                  <AdminLabeledIconButton label="Edit" intent="edit" size="sm" onClick={() => openEditModal(item)} />
                  <AdminLabeledIconButton
                    label="Delete"
                    intent="delete"
                    size="sm"
                    onClick={() => {
                      setSelectedItem(item);
                      setIsDeleteModalOpen(true);
                    }}
                  />
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
              No client testimonials found
            </div>
          )}
        </AdminMobileCardList>

        <div className="mt-8">
          <div className="flex justify-between items-center">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={isPrevDisabled}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg border-2 border-blue-400 disabled:opacity-50 flex items-center gap-2"
              type="button"
            >
              <FaChevronLeft className="w-5 h-5" />
              <span>Previous</span>
            </button>
            <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg">
              <span className="text-sm font-bold text-blue-700">
                Page {page + 1} of {totalPages}
              </span>
            </div>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={isNextDisabled}
              className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg border-2 border-blue-400 disabled:opacity-50 flex items-center gap-2"
              type="button"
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
        title="Add Client Testimonial"
        size="xl"
      >
        <TestimonialForm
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
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedItem(null);
          resetForm();
        }}
        title="Edit Client Testimonial"
        size="xl"
      >
        <TestimonialForm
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
          setSelectedItem(null);
        }}
        onConfirm={handleDelete}
        title="Delete Client Testimonial"
        message={`Delete "${selectedItem?.clientName ?? 'this testimonial'}"? This cannot be undone.`}
        confirmText="Delete"
      />
    </AdminPageShell>
  );
}

type FormProps = {
  formData: Partial<TenantClientTestimonialDTO>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<TenantClientTestimonialDTO>>>;
  onSubmit: () => void;
  loading: boolean;
  submitText: string;
  imageUploading: boolean;
  onImageFile: (file: File, kind: ImageKind) => void;
  deferImages?: boolean;
};

function TestimonialForm({
  formData,
  setFormData,
  onSubmit,
  loading,
  submitText,
  imageUploading,
  onImageFile,
  deferImages = false,
}: FormProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData((prev) => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else if (type === 'number') {
      setFormData((prev) => ({ ...prev, [name]: value === '' ? undefined : Number(value) }));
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
            <label className="block text-sm font-medium mb-1">Client name *</label>
            <input
              type="text"
              name="clientName"
              value={formData.clientName || ''}
              onChange={handleChange}
              required
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Role / title</label>
            <input
              type="text"
              name="clientRoleTitle"
              value={formData.clientRoleTitle || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
              placeholder="e.g. Retiree, Business owner"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Company</label>
            <input
              type="text"
              name="companyName"
              value={formData.companyName || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Service focus</label>
            <select
              name="serviceFocus"
              value={formData.serviceFocus || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            >
              <option value="">Select focus</option>
              {SERVICE_FOCUSES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Rating (1–5)</label>
            <input
              type="number"
              name="rating"
              min={1}
              max={5}
              value={formData.rating ?? ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Priority ranking</label>
            <input
              type="number"
              name="priorityRanking"
              min={0}
              value={formData.priorityRanking ?? 0}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Testimonial date</label>
            <input
              type="date"
              name="testimonialDate"
              value={formData.testimonialDate || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
            />
          </div>
          <div className="flex items-center gap-6 pt-6">
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" checked={formData.isActive ?? true} onChange={handleChange} />
              Active
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isFeatured"
                checked={formData.isFeatured ?? false}
                onChange={handleChange}
              />
              Featured (homepage)
            </label>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border-2 border-teal-200 bg-teal-50 p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-teal-800 mb-1">Quote *</label>
          <textarea
            name="quote"
            value={formData.quote || ''}
            onChange={handleChange}
            required
            rows={3}
            className="w-full border border-border rounded-lg px-3 py-2 bg-input"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-teal-800 mb-1">Story body</label>
          <textarea
            name="storyBody"
            value={formData.storyBody || ''}
            onChange={handleChange}
            rows={5}
            className="w-full border border-border rounded-lg px-3 py-2 bg-input"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-teal-800 mb-1">Source label</label>
            <input
              type="text"
              name="sourceLabel"
              value={formData.sourceLabel || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
              placeholder="As featured in…"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-teal-800 mb-1">Source URL</label>
            <input
              type="url"
              name="sourceUrl"
              value={formData.sourceUrl || ''}
              onChange={handleChange}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input"
              placeholder="https://"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border-2 border-indigo-200 bg-indigo-50 p-5 space-y-6">
        <div>
          <h3 className="font-semibold text-indigo-800 mb-3">Photo</h3>
          {formData.photoUrl && (
            <div className="mb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={formData.photoUrl}
                alt=""
                className="h-20 w-20 object-cover rounded-full border border-indigo-200 bg-white"
              />
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            disabled={loading || imageUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImageFile(file, 'photo');
              e.target.value = '';
            }}
            className="block w-full text-sm"
          />
        </div>
        <div>
          <h3 className="font-semibold text-amber-800 mb-3">Banner</h3>
          {formData.bannerImageUrl && (
            <div className="mb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={formData.bannerImageUrl}
                alt=""
                className="h-32 w-auto object-contain rounded border border-amber-200 bg-white p-1"
              />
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
        {deferImages && <p className="text-xs text-indigo-700">Images upload after you create the testimonial.</p>}
        {!deferImages && imageUploading && <p className="text-xs text-indigo-700">Uploading image…</p>}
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
