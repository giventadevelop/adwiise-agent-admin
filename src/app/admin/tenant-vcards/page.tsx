'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useAuth } from '@clerk/nextjs';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import Modal from '@/components/ui/Modal';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import type { TenantVcardDTO } from '@/types';
import { useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';
import {
  createTenantVcardServer,
  deleteTenantVcardServer,
  fetchTenantVcardsServer,
  updateTenantVcardServer,
} from './ApiServerActions';

type VcardFormState = {
  slug: string;
  isPrimary: boolean;
  isActive: boolean;
  enableQrCode: boolean;
  includeSocialLinks: boolean;
  firstName: string;
  lastName: string;
  displayName: string;
  jobTitle: string;
  organizationName: string;
  department: string;
  workPhone: string;
  mobilePhone: string;
  email: string;
  websiteUrl: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  stateProvince: string;
  zipCode: string;
  country: string;
  photoUrl: string;
  note: string;
  downloadFilename: string;
  customVcfUrl: string;
};

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HTTP_URL_REGEX = /^https?:\/\/.+/i;

function emptyForm(makePrimary = false): VcardFormState {
  return {
    slug: makePrimary ? 'primary' : '',
    isPrimary: makePrimary,
    isActive: true,
    enableQrCode: true,
    includeSocialLinks: true,
    firstName: '',
    lastName: '',
    displayName: '',
    jobTitle: '',
    organizationName: '',
    department: '',
    workPhone: '',
    mobilePhone: '',
    email: '',
    websiteUrl: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    stateProvince: '',
    zipCode: '',
    country: '',
    photoUrl: '',
    note: '',
    downloadFilename: '',
    customVcfUrl: '',
  };
}

function dtoToForm(item: TenantVcardDTO): VcardFormState {
  return {
    slug: item.slug || 'primary',
    isPrimary: Boolean(item.isPrimary),
    isActive: item.isActive !== false,
    enableQrCode: item.enableQrCode !== false,
    includeSocialLinks: item.includeSocialLinks !== false,
    firstName: item.firstName ?? '',
    lastName: item.lastName ?? '',
    displayName: item.displayName ?? '',
    jobTitle: item.jobTitle ?? '',
    organizationName: item.organizationName ?? '',
    department: item.department ?? '',
    workPhone: item.workPhone ?? '',
    mobilePhone: item.mobilePhone ?? '',
    email: item.email ?? '',
    websiteUrl: item.websiteUrl ?? '',
    addressLine1: item.addressLine1 ?? '',
    addressLine2: item.addressLine2 ?? '',
    city: item.city ?? '',
    stateProvince: item.stateProvince ?? '',
    zipCode: item.zipCode ?? '',
    country: item.country ?? '',
    photoUrl: item.photoUrl ?? '',
    note: item.note ?? '',
    downloadFilename: item.downloadFilename ?? '',
    customVcfUrl: item.customVcfUrl ?? '',
  };
}

function cardLabel(item: TenantVcardDTO): string {
  const name = [item.firstName, item.lastName].filter(Boolean).join(' ').trim();
  return item.displayName || name || item.organizationName || item.slug || `vCard #${item.id}`;
}

export default function TenantVcardsAdminPage() {
  const { isLoaded } = useAuth();
  const selectedTenantId = useAdminTenantId();

  const [items, setItems] = useState<TenantVcardDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TenantVcardDTO | null>(null);
  const [form, setForm] = useState<VcardFormState>(() => emptyForm(true));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});

  const [deleteTarget, setDeleteTarget] = useState<TenantVcardDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [qrTarget, setQrTarget] = useState<TenantVcardDTO | null>(null);
  const [qrOrigin, setQrOrigin] = useState('');

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  }, []);

  const loadItems = useCallback(async () => {
    if (!isLoaded) return;
    setLoading(true);
    try {
      const result = await fetchTenantVcardsServer(0, 100, selectedTenantId || undefined);
      setItems(result.items);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load vCards');
    } finally {
      setLoading(false);
    }
  }, [isLoaded, selectedTenantId, showToast]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const openCreate = () => {
    const hasPrimary = items.some((i) => i.isPrimary);
    setEditing(null);
    setForm(emptyForm(!hasPrimary));
    setErrors({});
    setShowErrors(false);
    setModalOpen(true);
  };

  const openEdit = (item: TenantVcardDTO) => {
    setEditing(item);
    setForm(dtoToForm(item));
    setErrors({});
    setShowErrors(false);
    setModalOpen(true);
  };

  const openQrModal = (item: TenantVcardDTO) => {
    const fallbackOrigin =
      item.websiteUrl && HTTP_URL_REGEX.test(item.websiteUrl)
        ? new URL(item.websiteUrl).origin
        : typeof window !== 'undefined'
          ? window.location.origin
          : 'https://example.com';
    setQrOrigin(fallbackOrigin);
    setQrTarget(item);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    const slug = form.slug.trim().toLowerCase();
    if (!slug) {
      errs.slug = 'Slug is required (e.g. primary).';
    } else if (!SLUG_REGEX.test(slug)) {
      errs.slug = 'Slug must use lowercase letters, numbers, and hyphens only.';
    }
    if (form.email.trim() && !EMAIL_REGEX.test(form.email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (form.websiteUrl.trim() && !HTTP_URL_REGEX.test(form.websiteUrl.trim())) {
      errs.websiteUrl = 'Website URL must start with http:// or https://.';
    }
    if (form.photoUrl.trim() && !HTTP_URL_REGEX.test(form.photoUrl.trim())) {
      errs.photoUrl = 'Photo URL must start with http:// or https://.';
    }
    if (form.customVcfUrl.trim() && !HTTP_URL_REGEX.test(form.customVcfUrl.trim())) {
      errs.customVcfUrl = 'Custom .vcf URL must start with http:// or https://.';
    }

    if (Object.keys(errs).length > 0) {
      flushSync(() => {
        setErrors(errs);
        setShowErrors(true);
      });
      const firstKey = Object.keys(errs)[0];
      const el = fieldRefs.current[firstKey];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => el.focus(), 100);
      }
      return false;
    }

    setErrors({});
    setShowErrors(false);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!validate()) return;

    setSaving(true);
    try {
      const tenantScope = selectedTenantId || editing?.tenantId || undefined;
      if (editing?.id != null) {
        await updateTenantVcardServer(editing.id, form, tenantScope);
        showToast('success', 'vCard updated.');
      } else {
        await createTenantVcardServer(form, tenantScope);
        showToast('success', 'vCard created.');
      }
      setModalOpen(false);
      await loadItems();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save vCard');
    } finally {
      setSaving(false);
    }
  };

  const handleVcfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing?.id) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const tid = editing.tenantId || selectedTenantId || '';
      const qs = tid ? `?tenantId=${encodeURIComponent(tid)}` : '';
      const res = await fetch(`/api/admin/tenant-vcards/${editing.id}/upload-vcf${qs}`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Upload failed (${res.status})`);
      }
      const updated = data as TenantVcardDTO;
      setEditing(updated);
      setForm(dtoToForm(updated));
      showToast('success', 'Custom .vcf uploaded and attached.');
      await loadItems();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to upload .vcf file');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    try {
      await deleteTenantVcardServer(deleteTarget.id);
      showToast('success', 'vCard deleted.');
      setDeleteTarget(null);
      await loadItems();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to delete vCard');
    } finally {
      setDeleting(false);
    }
  };

  const inputCls = (name: string) =>
    `mt-1 block w-full border rounded-xl px-4 py-2.5 text-sm bg-white ${
      errors[name]
        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
        : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'
    }`;

  const qrEncodedUrl = qrTarget
    ? `${qrOrigin.replace(/\/+$/, '')}/api/public/vcard${qrTarget.isPrimary ? '' : `?slug=${encodeURIComponent(qrTarget.slug)}`}`
    : '';
  const qrImageSrc =
    qrEncodedUrl && HTTP_URL_REGEX.test(qrEncodedUrl)
      ? `/api/admin/tenant-vcards/qr?url=${encodeURIComponent(qrEncodedUrl)}&size=360`
      : '';

  return (
    <div className="min-h-screen bg-slate-50/70 px-4 sm:px-6 lg:px-8 pb-16" style={adminPageTopStyle}>
      <div className="max-w-7xl mx-auto space-y-6">
        <AdminNavigation
          currentPage="tenant-vcards"
          contextLine="Manage downloadable Save Contact (.vcf) files and QR codes for each tenant. Blank fields fall back to Organization & Tenant Settings."
        />

        <AdminBreadcrumb
          accent="sky-emerald"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Save Contact (vCard)', tone: 'teal' },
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

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <div className="space-y-2 max-w-md w-full">
            <AdminTenantFilterField />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
            title="Create New vCard"
            aria-label="Create New vCard"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <span className="font-semibold text-blue-700">New vCard</span>
          </button>
        </div>

        <AdminViewSectionCard
          title="Contact cards (.vcf)"
          subtitle="The active primary card powers the Save Contact button and QR code on the public website."
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2"
              />
            </svg>
          }
        >
          {loading ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-gray-600">
              Loading vCards...
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
              <p className="text-base font-semibold text-gray-800">No vCards configured yet</p>
              <p className="text-sm text-gray-600 mt-1">
                Create a primary vCard to enable one-tap Save Contact downloads and QR codes on your site.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Card</th>
                    <th className="px-4 py-3">Slug</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-gray-900">{cardLabel(item)}</div>
                        <div className="text-xs text-gray-500">
                          {[item.jobTitle, item.email, item.workPhone || item.mobilePhone]
                            .filter(Boolean)
                            .join(' · ') || 'Uses Organization & Tenant Settings defaults'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-gray-700">{item.slug}</td>
                      <td className="px-4 py-3.5">
                        {item.customVcfUrl ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                            Uploaded .vcf
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                            Dynamic 3.0
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {item.isPrimary && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                              Primary
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              item.isActive !== false
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {item.isActive !== false ? 'Active' : 'Inactive'}
                          </span>
                          {item.enableQrCode !== false && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800">
                              QR
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={`/api/admin/tenant-vcards/${item.id}/download`}
                            className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-100 hover:bg-green-200 flex items-center justify-center transition-all duration-300 hover:scale-110"
                            title="Download .vcf"
                            aria-label="Download .vcf"
                          >
                            <svg className="w-5 h-5 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                          </a>
                          <button
                            type="button"
                            onClick={() => openQrModal(item)}
                            className="flex-shrink-0 w-10 h-10 rounded-lg bg-purple-100 hover:bg-purple-200 flex items-center justify-center transition-all duration-300 hover:scale-110"
                            title="Preview QR Code"
                            aria-label="Preview QR Code"
                          >
                            <svg className="w-5 h-5 text-purple-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 3h2v3h-2v-3zm4-3h2v6h-2v-6zm-4 0h2v1h-2v-1z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-100 hover:bg-blue-200 flex items-center justify-center transition-all duration-300 hover:scale-110"
                            title="Edit vCard"
                            aria-label="Edit vCard"
                          >
                            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-100 hover:bg-red-200 flex items-center justify-center transition-all duration-300 hover:scale-110"
                            title="Delete vCard"
                            aria-label="Delete vCard"
                          >
                            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminViewSectionCard>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit Save Contact (vCard)' : 'Create Save Contact (vCard)'}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
          <p className="text-xs text-gray-600 bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5">
            Leave any contact field blank to automatically inherit it from <strong>Organization</strong> and{' '}
            <strong>Tenant Settings</strong>.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Slug *</label>
              <input
                ref={(el) => { fieldRefs.current.slug = el; }}
                name="slug"
                value={form.slug}
                onChange={handleChange}
                placeholder="primary"
                className={inputCls('slug')}
              />
              {errors.slug && <div className="text-red-500 text-sm mt-1">{errors.slug}</div>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Download Filename</label>
              <input
                name="downloadFilename"
                value={form.downloadFilename}
                onChange={handleChange}
                placeholder="Renji_Manalel_Financial.vcf"
                className={inputCls('downloadFilename')}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
            <label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
              <input type="checkbox" name="isPrimary" checked={form.isPrimary} onChange={handleChange} className="rounded" />
              Primary card
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
              <input type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} className="rounded" />
              Active
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
              <input type="checkbox" name="enableQrCode" checked={form.enableQrCode} onChange={handleChange} className="rounded" />
              Enable QR code
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
              <input type="checkbox" name="includeSocialLinks" checked={form.includeSocialLinks} onChange={handleChange} className="rounded" />
              Include socials
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">First Name</label>
              <input name="firstName" value={form.firstName} onChange={handleChange} className={inputCls('firstName')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Last Name</label>
              <input name="lastName" value={form.lastName} onChange={handleChange} className={inputCls('lastName')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Display Name (FN)</label>
              <input name="displayName" value={form.displayName} onChange={handleChange} className={inputCls('displayName')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Organization Name</label>
              <input name="organizationName" value={form.organizationName} onChange={handleChange} className={inputCls('organizationName')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Job Title</label>
              <input name="jobTitle" value={form.jobTitle} onChange={handleChange} className={inputCls('jobTitle')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Department</label>
              <input name="department" value={form.department} onChange={handleChange} className={inputCls('department')} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Work Phone</label>
              <input name="workPhone" value={form.workPhone} onChange={handleChange} className={inputCls('workPhone')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Mobile Phone</label>
              <input name="mobilePhone" value={form.mobilePhone} onChange={handleChange} className={inputCls('mobilePhone')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <input
                ref={(el) => { fieldRefs.current.email = el; }}
                name="email"
                value={form.email}
                onChange={handleChange}
                className={inputCls('email')}
              />
              {errors.email && <div className="text-red-500 text-sm mt-1">{errors.email}</div>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Website URL</label>
              <input
                ref={(el) => { fieldRefs.current.websiteUrl = el; }}
                name="websiteUrl"
                value={form.websiteUrl}
                onChange={handleChange}
                placeholder="https://example.com"
                className={inputCls('websiteUrl')}
              />
              {errors.websiteUrl && <div className="text-red-500 text-sm mt-1">{errors.websiteUrl}</div>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Address Line 1</label>
              <input name="addressLine1" value={form.addressLine1} onChange={handleChange} className={inputCls('addressLine1')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Address Line 2</label>
              <input name="addressLine2" value={form.addressLine2} onChange={handleChange} className={inputCls('addressLine2')} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">City</label>
              <input name="city" value={form.city} onChange={handleChange} className={inputCls('city')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">State / Province</label>
              <input name="stateProvince" value={form.stateProvince} onChange={handleChange} className={inputCls('stateProvince')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">ZIP / Postal Code</label>
              <input name="zipCode" value={form.zipCode} onChange={handleChange} className={inputCls('zipCode')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Country</label>
              <input name="country" value={form.country} onChange={handleChange} className={inputCls('country')} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Photo / Logo URL</label>
              <input
                ref={(el) => { fieldRefs.current.photoUrl = el; }}
                name="photoUrl"
                value={form.photoUrl}
                onChange={handleChange}
                placeholder="https://..."
                className={inputCls('photoUrl')}
              />
              {errors.photoUrl && <div className="text-red-500 text-sm mt-1">{errors.photoUrl}</div>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Note</label>
              <textarea name="note" rows={2} value={form.note} onChange={handleChange} className={inputCls('note')} />
            </div>
          </div>

          {/* Custom .vcf override */}
          <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-purple-900">Optional Custom .vcf File Override</h4>
                <p className="text-xs text-purple-700">
                  When set, downloads serve this uploaded .vcf file instead of dynamically generating one.
                </p>
              </div>
              {editing?.id ? (
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-semibold">
                  {uploading ? 'Uploading...' : 'Upload .vcf'}
                  <input
                    type="file"
                    accept=".vcf,.vcard,text/vcard,text/x-vcard"
                    onChange={handleVcfUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              ) : (
                <span className="text-xs text-purple-700 italic">Save the vCard first to upload a .vcf file.</span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                ref={(el) => { fieldRefs.current.customVcfUrl = el; }}
                name="customVcfUrl"
                value={form.customVcfUrl}
                onChange={handleChange}
                placeholder="https://.../contact.vcf (leave blank for dynamic generation)"
                className={inputCls('customVcfUrl')}
              />
              {form.customVcfUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, customVcfUrl: '' }))}
                  className="mt-1 px-3 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold"
                >
                  Clear
                </button>
              )}
            </div>
            {errors.customVcfUrl && <div className="text-red-500 text-sm mt-1">{errors.customVcfUrl}</div>}
          </div>

          {showErrors && Object.keys(errors).length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="text-sm font-medium text-red-800">
                Please fix the following {Object.keys(errors).length} error{Object.keys(errors).length !== 1 ? 's' : ''}:
              </h3>
              <ul className="list-disc pl-5 mt-1 text-sm text-red-700 space-y-1">
                {Object.entries(errors).map(([k, msg]) => (
                  <li key={k}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="flex-1 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 font-semibold text-blue-700 transition-all duration-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 font-semibold text-green-700 transition-all duration-300 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create vCard'}
            </button>
          </div>
        </form>
      </Modal>

      {/* QR Code Preview Modal */}
      <Modal
        isOpen={Boolean(qrTarget)}
        onClose={() => setQrTarget(null)}
        title={qrTarget ? `QR Code — ${cardLabel(qrTarget)}` : 'QR Code'}
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Public Website Origin</label>
            <input
              type="url"
              value={qrOrigin}
              onChange={(e) => setQrOrigin(e.target.value)}
              placeholder="https://www.renjimanalelfinancial.com"
              className="mt-1 block w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm"
            />
            <p className="text-xs text-gray-500 mt-1 break-all">Encoded URL: {qrEncodedUrl || '—'}</p>
          </div>
          <div className="flex items-center justify-center bg-white border border-gray-200 rounded-2xl p-6 min-h-[280px]">
            {qrImageSrc ? (
              <img src={qrImageSrc} alt="vCard QR Code" className="w-64 h-64 object-contain" />
            ) : (
              <p className="text-sm text-gray-500">Enter a valid http(s) website URL above.</p>
            )}
          </div>
          {qrImageSrc && qrTarget && (
            <div className="flex justify-end">
              <a
                href={qrImageSrc}
                download={`${qrTarget.slug || 'contact'}-qr.png`}
                className="h-12 px-5 rounded-xl bg-green-100 hover:bg-green-200 inline-flex items-center gap-2 font-semibold text-green-700 text-sm"
              >
                Download QR PNG
              </a>
            </div>
          )}
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete vCard"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700">
            Are you sure you want to delete <strong>{deleteTarget ? cardLabel(deleteTarget) : ''}</strong>? This cannot be
            undone.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="flex-1 h-12 rounded-xl bg-blue-100 hover:bg-blue-200 font-semibold text-blue-700 text-sm"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="flex-1 h-12 rounded-xl bg-red-100 hover:bg-red-200 font-semibold text-red-700 text-sm disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
