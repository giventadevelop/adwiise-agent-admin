'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import AdminNavigation from '@/components/AdminNavigation';
import AdminBackButton from '@/components/admin/AdminBackButton';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import Modal from '@/components/ui/Modal';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import {
  AdminViewSectionCard,
  AdminViewSubsection,
  AdminViewStatTile,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';
import { adminPageTopStyle } from '@/lib/admin/adminPageLayout';
import { useAdminHoverTooltip } from '@/lib/admin/useAdminHoverTooltip';
import TenantEmailAddressDetailsTooltip from './TenantEmailAddressDetailsTooltip';
import type { TenantEmailAddressDTO } from '@/types';
import {
  fetchTenantEmailAddressesServer,
  createTenantEmailAddressServer,
  updateTenantEmailAddressServer,
  deleteTenantEmailAddressServer,
  fetchTenantEmailAddressesCountServer,
} from './ApiServerActions';
import { useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';

type FormState = Partial<TenantEmailAddressDTO>;

const EMAIL_TYPES = [
  'INFO',
  'SALES',
  'TICKETS',
  'CONTACT',
  'SUPPORT',
  'MARKETING',
  'NOREPLY',
  'ADMIN',
] as const;

type EmailTypeValue = (typeof EMAIL_TYPES)[number];

const EMAIL_TYPE_BADGES: Record<string, { pill: string; chipActive: string; chipIdle: string; border: string }> = {
  INFO: {
    pill: 'bg-sky-100 text-sky-900 border-sky-300',
    chipActive: 'bg-sky-600 text-white border-sky-700 shadow-sm',
    chipIdle: 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100',
    border: 'border-l-sky-500',
  },
  SALES: {
    pill: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    chipActive: 'bg-emerald-600 text-white border-emerald-700 shadow-sm',
    chipIdle: 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100',
    border: 'border-l-emerald-500',
  },
  TICKETS: {
    pill: 'bg-violet-100 text-violet-900 border-violet-300',
    chipActive: 'bg-violet-600 text-white border-violet-700 shadow-sm',
    chipIdle: 'bg-violet-50 text-violet-900 border-violet-200 hover:bg-violet-100',
    border: 'border-l-violet-500',
  },
  CONTACT: {
    pill: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    chipActive: 'bg-indigo-600 text-white border-indigo-700 shadow-sm',
    chipIdle: 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100',
    border: 'border-l-indigo-500',
  },
  SUPPORT: {
    pill: 'bg-teal-100 text-teal-900 border-teal-300',
    chipActive: 'bg-teal-600 text-white border-teal-700 shadow-sm',
    chipIdle: 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100',
    border: 'border-l-teal-500',
  },
  MARKETING: {
    pill: 'bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300',
    chipActive: 'bg-fuchsia-600 text-white border-fuchsia-700 shadow-sm',
    chipIdle: 'bg-fuchsia-50 text-fuchsia-900 border-fuchsia-200 hover:bg-fuchsia-100',
    border: 'border-l-fuchsia-500',
  },
  NOREPLY: {
    pill: 'bg-amber-100 text-amber-950 border-amber-300',
    chipActive: 'bg-amber-600 text-white border-amber-700 shadow-sm',
    chipIdle: 'bg-amber-50 text-amber-950 border-amber-200 hover:bg-amber-100',
    border: 'border-l-amber-500',
  },
  ADMIN: {
    pill: 'bg-rose-100 text-rose-900 border-rose-300',
    chipActive: 'bg-rose-600 text-white border-rose-700 shadow-sm',
    chipIdle: 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100',
    border: 'border-l-rose-500',
  },
};

function getEmailTypeStyle(type?: string | null) {
  const key = (type || '').toUpperCase();
  return (
    EMAIL_TYPE_BADGES[key] ?? {
      pill: 'bg-blue-100 text-blue-900 border-blue-300',
      chipActive: 'bg-blue-600 text-white border-blue-700 shadow-sm',
      chipIdle: 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100',
      border: 'border-l-blue-500',
    }
  );
}

function formatTenantEmailSaveError(err: unknown, fallback: string): string {
  const message = err instanceof Error ? err.message : fallback;
  if (message.includes('ux_tenant_email_addresses_tenant_type')) {
    return 'This tenant already has that From address for the selected email type. Edit the existing address, or use a different From address or type.';
  }
  return message || fallback;
}

export default function TenantEmailAddressesPage() {
  const { userId } = useAuth();
  const tenantId = useAdminTenantId();

  const [items, setItems] = useState<TenantEmailAddressDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [guideOpen, setGuideOpen] = useState(true);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<TenantEmailAddressDTO | null>(null);

  const [formData, setFormData] = useState<FormState>({
    emailAddress: '',
    copyToEmailAddress: '',
    replyToEmailAddress: '',
    emailType: 'INFO',
    displayName: '',
    isActive: true,
    isDefault: false,
    description: '',
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'ALL' | EmailTypeValue>('ALL');
  const [sortKey, setSortKey] = useState<string>('emailType');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [currentPage, setCurrentPage] = useState(0); // Zero-based page index
  const [pageSize] = useState(10); // Items per page

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [createFormMessage, setCreateFormMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [editFormMessage, setEditFormMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const {
    item: tooltipItem,
    anchorRect: tooltipAnchor,
    handleMouseEnter: handleTooltipEnter,
    handleMouseLeave: handleTooltipLeave,
    cancelClose: cancelTooltipClose,
    scheduleClose: scheduleTooltipClose,
    close: closeTooltip,
  } = useAdminHoverTooltip<TenantEmailAddressDTO>();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [list, count] = await Promise.all([
        fetchTenantEmailAddressesServer(currentPage, pageSize, tenantId),
        fetchTenantEmailAddressesCountServer(tenantId).catch(() => null),
      ]);
      setItems(list);
      if (typeof count === 'number') setTotalCount(count);
    } catch (err: any) {
      setError(err.message || 'Failed to load tenant email addresses');
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, tenantId]);

  useEffect(() => {
    if (userId) {
      void loadData();
    }
  }, [userId, loadData]);

  const resetForm = () => {
    setFormData({
      emailAddress: '',
      copyToEmailAddress: '',
      replyToEmailAddress: '',
      emailType: 'INFO',
      displayName: '',
      isActive: true,
      isDefault: false,
      description: '',
    });
    setCreateFormMessage(null);
    setEditFormMessage(null);
  };

  const handleCreate = async () => {
    try {
      if (!formData.emailAddress?.trim()) {
        setCreateFormMessage({ type: 'error', message: 'Email address is required' });
        return;
      }
      const copyToTrimmed = formData.copyToEmailAddress?.trim() || '';
      const replyToTrimmed = formData.replyToEmailAddress?.trim() || '';
      if (
        copyToTrimmed &&
        formData.emailAddress.trim().toLowerCase() === copyToTrimmed.toLowerCase()
      ) {
        setCreateFormMessage({
          type: 'error',
          message: 'From email and Copy-To email address must be different when both are provided',
        });
        return;
      }
      if (
        replyToTrimmed &&
        formData.emailAddress.trim().toLowerCase() === replyToTrimmed.toLowerCase()
      ) {
        setCreateFormMessage({
          type: 'error',
          message: 'From email and Reply-To email address must be different when both are provided',
        });
        return;
      }
      if (!formData.emailType) {
        setCreateFormMessage({ type: 'error', message: 'Email type is required' });
        return;
      }

      setLoading(true);
      const payload = {
        emailAddress: formData.emailAddress!.trim(),
        copyToEmailAddress: copyToTrimmed || null,
        replyToEmailAddress: replyToTrimmed || null,
        emailType: formData.emailType! as TenantEmailAddressDTO['emailType'],
        displayName: formData.displayName?.trim() || undefined,
        isActive: formData.isActive ?? true,
        isDefault: formData.isDefault ?? false,
        description: formData.description?.trim() || undefined,
      };

      await createTenantEmailAddressServer(payload as any, tenantId);
      setIsCreateModalOpen(false);
      resetForm();
      setToastMessage({ type: 'success', message: 'Email address created successfully' });
      setCurrentPage(0);
      void loadData();
    } catch (err: any) {
      setCreateFormMessage({
        type: 'error',
        message: formatTenantEmailSaveError(err, 'Failed to create email address'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedItem || !selectedItem.id) return;

    try {
      if (!formData.emailAddress?.trim()) {
        setEditFormMessage({ type: 'error', message: 'Email address is required' });
        return;
      }
      const copyToTrimmed = formData.copyToEmailAddress?.trim() || '';
      const replyToTrimmed = formData.replyToEmailAddress?.trim() || '';
      if (
        copyToTrimmed &&
        formData.emailAddress.trim().toLowerCase() === copyToTrimmed.toLowerCase()
      ) {
        setEditFormMessage({
          type: 'error',
          message: 'From email and Copy-To email address must be different when both are provided',
        });
        return;
      }
      if (
        replyToTrimmed &&
        formData.emailAddress.trim().toLowerCase() === replyToTrimmed.toLowerCase()
      ) {
        setEditFormMessage({
          type: 'error',
          message: 'From email and Reply-To email address must be different when both are provided',
        });
        return;
      }
      if (!formData.emailType) {
        setEditFormMessage({ type: 'error', message: 'Email type is required' });
        return;
      }

      setLoading(true);
      const patch: Partial<TenantEmailAddressDTO> = {
        emailAddress: formData.emailAddress!.trim(),
        copyToEmailAddress: copyToTrimmed || null,
        replyToEmailAddress: replyToTrimmed || null,
        emailType: formData.emailType as TenantEmailAddressDTO['emailType'],
        displayName: formData.displayName?.trim() || undefined,
        isActive: formData.isActive ?? true,
        isDefault: formData.isDefault ?? false,
        description: formData.description?.trim() || undefined,
      };

      await updateTenantEmailAddressServer(selectedItem.id, patch, tenantId);
      setIsEditModalOpen(false);
      setSelectedItem(null);
      resetForm();
      setToastMessage({ type: 'success', message: 'Email address updated successfully' });
      void loadData();
    } catch (err: any) {
      setEditFormMessage({
        type: 'error',
        message: formatTenantEmailSaveError(err, 'Failed to update email address'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem || !selectedItem.id) return;

    try {
      setLoading(true);
      await deleteTenantEmailAddressServer(selectedItem.id);
      setIsDeleteModalOpen(false);
      setSelectedItem(null);
      setToastMessage({ type: 'success', message: 'Email address deleted successfully' });
      const remainingCount = (totalCount ?? 0) - 1;
      const newTotalPages = Math.ceil(remainingCount / pageSize) || 1;
      if (currentPage >= newTotalPages && currentPage > 0) {
        setCurrentPage(newTotalPages - 1);
      }
      void loadData();
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to delete email address' });
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    resetForm();
    setSelectedItem(null);
    setCreateFormMessage(null);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (item: TenantEmailAddressDTO) => {
    setSelectedItem(item);
    setFormData({
      emailAddress: item.emailAddress,
      copyToEmailAddress: item.copyToEmailAddress ?? '',
      replyToEmailAddress: item.replyToEmailAddress ?? '',
      emailType: item.emailType,
      displayName: item.displayName,
      isActive: item.isActive,
      isDefault: item.isDefault,
      description: item.description,
    });
    setEditFormMessage(null);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (item: TenantEmailAddressDTO) => {
    setSelectedItem(item);
    setIsDeleteModalOpen(true);
  };

  // Reset to first page when search term changes
  useEffect(() => {
    if (searchTerm.trim()) {
      setCurrentPage(0);
    }
  }, [searchTerm]);

  const activeCount = useMemo(() => items.filter((i) => i.isActive).length, [items]);
  const defaultCount = useMemo(() => items.filter((i) => i.isDefault).length, [items]);
  const distinctTypes = useMemo(() => {
    const set = new Set(items.map((i) => (i.emailType || '').toUpperCase()).filter(Boolean));
    return Array.from(set);
  }, [items]);

  const filteredAndSortedItems = useMemo(() => {
    let data = [...items];

    if (selectedTypeFilter !== 'ALL') {
      data = data.filter((item) => (item.emailType || '').toUpperCase() === selectedTypeFilter);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      data = data.filter(
        (item) =>
          item.emailAddress.toLowerCase().includes(q) ||
          (item.displayName?.toLowerCase().includes(q) ?? false) ||
          (item.copyToEmailAddress?.toLowerCase().includes(q) ?? false) ||
          (item.replyToEmailAddress?.toLowerCase().includes(q) ?? false) ||
          item.emailType.toLowerCase().includes(q)
      );
    }

    if (sortKey) {
      data.sort((a, b) => {
        const aValue = (a as any)[sortKey];
        const bValue = (b as any)[sortKey];
        if (aValue == null && bValue != null) return sortDirection === 'asc' ? -1 : 1;
        if (aValue != null && bValue == null) return sortDirection === 'asc' ? 1 : -1;
        if (aValue == null && bValue == null) return 0;
        if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return data;
  }, [items, searchTerm, selectedTypeFilter, sortKey, sortDirection]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const SortableHeader = ({ label, columnKey }: { label: string; columnKey: string }) => (
    <button
      type="button"
      onClick={() => handleSort(columnKey)}
      className="flex items-center gap-1.5 text-left text-xs font-bold text-indigo-950 uppercase tracking-wider hover:text-indigo-700 cursor-pointer transition-colors duration-150"
      title={`Sort by ${label}`}
    >
      <span>{label}</span>
      {sortKey === columnKey ? (
        <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-indigo-200 text-indigo-800 text-[10px] font-extrabold">
          {sortDirection === 'asc' ? '↑' : '↓'}
        </span>
      ) : (
        <span className="text-indigo-400 text-[10px]" aria-hidden="true">
          ↕
        </span>
      )}
    </button>
  );

  const hasActiveFilters = searchTerm.trim().length > 0 || selectedTypeFilter !== 'ALL';

  if (loading && items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" style={adminPageTopStyle}>
        <AdminNavigation currentPage="tenant-email-addresses" />
        <div className="mt-6 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-teal-50 p-12 flex justify-center items-center shadow-sm">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-200 border-t-indigo-600 mx-auto mb-4" />
            <p className="text-sm font-semibold text-indigo-900">Loading tenant email addresses…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" style={adminPageTopStyle}>
      <AdminNavigation currentPage="tenant-email-addresses" />

      {/* Breadcrumb */}
      <nav className="flex mt-4 mb-5" aria-label="Breadcrumb">
        <ol className="inline-flex items-center flex-wrap gap-y-1 space-x-1 md:space-x-2">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="inline-flex items-center text-sm font-medium text-slate-700 hover:text-indigo-700 cursor-pointer transition-colors duration-200"
            >
              Admin Dashboard
            </Link>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="ml-1 text-sm font-semibold text-indigo-800 md:ml-2">
                Tenant Email Addresses
              </span>
            </div>
          </li>
        </ol>
      </nav>

      {/* Hero Header */}
      <header className="mb-6 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-teal-50 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                <svg className="w-3.5 h-3.5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                Email routing
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 px-3 py-1 text-xs font-bold">
                AWS SES Verified
              </span>
              {totalCount !== null ? (
                <span className="inline-flex items-center font-mono text-xs font-semibold text-violet-900 bg-violet-100 border border-violet-300 rounded-lg px-2.5 py-1">
                  {totalCount} {totalCount === 1 ? 'address' : 'addresses'}
                </span>
              ) : null}
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              Tenant Email Addresses
            </h1>
            <p className="mt-2 text-sm text-slate-700 max-w-3xl leading-relaxed">
              Configure the verified &ldquo;From&rdquo; email addresses for this tenant, categorized by type
              (info, sales, tickets, contact, support, noreply, and more). These addresses are used when sending
              emails from the platform.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 flex-shrink-0">
            <AdminBackButton href="/admin" label="Back to Admin" />
            <button
              type="button"
              onClick={openCreateModal}
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-200 motion-safe:hover:scale-105 px-6 cursor-pointer shadow-sm"
              title="Add Email Address"
              aria-label="Add Email Address"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-semibold text-indigo-700">Add Email Address</span>
            </button>
          </div>
        </div>
      </header>

      {/* KPI Stat Strip */}
      <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <AdminViewStatTile
          label="Total addresses"
          value={String(totalCount ?? items.length)}
          hint="Configured sender rows"
          tone="bg-indigo-50 border-indigo-300 text-indigo-950"
        />
        <AdminViewStatTile
          label="Active senders"
          value={String(activeCount)}
          hint={`Of ${items.length} loaded on this page`}
          tone="bg-emerald-50 border-emerald-300 text-emerald-950"
        />
        <AdminViewStatTile
          label="Default routes"
          value={String(defaultCount)}
          hint="Primary address per email type"
          tone="bg-amber-50 border-amber-300 text-amber-950"
        />
        <AdminViewStatTile
          label="Types on page"
          value={String(distinctTypes.length)}
          hint={distinctTypes.length > 0 ? distinctTypes.slice(0, 3).join(', ') : 'None yet'}
          tone="bg-violet-50 border-violet-300 text-violet-950"
        />
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border-2 border-rose-300 bg-rose-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-rose-900 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-rose-200 flex items-center justify-center">
              <svg className="w-5 h-5 text-rose-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold">Could not load email addresses</p>
              <p className="text-xs text-rose-800 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="flex-shrink-0 h-11 rounded-xl bg-rose-100 hover:bg-rose-200 border border-rose-300 px-4 text-sm font-semibold text-rose-800 cursor-pointer transition-colors duration-200"
          >
            Retry
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* Section 1: Configuration Guide */}
        <AdminViewSectionCard
          title="Email configuration guide"
          subtitle="How From, Copy-To, and Reply-To fields work for outbound and inbound mail"
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        >
          <div className="flex justify-end -mt-1 mb-1">
            <button
              type="button"
              onClick={() => setGuideOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 text-xs font-semibold text-teal-900 cursor-pointer transition-colors duration-200"
              aria-expanded={guideOpen}
            >
              <span>{guideOpen ? 'Hide guide' : 'Show guide'}</span>
              <svg
                className={`w-4 h-4 transition-transform duration-200 ${guideOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
          {guideOpen && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <AdminViewSubsection title="From (Required)" tone={ADMIN_VIEW_TONES.indigo}>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    The verified sender address shown in the &ldquo;From&rdquo; field when the platform sends email
                    for this type (e.g. <span className="font-semibold text-indigo-900">CONTACT</span>,{' '}
                    <span className="font-semibold text-sky-900">INFO</span>). Must be an AWS SES verified address.
                  </p>
                </AdminViewSubsection>
                <AdminViewSubsection title="Copy-To (Optional)" tone={ADMIN_VIEW_TONES.sky}>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    Leave empty if no extra copy is needed. When set, that address receives a duplicate of outbound
                    messages (for example, a manager CC on contact form submissions). Must differ from From.
                  </p>
                </AdminViewSubsection>
                <AdminViewSubsection title="Reply-To (Optional)" tone={ADMIN_VIEW_TONES.violet}>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    Leave empty to use the visitor&apos;s email on inbound notifications. When set, clicking
                    &ldquo;Reply&rdquo; routes to this address instead—e.g.{' '}
                    <span className="font-mono text-xs bg-violet-100 text-violet-900 px-1.5 py-0.5 rounded">
                      support@yourorg.org
                    </span>
                    . Must differ from From.
                  </p>
                </AdminViewSubsection>
              </div>
              <div className="rounded-xl border-2 border-amber-200 bg-amber-50/90 px-4 py-3 flex items-center gap-3 text-xs sm:text-sm text-amber-950">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-amber-200 flex items-center justify-center">
                  <svg className="w-4 h-4 text-amber-800" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <span className="font-medium">
                  Contact the platform administrator to add or verify sender addresses in AWS SES before use.
                </span>
              </div>
            </>
          )}
        </AdminViewSectionCard>

        {/* Section 2: Filter & Search */}
        <AdminViewSectionCard
          title="Filter & search"
          subtitle="Narrow by tenant scope, email type, or keyword"
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-end">
            <div className="min-w-0">
              <AdminTenantFilterField />
            </div>
            <div className="min-w-0">
              <label
                htmlFor="tenant-email-search"
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-900 mb-1.5"
              >
                <span className="inline-block w-1 h-3.5 rounded-full bg-sky-500" aria-hidden="true" />
                <span>Search addresses</span>
              </label>
              <div className="relative">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sky-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  id="tenant-email-search"
                  type="text"
                  placeholder="Search by From, Copy-To, Reply-To, display name, or type…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 border-2 border-sky-200 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-500 text-sm transition-colors duration-200"
                />
                {searchTerm ? (
                  <SearchFieldClearButton label="Clear email search" onClear={() => setSearchTerm('')} />
                ) : null}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-sky-100">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-900">Quick type filter</span>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedTypeFilter('ALL');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-100 hover:bg-fuchsia-200 border border-fuchsia-300 px-3 py-1 text-xs font-semibold text-fuchsia-800 cursor-pointer transition-colors duration-200"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Clear filters
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by email type">
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('ALL')}
                aria-pressed={selectedTypeFilter === 'ALL'}
                className={`px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-all duration-150 ${
                  selectedTypeFilter === 'ALL'
                    ? 'bg-slate-800 text-white border-slate-900 shadow-sm'
                    : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                }`}
              >
                ALL ({items.length})
              </button>
              {EMAIL_TYPES.map((type) => {
                const style = getEmailTypeStyle(type);
                const count = items.filter((i) => (i.emailType || '').toUpperCase() === type).length;
                const active = selectedTypeFilter === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSelectedTypeFilter(type)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-all duration-150 ${
                      active ? style.chipActive : style.chipIdle
                    }`}
                  >
                    {type}
                    {count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </AdminViewSectionCard>

        {/* Section 3: Configured Email Addresses */}
        <AdminViewSectionCard
          title="Configured email addresses"
          subtitle={
            hasActiveFilters
              ? `Showing ${filteredAndSortedItems.length} filtered of ${items.length} loaded on this page`
              : 'Hover over any type badge to view full address details'
          }
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          }
        >
          <AdminMobileCardList>
            {loading && filteredAndSortedItems.length === 0 ? (
              <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-6 text-center text-sm font-semibold text-indigo-800">
                Loading…
              </div>
            ) : filteredAndSortedItems.length === 0 ? (
              <div className="rounded-xl border-2 border-amber-200 bg-amber-50 p-6 text-center text-sm font-medium text-amber-900">
                {hasActiveFilters
                  ? 'No email addresses match your current filters.'
                  : 'No tenant email addresses configured yet.'}
              </div>
            ) : (
              filteredAndSortedItems.map((item) => {
                const typeStyle = getEmailTypeStyle(item.emailType);
                return (
                  <article
                    key={item.id ?? `${item.emailType}-${item.emailAddress}`}
                    className={`rounded-xl border-2 border-indigo-200 border-l-4 ${typeStyle.border} bg-white shadow-sm p-4 transition-shadow duration-200 hover:shadow-md`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                      <h3 className="text-sm font-mono font-bold text-slate-900 break-all min-w-0 flex-1">
                        {item.emailAddress || 'Unnamed address'}
                      </h3>
                      <span
                        className={`inline-flex px-2.5 py-0.5 text-xs font-bold rounded-full border shrink-0 ${typeStyle.pill}`}
                      >
                        {item.emailType}
                      </span>
                    </div>
                    <dl className="grid grid-cols-1 gap-2.5 text-sm text-slate-700 mb-4">
                      <div>
                        <dt className="text-[11px] font-bold text-indigo-900 uppercase tracking-wide">Display name</dt>
                        <dd className="break-words text-slate-900">{item.displayName || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold text-sky-900 uppercase tracking-wide">Copy-to</dt>
                        <dd className="font-mono text-xs break-all text-slate-800">
                          {item.copyToEmailAddress || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold text-violet-900 uppercase tracking-wide">Reply-to</dt>
                        <dd className="font-mono text-xs break-all text-slate-800">
                          {item.replyToEmailAddress || '—'}
                        </dd>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            item.isActive
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              : 'bg-rose-100 text-rose-900 border-rose-300'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${item.isActive ? 'bg-emerald-600' : 'bg-rose-600'}`}
                            aria-hidden="true"
                          />
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            item.isDefault
                              ? 'bg-amber-100 text-amber-950 border-amber-300'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {item.isDefault ? 'Default' : 'Secondary'}
                        </span>
                      </div>
                    </dl>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-indigo-100">
                      <AdminTableActionButtons
                        size="compact"
                        onEdit={() => openEditModal(item)}
                        onDelete={() => openDeleteModal(item)}
                        editTitle="Edit email address"
                        deleteTitle="Delete email address"
                      />
                    </div>
                  </article>
                );
              })
            )}
          </AdminMobileCardList>

          <div className="hidden md:block bg-white rounded-xl border-2 border-indigo-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-indigo-100" style={{ minWidth: '780px', width: '100%' }}>
                <thead className="bg-gradient-to-r from-indigo-50 via-blue-50 to-sky-50 border-b-2 border-indigo-200">
                  <tr>
                    <th className="px-4 py-3.5 text-left border-r border-indigo-200/70">
                      <SortableHeader label="Type" columnKey="emailType" />
                    </th>
                    <th className="px-4 py-3.5 text-left border-r border-indigo-200/70">
                      <SortableHeader label="From Email Address" columnKey="emailAddress" />
                    </th>
                    <th className="px-4 py-3.5 text-left border-r border-indigo-200/70">
                      <SortableHeader label="Copy-To Address" columnKey="copyToEmailAddress" />
                    </th>
                    <th className="px-4 py-3.5 text-left border-r border-indigo-200/70">
                      <SortableHeader label="Reply-To Address" columnKey="replyToEmailAddress" />
                    </th>
                    <th className="px-4 py-3.5 text-left border-r border-indigo-200/70">
                      <SortableHeader label="Display Name" columnKey="displayName" />
                    </th>
                    <th className="px-4 py-3.5 text-left border-r border-indigo-200/70">
                      <SortableHeader label="Active" columnKey="isActive" />
                    </th>
                    <th className="px-4 py-3.5 text-left">
                      <SortableHeader label="Default" columnKey="isDefault" />
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-indigo-100">
                  {loading && filteredAndSortedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm font-medium text-indigo-700">
                        Loading…
                      </td>
                    </tr>
                  ) : filteredAndSortedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm font-medium text-slate-600">
                        {hasActiveFilters
                          ? 'No email addresses match your current filters.'
                          : 'No tenant email addresses configured yet.'}
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedItems.map((item, index) => {
                      const typeStyle = getEmailTypeStyle(item.emailType);
                      return (
                        <tr
                          key={item.id ?? `${item.emailType}-${item.emailAddress}`}
                          className={`${
                            index % 2 === 0 ? 'bg-white' : 'bg-indigo-50/35'
                          } hover:bg-amber-50/70 transition-colors duration-150`}
                        >
                          <td
                            className="px-4 py-3.5 whitespace-nowrap border-r border-indigo-100 cursor-help"
                            onMouseEnter={(e) => handleTooltipEnter(item, e)}
                            onMouseLeave={handleTooltipLeave}
                            title="Hover for full email address details"
                          >
                            <span
                              className={`inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-full border ${typeStyle.pill}`}
                            >
                              {item.emailType}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-sm text-slate-900 border-r border-indigo-100">
                            <div className="space-y-2">
                              <div
                                className="max-w-[260px] truncate font-mono text-xs font-semibold text-slate-900"
                                title={item.emailAddress}
                              >
                                {item.emailAddress}
                              </div>
                              <AdminTableActionButtons
                                size="compact"
                                onEdit={() => openEditModal(item)}
                                onDelete={() => openDeleteModal(item)}
                                editTitle="Edit email address"
                                deleteTitle="Delete email address"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-mono text-slate-700 border-r border-indigo-100">
                            <span className="max-w-[190px] truncate block" title={item.copyToEmailAddress || '—'}>
                              {item.copyToEmailAddress || <span className="text-slate-400 font-sans">—</span>}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-mono text-slate-700 border-r border-indigo-100">
                            <span className="max-w-[190px] truncate block" title={item.replyToEmailAddress || '—'}>
                              {item.replyToEmailAddress || <span className="text-slate-400 font-sans">—</span>}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-sm font-medium text-slate-800 border-r border-indigo-100">
                            {item.displayName || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap border-r border-indigo-100">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full border ${
                                item.isActive
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                  : 'bg-rose-100 text-rose-900 border-rose-300'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${item.isActive ? 'bg-emerald-600' : 'bg-rose-600'}`}
                                aria-hidden="true"
                              />
                              {item.isActive ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full border ${
                                item.isDefault
                                  ? 'bg-amber-100 text-amber-950 border-amber-300'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {item.isDefault ? 'Yes' : 'No'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {tooltipItem && (
            <TenantEmailAddressDetailsTooltip
              item={tooltipItem}
              anchorRect={tooltipAnchor}
              onClose={closeTooltip}
              onTooltipMouseEnter={cancelTooltipClose}
              onTooltipMouseLeave={scheduleTooltipClose}
            />
          )}

          {/* Pagination Controls - Always visible, matching admin page style */}
          {(() => {
            const totalPages = Math.ceil((totalCount ?? 0) / pageSize) || 1;
            const displayPage = currentPage + 1;
            const isPrevDisabled = currentPage === 0 || loading;
            const isNextDisabled = currentPage >= totalPages - 1 || loading;
            const startItem = (totalCount ?? 0) > 0 ? currentPage * pageSize + 1 : 0;
            const endItem = (totalCount ?? 0) > 0 ? Math.min(currentPage * pageSize + pageSize, totalCount ?? 0) : 0;

            const handlePrevPage = () => {
              if (!isPrevDisabled) setCurrentPage((prev) => Math.max(0, prev - 1));
            };

            const handleNextPage = () => {
              if (!isNextDisabled) setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
            };

            return (
              <div className="mt-8">
                <div className="flex justify-between items-center">
                  <button
                    onClick={handlePrevPage}
                    disabled={isPrevDisabled}
                    className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer"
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
                    onClick={handleNextPage}
                    disabled={isNextDisabled}
                    className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md cursor-pointer"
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
                  {(totalCount ?? 0) > 0 ? (
                    <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                      <span className="text-sm text-gray-700">
                        Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                        <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                        <span className="font-bold text-blue-600">{totalCount}</span> email addresses
                      </span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                      <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-sm font-medium text-orange-700">No email addresses found</span>
                      <span className="text-sm text-orange-600">[No email addresses match your criteria]</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </AdminViewSectionCard>
      </div>

      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          className={`fixed top-5 right-5 flex items-center gap-3 px-4 py-3 rounded-xl border-2 shadow-lg z-50 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
              : 'bg-rose-50 border-rose-400 text-rose-950'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
              toastMessage.type === 'success' ? 'bg-emerald-200 text-emerald-700' : 'bg-rose-200 text-rose-700'
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d={toastMessage.type === 'success' ? 'M5 13l4 4L19 7' : 'M6 18L18 6M6 6l12 12'}
              />
            </svg>
          </div>
          <span className="text-sm font-semibold">{toastMessage.message}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 rounded-lg bg-blue-100 hover:bg-blue-200 p-1 text-blue-700 cursor-pointer transition-colors duration-150"
            aria-label="Dismiss notification"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          resetForm();
        }}
        title="Add Tenant Email Address"
        size="lg"
      >
        <TenantEmailAddressForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleCreate}
          onCancel={() => {
            setIsCreateModalOpen(false);
            resetForm();
          }}
          loading={loading}
          submitText="Create Email Address"
          message={createFormMessage}
        />
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedItem(null);
          resetForm();
        }}
        title="Edit Tenant Email Address"
        size="lg"
      >
        <TenantEmailAddressForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleEdit}
          onCancel={() => {
            setIsEditModalOpen(false);
            setSelectedItem(null);
            resetForm();
          }}
          loading={loading}
          submitText="Save Changes"
          message={editFormMessage}
        />
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedItem(null);
        }}
        title="Delete Tenant Email Address"
        size="md"
      >
        <div className="space-y-5">
          <div className="rounded-xl border-2 border-rose-200 bg-rose-50/70 p-4 flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-rose-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-rose-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="text-sm text-rose-950 min-w-0">
              <p className="font-semibold">This action cannot be undone.</p>
              <p className="mt-1 text-rose-900 break-all">
                Are you sure you want to delete{' '}
                <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-rose-200">
                  {selectedItem?.emailAddress}
                </span>
                {selectedItem?.emailType ? ` (${selectedItem.emailType})` : ''}?
              </p>
            </div>
          </div>
          <div className="flex flex-row gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                setIsDeleteModalOpen(false);
                setSelectedItem(null);
              }}
              disabled={loading}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 cursor-pointer disabled:opacity-50"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Keep Address</span>
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={loading}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <span className="font-semibold text-red-700">{loading ? 'Deleting…' : 'Delete Forever'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

interface TenantEmailAddressFormProps {
  formData: FormState;
  setFormData: React.Dispatch<React.SetStateAction<FormState>>;
  onSubmit: () => void;
  onCancel: () => void;
  loading: boolean;
  submitText: string;
  message: { type: 'success' | 'error'; message: string } | null;
}

function TenantEmailAddressForm({
  formData,
  setFormData,
  onSubmit,
  onCancel,
  loading,
  submitText,
  message,
}: TenantEmailAddressFormProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, type, value, checked } = e.target as any;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-4"
    >
      <AdminViewSubsection title="Sender & routing addresses" tone={ADMIN_VIEW_TONES.indigo}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="tenant-email-from-address" className="block text-xs font-bold uppercase tracking-wider text-indigo-900 mb-1">
              From Email Address <span className="text-rose-600">*</span>
            </label>
            <input
              id="tenant-email-from-address"
              type="email"
              name="emailAddress"
              value={formData.emailAddress || ''}
              onChange={handleChange}
              required
              placeholder="e.g. info@yourorg.org (AWS SES verified)"
              className="mt-1 block w-full border-2 border-indigo-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="tenant-email-copy-to" className="block text-xs font-bold uppercase tracking-wider text-sky-900 mb-1">
              Copy-To Email Address
            </label>
            <input
              id="tenant-email-copy-to"
              type="email"
              name="copyToEmailAddress"
              value={formData.copyToEmailAddress || ''}
              onChange={handleChange}
              className="mt-1 block w-full border-2 border-sky-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-500"
              placeholder="Optional CC / copy-to address"
            />
          </div>
          <div>
            <label htmlFor="tenant-email-reply-to" className="block text-xs font-bold uppercase tracking-wider text-violet-900 mb-1">
              Reply-To Email Address
            </label>
            <input
              id="tenant-email-reply-to"
              type="email"
              name="replyToEmailAddress"
              value={formData.replyToEmailAddress || ''}
              onChange={handleChange}
              className="mt-1 block w-full border-2 border-violet-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-violet-500"
              placeholder="Optional reply-to address"
            />
          </div>
        </div>
        <div className="mt-3 rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs text-indigo-900">
          <span className="font-semibold">From</span> is required and must be SES-verified.{' '}
          <span className="font-semibold">Copy-To</span> and <span className="font-semibold">Reply-To</span> are
          optional and must differ from From when provided.
        </div>
      </AdminViewSubsection>

      <AdminViewSubsection title="Classification & status" tone={ADMIN_VIEW_TONES.teal}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="tenant-email-type" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
              Email Type <span className="text-rose-600">*</span>
            </label>
            <select
              id="tenant-email-type"
              name="emailType"
              value={formData.emailType || 'INFO'}
              onChange={handleChange}
              className="mt-1 block w-full border-2 border-teal-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-teal-500"
            >
              {EMAIL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tenant-email-display-name" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
              Display Name
            </label>
            <input
              id="tenant-email-display-name"
              type="text"
              name="displayName"
              value={formData.displayName || ''}
              onChange={handleChange}
              className="mt-1 block w-full border-2 border-teal-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-teal-500"
              placeholder="e.g. Customer Support, Sales Team"
            />
          </div>
          <div className="md:col-span-2 flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 rounded-xl border-2 border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-sm font-semibold text-emerald-950 cursor-pointer">
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive ?? true}
                onChange={handleChange}
                className="h-4 w-4 text-emerald-600 border-emerald-400 rounded focus:ring-emerald-500"
              />
              <span>Active sender</span>
            </label>
            <label className="inline-flex items-center gap-2 rounded-xl border-2 border-amber-200 bg-amber-50/70 px-3.5 py-2 text-sm font-semibold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                name="isDefault"
                checked={formData.isDefault ?? false}
                onChange={handleChange}
                className="h-4 w-4 text-amber-600 border-amber-400 rounded focus:ring-amber-500"
              />
              <span>Default for this type</span>
            </label>
          </div>
        </div>
      </AdminViewSubsection>

      <AdminViewSubsection title="Notes" tone={ADMIN_VIEW_TONES.violet}>
        <label htmlFor="tenant-email-description" className="block text-xs font-bold uppercase tracking-wider text-violet-900 mb-1">
          Description
        </label>
        <textarea
          id="tenant-email-description"
          name="description"
          value={formData.description || ''}
          onChange={handleChange}
          rows={3}
          className="mt-1 block w-full border-2 border-violet-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-violet-500"
          placeholder="Optional notes about how this address is used"
        />
      </AdminViewSubsection>

      {message && (
        <div
          role="alert"
          className={`rounded-xl border-2 px-4 py-3 text-sm font-medium ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {message.message}
        </div>
      )}

      <div className="flex flex-row gap-3 sm:gap-4 pt-3 border-t border-indigo-100">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          disabled={loading}
          title="Cancel"
          aria-label="Cancel"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <span className="font-semibold text-blue-700">Cancel</span>
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          title={submitText}
          aria-label={submitText}
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
            {loading ? (
              <svg className="animate-spin w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </div>
          <span className="font-semibold text-green-700">{loading ? 'Saving…' : submitText}</span>
        </button>
      </div>
    </form>
  );
}
