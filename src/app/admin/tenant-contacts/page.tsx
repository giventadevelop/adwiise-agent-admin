'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useAuth } from '@clerk/nextjs';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import {
  AdminViewSectionCard,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import AdminLabeledIconButton, { AdminFormActionBar } from '@/components/admin/AdminLabeledIconButton';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import Modal from '@/components/ui/Modal';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import type { TenantContactDTO, TenantContactType } from '@/types';
import { useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';
import {
  createTenantContactServer,
  deleteTenantContactServer,
  fetchTenantContactsServer,
  updateTenantContactServer,
} from './ApiServerActions';

const CONTACT_TYPES: Array<{ value: TenantContactType; label: string }> = [
  { value: 'DEPARTMENT', label: 'Department' },
  { value: 'GENERAL', label: 'General Inquiry' },
  { value: 'SUPPORT', label: 'Customer Support' },
  { value: 'TECHNICAL', label: 'Tech Support' },
  { value: 'SALES', label: 'Sales' },
  { value: 'BILLING', label: 'Billing' },
  { value: 'EMERGENCY', label: 'Emergency' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HTTP_URL_REGEX = /^https?:\/\/.+/i;

interface ContactFormState {
  departmentName: string;
  contactType: string;
  contactPersonName: string;
  description: string;
  email: string;
  phone: string;
  tollFreePhone: string;
  whatsappUrl: string;
  chatUrl: string;
  chatLabel: string;
  websiteUrl: string;
  address: string;
  hoursText: string;
  isPublic: boolean;
  isActive: boolean;
  priorityRanking: number;
}

const EMPTY_FORM: ContactFormState = {
  departmentName: '',
  contactType: 'DEPARTMENT',
  contactPersonName: '',
  description: '',
  email: '',
  phone: '',
  tollFreePhone: '',
  whatsappUrl: '',
  chatUrl: '',
  chatLabel: '',
  websiteUrl: '',
  address: '',
  hoursText: '',
  isPublic: true,
  isActive: true,
  priorityRanking: 0,
};

function toFormState(item: TenantContactDTO): ContactFormState {
  return {
    departmentName: item.departmentName ?? '',
    contactType: item.contactType ?? 'DEPARTMENT',
    contactPersonName: item.contactPersonName ?? '',
    description: item.description ?? '',
    email: item.email ?? '',
    phone: item.phone ?? '',
    tollFreePhone: item.tollFreePhone ?? '',
    whatsappUrl: item.whatsappUrl ?? '',
    chatUrl: item.chatUrl ?? '',
    chatLabel: item.chatLabel ?? '',
    websiteUrl: item.websiteUrl ?? '',
    address: item.address ?? '',
    hoursText: item.hoursText ?? '',
    isPublic: item.isPublic ?? true,
    isActive: item.isActive ?? true,
    priorityRanking: typeof item.priorityRanking === 'number' ? item.priorityRanking : 0,
  };
}

function contactTypeLabel(type?: string): string {
  if (!type) return 'Department';
  const found = CONTACT_TYPES.find((t) => t.value === type.toUpperCase());
  return found ? found.label : type;
}

function hasAnyChannel(form: ContactFormState): boolean {
  return Boolean(
    form.email.trim() ||
      form.phone.trim() ||
      form.tollFreePhone.trim() ||
      form.whatsappUrl.trim() ||
      form.chatUrl.trim() ||
      form.websiteUrl.trim()
  );
}

export default function TenantContactsPage() {
  const { userId } = useAuth();
  const tenantId = useAdminTenantId();

  const [items, setItems] = useState<TenantContactDTO[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [currentPage, setCurrentPage] = useState(0);
  const pageSize = 10;

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TenantContactDTO | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<TenantContactDTO | null>(null);

  const [formData, setFormData] = useState<ContactFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formBannerError, setFormBannerError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>>({});

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchTenantContactsServer(currentPage, pageSize, tenantId, 'priorityRanking,asc');
      setItems(res.items);
      setTotalCount(res.totalCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load additional contacts');
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, tenantId]);

  useEffect(() => {
    if (userId) {
      void loadData();
    }
  }, [userId, loadData]);

  useEffect(() => {
    setCurrentPage(0);
  }, [tenantId]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'ALL' && (item.contactType || 'DEPARTMENT').toUpperCase() !== typeFilter) {
        return false;
      }
      if (activeFilter === 'ACTIVE' && !item.isActive) return false;
      if (activeFilter === 'INACTIVE' && item.isActive) return false;
      if (!q) return true;
      return [
        item.departmentName,
        item.contactType,
        item.contactPersonName,
        item.email,
        item.phone,
        item.tollFreePhone,
        item.description,
        item.tenantId,
      ].some((val) => (val ?? '').toLowerCase().includes(q));
    });
  }, [items, searchTerm, typeFilter, activeFilter]);

  const scrollToFirstError = (errorObj: Record<string, string>) => {
    const firstKey = Object.keys(errorObj)[0];
    const targetKey = firstKey === 'channels' ? 'email' : firstKey;
    const field = fieldRefs.current[targetKey];
    if (field) {
      field.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      setTimeout(() => {
        fieldRefs.current[targetKey]?.focus();
      }, 100);
    }
  };

  const validateField = (fieldName: string, nextForm: ContactFormState = formData) => {
    const nextErrors = { ...errors };
    switch (fieldName) {
      case 'departmentName': {
        if (!nextForm.departmentName.trim()) {
          nextErrors.departmentName = 'Department name is required';
        } else if (nextForm.departmentName.trim().length > 150) {
          nextErrors.departmentName = 'Department name must not exceed 150 characters';
        } else {
          delete nextErrors.departmentName;
        }
        break;
      }
      case 'email': {
        const v = nextForm.email.trim();
        if (v && !EMAIL_REGEX.test(v)) {
          nextErrors.email = 'Please enter a valid email address';
        } else {
          delete nextErrors.email;
        }
        break;
      }
      case 'whatsappUrl': {
        const v = nextForm.whatsappUrl.trim();
        if (v && !HTTP_URL_REGEX.test(v)) {
          nextErrors.whatsappUrl = 'WhatsApp URL must start with http:// or https://';
        } else {
          delete nextErrors.whatsappUrl;
        }
        break;
      }
      case 'chatUrl': {
        const v = nextForm.chatUrl.trim();
        if (v && !HTTP_URL_REGEX.test(v)) {
          nextErrors.chatUrl = 'Chat URL must start with http:// or https://';
        } else {
          delete nextErrors.chatUrl;
        }
        break;
      }
      case 'websiteUrl': {
        const v = nextForm.websiteUrl.trim();
        if (v && !HTTP_URL_REGEX.test(v)) {
          nextErrors.websiteUrl = 'Website URL must start with http:// or https://';
        } else {
          delete nextErrors.websiteUrl;
        }
        break;
      }
      case 'priorityRanking': {
        if (Number(nextForm.priorityRanking) < 0 || Number.isNaN(Number(nextForm.priorityRanking))) {
          nextErrors.priorityRanking = 'Priority order must be 0 or greater';
        } else {
          delete nextErrors.priorityRanking;
        }
        break;
      }
      default:
        break;
    }

    if (hasAnyChannel(nextForm) && nextErrors.channels) {
      delete nextErrors.channels;
    }
    setErrors(nextErrors);
  };

  const validateAll = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.departmentName.trim()) {
      errs.departmentName = 'Department name is required';
    } else if (formData.departmentName.trim().length > 150) {
      errs.departmentName = 'Department name must not exceed 150 characters';
    }
    if (formData.email.trim() && !EMAIL_REGEX.test(formData.email.trim())) {
      errs.email = 'Please enter a valid email address';
    }
    if (formData.whatsappUrl.trim() && !HTTP_URL_REGEX.test(formData.whatsappUrl.trim())) {
      errs.whatsappUrl = 'WhatsApp URL must start with http:// or https://';
    }
    if (formData.chatUrl.trim() && !HTTP_URL_REGEX.test(formData.chatUrl.trim())) {
      errs.chatUrl = 'Chat URL must start with http:// or https://';
    }
    if (formData.websiteUrl.trim() && !HTTP_URL_REGEX.test(formData.websiteUrl.trim())) {
      errs.websiteUrl = 'Website URL must start with http:// or https://';
    }
    if (Number(formData.priorityRanking) < 0 || Number.isNaN(Number(formData.priorityRanking))) {
      errs.priorityRanking = 'Priority order must be 0 or greater';
    }
    if (formData.description.length > 500) {
      errs.description = 'Description must not exceed 500 characters';
    }
    if (!hasAnyChannel(formData)) {
      errs.channels =
        'Enter at least one contact channel (email, phone, toll-free phone, WhatsApp URL, chat URL, or website URL)';
    }

    if (Object.keys(errs).length > 0) {
      flushSync(() => {
        setErrors(errs);
        setShowErrors(true);
      });
      scrollToFirstError(errs);
      return false;
    }

    setErrors({});
    setShowErrors(false);
    return true;
  };

  const handleFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = type === 'checkbox' ? (e.target as HTMLInputElement).checked : undefined;
    const nextValue =
      type === 'checkbox' ? Boolean(checked) : type === 'number' ? Number(value) : value;

    const nextForm = { ...formData, [name]: nextValue } as ContactFormState;
    setFormData(nextForm);

    if (errors[name] || (errors.channels && hasAnyChannel(nextForm))) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        if (hasAnyChannel(nextForm)) delete copy.channels;
        return copy;
      });
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData(EMPTY_FORM);
    setErrors({});
    setShowErrors(false);
    setFormBannerError(null);
    setIsFormModalOpen(true);
  };

  const openEditModal = (item: TenantContactDTO) => {
    setEditingItem(item);
    setFormData(toFormState(item));
    setErrors({});
    setShowErrors(false);
    setFormBannerError(null);
    setIsFormModalOpen(true);
  };

  const closeFormModal = () => {
    if (saving) return;
    setIsFormModalOpen(false);
    setEditingItem(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFormBannerError(null);

    if (!validateAll()) return;

    try {
      setSaving(true);
      if (editingItem?.id != null) {
        await updateTenantContactServer(editingItem.id, formData, editingItem.tenantId || tenantId);
        showToast('success', `Updated "${formData.departmentName.trim()}"`);
      } else {
        await createTenantContactServer(formData, tenantId);
        showToast('success', `Added "${formData.departmentName.trim()}"`);
      }
      setIsFormModalOpen(false);
      setEditingItem(null);
      await loadData();
    } catch (err) {
      setFormBannerError(err instanceof Error ? err.message : 'Failed to save contact');
    } finally {
      setSaving(false);
    }
  };

  const openDeleteModal = (item: TenantContactDTO) => {
    setDeletingItem(item);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem?.id) return;
    try {
      setDeleting(true);
      await deleteTenantContactServer(deletingItem.id);
      showToast('success', `Deleted "${deletingItem.departmentName}"`);
      setIsDeleteModalOpen(false);
      setDeletingItem(null);
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete contact');
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const displayPage = currentPage + 1;
  const startItem = totalCount > 0 ? currentPage * pageSize + 1 : 0;
  const endItem = totalCount > 0 ? Math.min(totalCount, currentPage * pageSize + items.length) : 0;
  const isPrevDisabled = currentPage === 0 || loading;
  const isNextDisabled = currentPage >= totalPages - 1 || loading;

  const clearFilters = () => {
    setSearchTerm('');
    setTypeFilter('ALL');
    setActiveFilter('ALL');
  };

  const inputClass = (field: string) =>
    `mt-1 block w-full border rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 ${
      errors[field]
        ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
        : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
    }`;

  const activeCount = items.filter((i) => i.isActive !== false).length;
  const publicCount = items.filter((i) => i.isPublic !== false).length;

  return (
    <div className="min-h-screen bg-slate-50/70 px-4 sm:px-6 lg:px-8 pb-16" style={adminPageTopStyle}>
      <div className="max-w-7xl mx-auto space-y-6">
        <AdminNavigation
          currentPage="tenant-contacts"
          contextLine="Additional department contacts (phone, email, chat links, hours) shown beneath the public contact form."
        />

        <AdminBreadcrumb
          accent="sky-emerald"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Additional Contacts', tone: 'teal' },
          ]}
        />

        {toast && (
          <div
            role="status"
            className={`rounded-2xl border-2 px-4 py-3 text-sm font-semibold shadow-sm ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            {toast.message}
          </div>
        )}

        <AdminPageHero
          tone="sky-indigo"
          className="mb-0"
          badges={[
            { label: 'Tenant contacts', tone: 'sky', uppercase: true },
            { label: 'Public directory', tone: 'teal' },
          ]}
          title="Additional Contacts"
          description="Manage department contact entries (Customer Support, Tech Support, General Inquiry, etc.) with lower priority order shown first."
          actions={
            <AdminLabeledIconButton label="Add Contact" intent="create" onClick={openCreateModal} />
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <AdminViewStatTile
            label="Total Contacts"
            value={String(totalCount)}
            hint="Matching current query"
            tone="bg-indigo-50 border-indigo-300 text-indigo-950"
          />
          <AdminViewStatTile
            label="Active (this page)"
            value={String(activeCount)}
            hint="Enabled entries shown on page"
            tone="bg-emerald-50 border-emerald-300 text-emerald-950"
          />
          <AdminViewStatTile
            label="Public (this page)"
            value={String(publicCount)}
            hint="Visible on the public contact page"
            tone="bg-sky-50 border-sky-300 text-sky-950"
          />
        </div>

        <AdminViewSectionCard
          title="Filter & search contacts"
          subtitle="Narrow by tenant, keyword, department type, or status"
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-4">
              <AdminTenantFilterField />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="contact-search" className="block text-xs font-semibold text-gray-700 mb-1">
                Search
              </label>
              <div className="relative">
                <input
                  id="contact-search"
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Department, email, phone..."
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2 pr-9 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
                {searchTerm && (
                  <SearchFieldClearButton label="Clear contact search" onClear={() => setSearchTerm('')} />
                )}
              </div>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="contact-type-filter" className="block text-xs font-semibold text-gray-700 mb-1">
                Type
              </label>
              <select
                id="contact-type-filter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="ALL">All types</option>
                {CONTACT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="contact-active-filter" className="block text-xs font-semibold text-gray-700 mb-1">
                Status
              </label>
              <select
                id="contact-active-filter"
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="ALL">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div className="md:col-span-1 flex justify-end">
              <AdminLabeledIconButton label="Clear" intent="clear" size="sm" onClick={clearFilters} />
            </div>
          </div>
        </AdminViewSectionCard>

        {error && (
          <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900">{error}</div>
        )}

        <AdminViewSectionCard
          title="Contact entries"
          subtitle="Ordered by priority ranking (lower numbers appear first)"
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
          }
        >

        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-gray-600">
            Loading additional contacts...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
            <p className="text-base font-semibold text-gray-800">No additional contacts found</p>
            <p className="text-sm text-gray-600 mt-1">
              Add a department or support contact so visitors see it beneath your contact form.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Channels</th>
                    <th className="px-4 py-3">Hours / Links</th>
                    <th className="px-4 py-3">Visibility</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-4 py-3.5 font-semibold text-gray-700 whitespace-nowrap">
                        {item.priorityRanking ?? 0}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-gray-900">{item.departmentName}</div>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="inline-flex items-center rounded-md bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                            {contactTypeLabel(item.contactType)}
                          </span>
                          {item.contactPersonName && (
                            <span className="text-xs text-gray-600">{item.contactPersonName}</span>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2 max-w-xs">{item.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-700 space-y-1">
                        {item.email && (
                          <div>
                            <span className="font-medium text-gray-500">Email:</span> {item.email}
                          </div>
                        )}
                        {item.phone && (
                          <div>
                            <span className="font-medium text-gray-500">Phone:</span> {item.phone}
                          </div>
                        )}
                        {item.tollFreePhone && (
                          <div>
                            <span className="font-medium text-gray-500">Toll-free:</span> {item.tollFreePhone}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-700 space-y-1">
                        {item.hoursText && <div>{item.hoursText}</div>}
                        <div className="flex flex-wrap gap-1.5">
                          {item.whatsappUrl && (
                            <span className="rounded bg-green-100 px-2 py-0.5 text-green-800 font-medium">WhatsApp</span>
                          )}
                          {item.chatUrl && (
                            <span className="rounded bg-indigo-100 px-2 py-0.5 text-indigo-800 font-medium">
                              {item.chatLabel || 'Chat'}
                            </span>
                          )}
                          {item.websiteUrl && (
                            <span className="rounded bg-purple-100 px-2 py-0.5 text-purple-800 font-medium">Website</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              item.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {item.isActive ? 'Active' : 'Inactive'}
                          </span>
                          <span
                            className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              item.isPublic ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {item.isPublic ? 'Public' : 'Internal'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <AdminTableActionButtons
                          size="compact"
                          onEdit={() => openEditModal(item)}
                          onDelete={() => openDeleteModal(item)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <AdminMobileCardList>
              {filteredItems.map((item) => (
                <div key={item.id} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-gray-900">{item.departmentName}</h3>
                      <p className="text-xs text-sky-700 font-medium mt-0.5">
                        {contactTypeLabel(item.contactType)} · Order {item.priorityRanking ?? 0}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          item.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Inactive'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          item.isPublic ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.isPublic ? 'Public' : 'Internal'}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-gray-700 space-y-1">
                    {item.contactPersonName && <div>Contact: {item.contactPersonName}</div>}
                    {item.email && <div>Email: {item.email}</div>}
                    {item.phone && <div>Phone: {item.phone}</div>}
                    {item.tollFreePhone && <div>Toll-free: {item.tollFreePhone}</div>}
                    {item.hoursText && <div>Hours: {item.hoursText}</div>}
                  </div>
                  <AdminTableActionButtons
                    size="compact"
                    onEdit={() => openEditModal(item)}
                    onDelete={() => openDeleteModal(item)}
                  />
                </div>
              ))}
            </AdminMobileCardList>
          </>
        )}

        <div className="mt-8">
          <div className="flex justify-between items-center">
            <button
              onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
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
                Page <span className="text-blue-600">{displayPage}</span> of{' '}
                <span className="text-blue-600">{totalPages}</span>
              </span>
            </div>

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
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
            {totalCount > 0 ? (
              <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                <span className="text-sm text-gray-700">
                  Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                  <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                  <span className="font-bold text-blue-600">{totalCount}</span> contacts
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span className="text-sm font-medium text-orange-700">No contacts found</span>
              </div>
            )}
          </div>
        </div>
        </AdminViewSectionCard>
      </div>

      <Modal
        isOpen={isFormModalOpen}
        onClose={closeFormModal}
        title={editingItem ? 'Edit Additional Contact' : 'Add Additional Contact'}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formBannerError && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
              {formBannerError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="departmentName" className="block text-sm font-medium text-gray-700">
                Department / Title *
              </label>
              <input
                ref={(el) => {
                  fieldRefs.current.departmentName = el;
                }}
                id="departmentName"
                name="departmentName"
                type="text"
                value={formData.departmentName}
                onChange={handleFieldChange}
                onBlur={() => validateField('departmentName')}
                placeholder="e.g. Customer Support, Tech Support"
                className={inputClass('departmentName')}
              />
              {errors.departmentName && <div className="text-red-500 text-xs mt-1">{errors.departmentName}</div>}
            </div>

            <div>
              <label htmlFor="contactType" className="block text-sm font-medium text-gray-700">
                Category
              </label>
              <select
                id="contactType"
                name="contactType"
                value={formData.contactType}
                onChange={handleFieldChange}
                className={inputClass('contactType')}
              >
                {CONTACT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="contactPersonName" className="block text-sm font-medium text-gray-700">
                Contact Person (optional)
              </label>
              <input
                id="contactPersonName"
                name="contactPersonName"
                type="text"
                value={formData.contactPersonName}
                onChange={handleFieldChange}
                placeholder="e.g. Alex Rivera"
                className={inputClass('contactPersonName')}
              />
            </div>

            <div>
              <label htmlFor="priorityRanking" className="block text-sm font-medium text-gray-700">
                Priority Order (lower appears first)
              </label>
              <input
                ref={(el) => {
                  fieldRefs.current.priorityRanking = el;
                }}
                id="priorityRanking"
                name="priorityRanking"
                type="number"
                min={0}
                value={formData.priorityRanking}
                onChange={handleFieldChange}
                onBlur={() => validateField('priorityRanking')}
                className={inputClass('priorityRanking')}
              />
              {errors.priorityRanking && <div className="text-red-500 text-xs mt-1">{errors.priorityRanking}</div>}
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700">
              Short Description (optional)
            </label>
            <textarea
              id="description"
              name="description"
              rows={2}
              value={formData.description}
              onChange={handleFieldChange}
              placeholder="e.g. Orders, returns, and general account questions."
              className={inputClass('description')}
            />
            {errors.description && <div className="text-red-500 text-xs mt-1">{errors.description}</div>}
          </div>

          <div className="border-t border-gray-200 pt-4">
            <h4 className="text-sm font-semibold text-gray-800 mb-2">
              Contact Channels (provide at least one)
            </h4>
            {errors.channels && <div className="text-red-500 text-xs mb-3">{errors.channels}</div>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                  Email
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.email = el;
                  }}
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleFieldChange}
                  onBlur={() => validateField('email')}
                  placeholder="support@example.com"
                  className={inputClass('email')}
                />
                {errors.email && <div className="text-red-500 text-xs mt-1">{errors.email}</div>}
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
                  Phone
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="text"
                  value={formData.phone}
                  onChange={handleFieldChange}
                  placeholder="+1 (555) 123-4567"
                  className={inputClass('phone')}
                />
              </div>

              <div>
                <label htmlFor="tollFreePhone" className="block text-sm font-medium text-gray-700">
                  Toll-Free Phone
                </label>
                <input
                  id="tollFreePhone"
                  name="tollFreePhone"
                  type="text"
                  value={formData.tollFreePhone}
                  onChange={handleFieldChange}
                  placeholder="+1 (800) 555-0199"
                  className={inputClass('tollFreePhone')}
                />
              </div>

              <div>
                <label htmlFor="whatsappUrl" className="block text-sm font-medium text-gray-700">
                  WhatsApp URL
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.whatsappUrl = el;
                  }}
                  id="whatsappUrl"
                  name="whatsappUrl"
                  type="url"
                  value={formData.whatsappUrl}
                  onChange={handleFieldChange}
                  onBlur={() => validateField('whatsappUrl')}
                  placeholder="https://wa.me/15551234567"
                  className={inputClass('whatsappUrl')}
                />
                {errors.whatsappUrl && <div className="text-red-500 text-xs mt-1">{errors.whatsappUrl}</div>}
              </div>

              <div>
                <label htmlFor="chatUrl" className="block text-sm font-medium text-gray-700">
                  Chat / Support Link URL
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.chatUrl = el;
                  }}
                  id="chatUrl"
                  name="chatUrl"
                  type="url"
                  value={formData.chatUrl}
                  onChange={handleFieldChange}
                  onBlur={() => validateField('chatUrl')}
                  placeholder="https://support.example.com/chat"
                  className={inputClass('chatUrl')}
                />
                {errors.chatUrl && <div className="text-red-500 text-xs mt-1">{errors.chatUrl}</div>}
              </div>

              <div>
                <label htmlFor="chatLabel" className="block text-sm font-medium text-gray-700">
                  Chat Link Label
                </label>
                <input
                  id="chatLabel"
                  name="chatLabel"
                  type="text"
                  value={formData.chatLabel}
                  onChange={handleFieldChange}
                  placeholder="e.g. Live Chat"
                  className={inputClass('chatLabel')}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-gray-200 pt-4">
            <div>
              <label htmlFor="websiteUrl" className="block text-sm font-medium text-gray-700">
                Website / Help Center URL
              </label>
              <input
                ref={(el) => {
                  fieldRefs.current.websiteUrl = el;
                }}
                id="websiteUrl"
                name="websiteUrl"
                type="url"
                value={formData.websiteUrl}
                onChange={handleFieldChange}
                onBlur={() => validateField('websiteUrl')}
                placeholder="https://help.example.com"
                className={inputClass('websiteUrl')}
              />
              {errors.websiteUrl && <div className="text-red-500 text-xs mt-1">{errors.websiteUrl}</div>}
            </div>

            <div>
              <label htmlFor="hoursText" className="block text-sm font-medium text-gray-700">
                Hours (optional)
              </label>
              <input
                id="hoursText"
                name="hoursText"
                type="text"
                value={formData.hoursText}
                onChange={handleFieldChange}
                placeholder="Mon-Fri, 9am-5pm EST"
                className={inputClass('hoursText')}
              />
            </div>

            <div>
              <label htmlFor="address" className="block text-sm font-medium text-gray-700">
                Office Address (optional)
              </label>
              <input
                id="address"
                name="address"
                type="text"
                value={formData.address}
                onChange={handleFieldChange}
                placeholder="Suite / location if different"
                className={inputClass('address')}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={handleFieldChange}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              Active
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                name="isPublic"
                checked={formData.isPublic}
                onChange={handleFieldChange}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              Show on public contact page
            </label>
          </div>

          {showErrors && Object.keys(errors).length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="text-sm font-medium text-red-800">
                Please fix the following {Object.keys(errors).length} error
                {Object.keys(errors).length === 1 ? '' : 's'}:
              </h3>
              <ul className="list-disc pl-5 mt-1.5 text-sm text-red-700 space-y-1">
                {Object.entries(errors).map(([key, msg]) => (
                  <li key={key}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          <AdminFormActionBar
            className="pt-3 border-t border-gray-200"
            onCancel={closeFormModal}
            cancelDisabled={saving}
            primaryType="submit"
            primaryIntent={editingItem ? 'save' : 'create'}
            primaryLabel={saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Contact'}
            primaryDisabled={saving}
          />
        </form>
      </Modal>

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => !deleting && setIsDeleteModalOpen(false)}
        title="Delete Additional Contact"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700">
            Delete <span className="font-semibold text-gray-900">{deletingItem?.departmentName}</span>? This cannot be
            undone.
          </p>
          <AdminFormActionBar
            onCancel={() => setIsDeleteModalOpen(false)}
            cancelDisabled={deleting}
            onPrimary={handleConfirmDelete}
            primaryIntent="delete"
            primaryLabel={deleting ? 'Deleting...' : 'Delete'}
            primaryDisabled={deleting}
          />
        </div>
      </Modal>
    </div>
  );
}
