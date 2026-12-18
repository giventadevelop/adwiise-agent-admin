'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { OfficialDocumentCategoryDTO } from '@/types';
import type { OfficialDocumentCategoriesPageResult } from '../official-documents/ApiServerActions';
import {
  createOfficialDocumentCategoryServer,
  deleteOfficialDocumentCategoryServer,
  fetchOfficialDocumentCategoriesPagedServer,
  patchOfficialDocumentCategoryServer,
} from '../official-documents/ApiServerActions';
import AdminNavigation from '@/components/AdminNavigation';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import AdminTenantFilterField from '../AdminTenantFilterField';
import { useAdminTenantId } from '../AdminTenantContext';
import { getClientTenantId } from '@/lib/env';
import Modal from '@/components/ui/Modal';
import AdminLabeledIconButton, { AdminFormActionBar } from '@/components/admin/AdminLabeledIconButton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type Props =
  | {
      mode: 'api';
      initialData: OfficialDocumentCategoriesPageResult;
      listPageSize: number;
      tenantLabel: string;
    }
  | {
      mode: 'fallback';
      categories: OfficialDocumentCategoryDTO[];
      message?: string;
      source: 'api' | 'fallback';
      /** Shown when paginated API failed (e.g. 500) in addition to `message`. */
      apiError?: string;
      tenantLabel: string;
    };

const emptyForm = (defaultTenant = '') => ({
  slug: '',
  displayName: '',
  description: '',
  sortOrder: 0,
  isActive: true,
  tenantId: defaultTenant,
});

export default function OfficialDocumentCategoriesClient(props: Props) {
  const router = useRouter();
  const adminTenantId = useAdminTenantId();
  const envTenantId = getClientTenantId();
  const tenantId = adminTenantId || envTenantId || undefined;

  const [listLoading, setListLoading] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);

  const [content, setContent] = useState<OfficialDocumentCategoryDTO[]>(
    props.mode === 'api' ? props.initialData.content : props.categories
  );
  const [totalElements, setTotalElements] = useState(
    props.mode === 'api' ? props.initialData.totalElements : props.categories.length
  );
  const [totalPages, setTotalPages] = useState(
    props.mode === 'api' ? props.initialData.totalPages : 1
  );
  const [currentPage, setCurrentPage] = useState(props.mode === 'api' ? props.initialData.page : 0);
  const pageSize = props.mode === 'api' ? props.listPageSize : 20;

  const goToPage = useCallback(
    async (page: number) => {
      if (props.mode !== 'api') return;
      setListLoading(true);
      setOpError(null);
      try {
        const res = await fetchOfficialDocumentCategoriesPagedServer({
          page,
          size: pageSize,
          activeOnly: false,
          tenantId: adminTenantId,
        });
        if (!res.ok) {
          setOpError(
            res.reason === 'not_found' ? 'Categories API is not available.' : res.message || 'Failed to load.',
          );
          return;
        }
        setContent(res.data.content);
        setTotalElements(res.data.totalElements);
        setTotalPages(res.data.totalPages);
        setCurrentPage(res.data.page);
      } finally {
        setListLoading(false);
      }
    },
    [props.mode, pageSize, adminTenantId],
  );

  const reloadList = useCallback(async () => {
    await goToPage(currentPage);
  }, [goToPage, currentPage]);

  useEffect(() => {
    if (props.mode !== 'api') return;
    void goToPage(0);
    // Reload when tenant filter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminTenantId]);

  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<OfficialDocumentCategoryDTO | null>(null);
  const [form, setForm] = useState(() => emptyForm(tenantId || ''));
  const [saveBusy, setSaveBusy] = useState(false);

  const [deleting, setDeleting] = useState<OfficialDocumentCategoryDTO | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const openAdd = () => {
    setOpError(null);
    setForm(emptyForm(tenantId || ''));
    setAddOpen(true);
  };

  const openEdit = (c: OfficialDocumentCategoryDTO) => {
    if (c.id == null) {
      setOpError('This row has no id — it cannot be edited (fallback data).');
      return;
    }
    setOpError(null);
    setEditing(c);
    setForm({
      slug: c.slug,
      displayName: c.displayName,
      description: c.description ?? '',
      sortOrder: c.sortOrder ?? 0,
      isActive: c.isActive !== false,
      tenantId: c.tenantId || tenantId || '',
    });
    setEditOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.slug.trim() || !form.displayName.trim()) {
      setOpError('Slug and display name are required.');
      return;
    }
    const scopeTenant = form.tenantId.trim() || adminTenantId || envTenantId;
    if (!scopeTenant) {
      setOpError('Select a Tenant ID in the search filter (or enter one on the form).');
      return;
    }
    setSaveBusy(true);
    setOpError(null);
    try {
      const res = await createOfficialDocumentCategoryServer(
        {
          slug: form.slug,
          displayName: form.displayName,
          description: form.description,
          sortOrder: Number(form.sortOrder) || 0,
          isActive: form.isActive,
          tenantId: scopeTenant,
        },
        scopeTenant,
      );
      if (!res.ok) {
        setOpError(res.message);
        return;
      }
      setAddOpen(false);
      setForm(emptyForm(tenantId || ''));
      await goToPage(0);
    } finally {
      setSaveBusy(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.id) return;
    if (!form.slug.trim() || !form.displayName.trim()) {
      setOpError('Slug and display name are required.');
      return;
    }
    const scopeTenant = form.tenantId.trim() || adminTenantId || editing.tenantId;
    setSaveBusy(true);
    setOpError(null);
    try {
      const res = await patchOfficialDocumentCategoryServer(
        editing.id,
        {
          slug: form.slug,
          displayName: form.displayName,
          description: form.description,
          sortOrder: Number(form.sortOrder) || 0,
          isActive: form.isActive,
          ...(scopeTenant ? { tenantId: scopeTenant } : {}),
        },
        scopeTenant,
      );
      if (!res.ok) {
        setOpError(res.message);
        return;
      }
      setEditOpen(false);
      setEditing(null);
      await reloadList();
      router.refresh();
    } finally {
      setSaveBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting?.id) return;
    const prevLen = content.length;
    const prevPage = currentPage;
    setDeleteBusy(true);
    setOpError(null);
    try {
      const res = await deleteOfficialDocumentCategoryServer(
        deleting.id,
        deleting.tenantId || adminTenantId,
      );
      if (!res.ok) {
        setOpError(res.message);
        return;
      }
      setDeleting(null);
      const onlyRowOnPage = prevLen === 1;
      const targetPage = onlyRowOnPage && prevPage > 0 ? prevPage - 1 : prevPage;
      await goToPage(targetPage);
      router.refresh();
    } finally {
      setDeleteBusy(false);
    }
  };

  const displayPage = currentPage + 1;
  const tp = Math.max(totalPages, 1);
  const isPrevDisabled = currentPage <= 0 || listLoading;
  const isNextDisabled = currentPage >= tp - 1 || listLoading;
  const startItem = totalElements > 0 ? currentPage * pageSize + 1 : 0;
  const endItem =
    totalElements > 0 ? Math.min(currentPage * pageSize + content.length, totalElements) : 0;

  const isApi = props.mode === 'api';
  const displayTenantLabel = adminTenantId || props.tenantLabel;

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation contextLine="Official document category slugs for this tenant — used by uploads and year bundles." />

      <AdminBreadcrumb
        accent="indigo-violet"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          {
            label: 'Official Documents',
            href: adminTenantId
              ? `/admin/official-documents?tenant=${encodeURIComponent(adminTenantId)}`
              : '/admin/official-documents',
            tone: 'indigo',
          },
          { label: 'Categories', tone: 'violet' },
        ]}
      />

      <AdminPageHero
        tone="violet-fuchsia"
        className="mb-0"
        badges={[
          { label: 'Categories', tone: 'violet', uppercase: true },
          { label: `${totalElements} Total`, tone: 'fuchsia' },
        ]}
        title="Official Document Categories"
        description="Manage category slugs used for bulk upload and year bundles. Filter and CRUD by Tenant ID."
        actions={
          <div className="flex flex-wrap gap-3">
            <Link
              href={
                adminTenantId
                  ? `/admin/official-documents?tenant=${encodeURIComponent(adminTenantId)}`
                  : '/admin/official-documents'
              }
              className="flex-shrink-0 h-14 min-h-[44px] rounded-xl bg-teal-100 hover:bg-teal-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-5"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <span className="font-semibold text-teal-700">Official Documents</span>
            </Link>
            {isApi && (
              <button
                type="button"
                onClick={openAdd}
                disabled={listLoading}
                className="flex-shrink-0 h-14 min-h-[44px] w-full sm:w-auto rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50"
                title="Add category"
                aria-label="Add category"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="font-semibold text-indigo-700">Add category</span>
              </button>
            )}
          </div>
        }
      />

      <AdminViewSectionCard
        title="Search & Filters"
        subtitle="Select a Tenant ID to list categories for that tenant"
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 items-end">
          <AdminTenantFilterField />
          <div className="text-sm text-gray-600 md:col-span-2">
            Select a Tenant ID to list categories for that tenant. Add / edit / delete use the selected (or form) tenant.
          </div>
        </div>
      </AdminViewSectionCard>

      {props.mode === 'fallback' && props.message && (
        <div
          className={`mb-6 rounded-lg border p-4 text-sm ${
            props.source === 'fallback'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-blue-200 bg-blue-50 text-blue-900'
          }`}
          role="status"
        >
          {props.source === 'fallback' && <strong className="block mb-1">Fallback list</strong>}
          {props.message}
        </div>
      )}
      {props.mode === 'fallback' && props.apiError && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
          {props.apiError}
        </div>
      )}

      <p className="text-gray-600 text-sm mb-4">
        Rows in <code className="text-sm bg-gray-100 px-1 rounded">official_document_category</code>
        {adminTenantId ? (
          <>
            {' '}
            for tenant <code className="text-sm bg-gray-100 px-1 rounded">{displayTenantLabel}</code>
          </>
        ) : (
          <> (all tenants — select Tenant ID to filter)</>
        )}
        . Slugs must match bulk upload.
      </p>

      {opError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {opError}
        </div>
      )}

      <p className="text-sm text-gray-500 mb-6">
        {isApi
          ? 'Create, edit, or delete categories. Slugs should stay stable once documents reference them.'
          : 'CRUD is disabled until GET /api/official-document-categories returns data from your backend.'}
      </p>

      <AdminViewSectionCard
        title="Category Directory"
        subtitle={`${totalElements} categor${totalElements === 1 ? 'y' : 'ies'}${listLoading ? ' · Loading…' : ''}${props.mode === 'fallback' ? ` (${props.source === 'fallback' ? 'fallback' : 'read-only'})` : ''}`}
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
        }
      >
        {content.length > 0 ? (
          <AdminMobileCardList className="p-4">
            {content.map((c) => (
              <article
                key={`m-${c.id ?? c.slug}`}
                className="rounded-xl border-2 border-blue-200 bg-white shadow-sm p-4"
              >
                <h3 className="text-base font-bold text-gray-900 break-words mb-1">{c.displayName}</h3>
                <p className="text-sm font-mono text-gray-700 mb-3 break-all">{c.slug}</p>
                <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
                  <div>
                    <dt className="text-xs font-semibold text-blue-800 uppercase">Sort</dt>
                    <dd>{c.sortOrder ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-blue-800 uppercase">Active</dt>
                    <dd>{c.isActive === false ? 'No' : 'Yes'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs font-semibold text-blue-800 uppercase">Tenant</dt>
                    <dd className="font-mono text-xs break-all">{c.tenantId ?? '—'}</dd>
                  </div>
                  {c.description ? (
                    <div className="col-span-2">
                      <dt className="text-xs font-semibold text-blue-800 uppercase">Description</dt>
                      <dd>{c.description}</dd>
                    </div>
                  ) : null}
                </dl>
                {isApi && (
                  <div className="flex flex-wrap gap-2">
                    <AdminLabeledIconButton
                      label="Edit"
                      intent="edit"
                      size="sm"
                      disabled={listLoading || c.id == null}
                      onClick={() => openEdit(c)}
                    />
                    <AdminLabeledIconButton
                      label="Delete"
                      intent="delete"
                      size="sm"
                      disabled={listLoading || c.id == null}
                      onClick={() => {
                        setOpError(null);
                        setDeleting(c);
                      }}
                    />
                  </div>
                )}
              </article>
            ))}
          </AdminMobileCardList>
        ) : (
          <div className="md:hidden p-4">
            <div className="rounded-xl border-2 border-orange-200 bg-orange-50 p-6 text-center text-sm text-orange-800">
              No categories{isApi ? ' on this page.' : '.'}
            </div>
          </div>
        )}

        <div className="hidden md:block overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {isApi && (
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-28">
                    Actions
                  </th>
                )}
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tenant ID
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sort</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Active</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Slug</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Display name
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Description
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {content.length === 0 ? (
                <tr>
                  <td colSpan={isApi ? 7 : 6} className="px-4 py-10 text-center text-gray-500">
                    No categories{isApi ? ' on this page.' : '.'}
                  </td>
                </tr>
              ) : (
                content.map((c) => (
                  <tr key={c.id ?? c.slug}>
                    {isApi && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-2">
                          <AdminLabeledIconButton
                            label="Edit"
                            intent="edit"
                            size="sm"
                            disabled={listLoading || c.id == null}
                            onClick={() => openEdit(c)}
                          />
                          <AdminLabeledIconButton
                            label="Delete"
                            intent="delete"
                            size="sm"
                            disabled={listLoading || c.id == null}
                            onClick={() => {
                              setOpError(null);
                              setDeleting(c);
                            }}
                          />
                        </div>
                      </td>
                    )}
                    <td className="px-4 py-3 text-sm font-mono text-gray-700">{c.tenantId ?? '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{c.sortOrder ?? '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{c.isActive === false ? 'No' : 'Yes'}</td>
                    <td className="px-4 py-3 text-sm font-mono text-gray-900">{c.slug}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{c.displayName}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 max-w-xl">{c.description ?? '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {isApi && (
          <div className="mt-8 px-4 pb-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={isPrevDisabled}
                className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
                title="Previous Page"
                aria-label="Previous Page"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
                <span>Previous</span>
              </button>
              <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
                <span className="text-sm font-bold text-blue-700">
                  Page <span className="text-blue-600">{displayPage}</span> of{' '}
                  <span className="text-blue-600">{tp}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={isNextDisabled}
                className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
                title="Next Page"
                aria-label="Next Page"
              >
                <span>Next</span>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
            <div className="text-center mt-3">
              {totalElements > 0 ? (
                <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                  <span className="text-sm text-gray-700">
                    Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
                    <span className="font-bold text-blue-600">{endItem}</span> of{' '}
                    <span className="font-bold text-blue-600">{totalElements}</span> categories
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                  <span className="text-sm font-medium text-orange-700">No categories</span>
                </div>
              )}
            </div>
          </div>
        )}
      </AdminViewSectionCard>

      <Modal isOpen={addOpen} onClose={() => !saveBusy && setAddOpen(false)} title="Add category">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Tenant ID *</label>
            <input
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2 font-mono text-sm"
              value={form.tenantId}
              onChange={(e) => setForm((f) => ({ ...f, tenantId: e.target.value }))}
              placeholder="tenant_…"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Slug *</label>
            <input
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              placeholder="e.g. parish-council"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Display name *</label>
            <input
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Sort order</label>
            <input
              type="number"
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              value={form.sortOrder}
              onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            Active
          </label>
          <AdminFormActionBar
            className="pt-2"
            onCancel={() => setAddOpen(false)}
            cancelDisabled={saveBusy}
            primaryType="submit"
            primaryIntent="create"
            primaryLabel={saveBusy ? 'Saving…' : 'Create'}
            primaryDisabled={saveBusy}
          />
        </form>
      </Modal>

      <Modal isOpen={editOpen} onClose={() => !saveBusy && setEditOpen(false)} title="Edit category">
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Tenant ID *</label>
            <input
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2 font-mono text-sm"
              value={form.tenantId}
              onChange={(e) => setForm((f) => ({ ...f, tenantId: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Slug *</label>
            <input
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Display name *</label>
            <input
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              value={form.displayName}
              onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Sort order</label>
            <input
              type="number"
              className="mt-1 block w-full border border-gray-300 rounded-lg px-3 py-2"
              value={form.sortOrder}
              onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            Active
          </label>
          <AdminFormActionBar
            className="pt-2"
            onCancel={() => setEditOpen(false)}
            cancelDisabled={saveBusy}
            primaryType="submit"
            primaryIntent="save"
            primaryLabel={saveBusy ? 'Saving…' : 'Save'}
            primaryDisabled={saveBusy}
          />
        </form>
      </Modal>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && !deleteBusy && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete category?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting
                ? `This will remove “${deleting.displayName}” (${deleting.slug}). Documents referencing this category may be affected.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
              disabled={deleteBusy}
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Cancel</span>
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50"
              disabled={deleteBusy}
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                {deleteBusy ? (
                  <svg className="animate-spin w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-red-700">{deleteBusy ? 'Deleting…' : 'Delete'}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminPageShell>
  );
}
