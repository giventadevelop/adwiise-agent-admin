'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { GalleryCategoryDTO } from '@/types';
import {
  createGalleryCategoryServer,
  deleteGalleryCategoryServer,
  fetchGalleryCategoriesServer,
  updateGalleryCategoryServer,
} from './ApiServerActions';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import AdminLabeledIconButton, { AdminFormActionBar } from '@/components/admin/AdminLabeledIconButton';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import { Modal } from '@/components/Modal';
import ErrorDialog from '@/components/ErrorDialog';
import { FormApiErrorBanner } from '@/components/FormApiErrorBanner';
import { formatUnknownError, type FormattedBackendError } from '@/lib/api/formatBackendError';
import { slugifyEventTitle, EVENT_SLUG_MAX_LENGTH } from '@/lib/eventSlug';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type FormState = {
  displayName: string;
  slug: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
};

const EMPTY_FORM: FormState = {
  displayName: '',
  slug: '',
  description: '',
  sortOrder: 0,
  isActive: true,
};

function slugifyCategory(input: string): string {
  let s = slugifyEventTitle(input);
  if (s.startsWith('event-') && /^\d+$/.test(s.slice(6))) {
    s = `category-${s.slice(6)}`;
  }
  return s.slice(0, EVENT_SLUG_MAX_LENGTH);
}

export default function GalleryCategoriesClient({
  initialCategories,
}: {
  initialCategories: GalleryCategoryDTO[];
}) {
  const tenantId = useAdminTenantId();
  const [categories, setCategories] = useState(initialCategories);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GalleryCategoryDTO | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<FormattedBackendError | null>(null);
  const [showFormErrorDialog, setShowFormErrorDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GalleryCategoryDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tenantQuery = tenantId ? `?tenant=${encodeURIComponent(tenantId)}` : '';
  const albumsHref = `/admin/gallery/albums${tenantQuery}`;

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchGalleryCategoriesServer(tenantId || undefined, {
        includeInactive: true,
      });
      setCategories(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSlugTouched(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: GalleryCategoryDTO) => {
    setEditing(cat);
    setForm({
      displayName: cat.displayName || '',
      slug: cat.slug || '',
      description: cat.description || '',
      sortOrder: typeof cat.sortOrder === 'number' ? cat.sortOrder : 0,
      isActive: cat.isActive !== false,
    });
    setSlugTouched(true);
    setFormError(null);
    setModalOpen(true);
  };

  const handleDisplayNameChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      displayName: value,
      slug: slugTouched ? prev.slug : slugifyCategory(value),
    }));
  };

  const handleSave = async () => {
    const displayName = form.displayName.trim();
    if (!displayName) {
      setFormError({
        title: 'Validation',
        message: 'Display name is required',
        field: 'displayName',
      });
      setShowFormErrorDialog(true);
      return;
    }
    const slug = (form.slug.trim() || slugifyCategory(displayName)).toLowerCase();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
      setFormError({
        title: 'Validation',
        message: 'Slug must be lowercase letters, numbers, and hyphens only',
        field: 'slug',
      });
      setShowFormErrorDialog(true);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editing?.id != null) {
        await updateGalleryCategoryServer(
          editing.id,
          {
            displayName,
            slug,
            description: form.description.trim() || null,
            sortOrder: Number(form.sortOrder) || 0,
            isActive: form.isActive,
          },
          tenantId || undefined,
        );
      } else {
        await createGalleryCategoryServer(
          {
            displayName,
            slug,
            description: form.description.trim() || null,
            sortOrder: Number(form.sortOrder) || 0,
            isActive: form.isActive,
          },
          tenantId || undefined,
        );
      }
      setModalOpen(false);
      await reload();
    } catch (err) {
      const formatted = formatUnknownError(err, 'Failed to save category');
      setFormError(formatted);
      setShowFormErrorDialog(true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    try {
      await deleteGalleryCategoryServer(deleteTarget.id, tenantId || undefined);
      setDeleteTarget(null);
      await reload();
    } catch (err) {
      setFormError(formatUnknownError(err, 'Failed to delete category'));
      setShowFormErrorDialog(true);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminBreadcrumb
        accent="emerald-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Gallery Albums', href: albumsHref, tone: 'emerald' },
          { label: 'Categories', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        badges={[
          { label: 'Gallery', tone: 'emerald', uppercase: true },
          { label: `${categories.length} Categor${categories.length === 1 ? 'y' : 'ies'}`, tone: 'teal' },
        ]}
        title="Gallery Categories"
        description="Tenant-scoped groups for public gallery albums (e.g. Ecumenical Visits, Major Events). Albums pick one category on create/edit. Deleting a category unassigns it from albums."
        actions={
          <div className="flex flex-wrap gap-2">
            <AdminLabeledIconButton label="Back to albums" intent="cancel" href={albumsHref} size="sm" />
            <AdminLabeledIconButton label="Add category" intent="create" onClick={openCreate} size="sm" />
          </div>
        }
      />

      {!tenantId ? (
        <div className="rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Select a specific tenant in the admin bar so categories are created for the correct site.
          Without a tenant, create/update may fail or attach to the wrong workspace.
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      ) : null}

      <AdminViewSectionCard
        title="Category List"
        subtitle="Manage display names, slugs, sort order, and active state"
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
        }
      >
        {loading && categories.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading categories…</div>
        ) : categories.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">No gallery categories yet</p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Create at least one category so album create/edit can offer choices beyond Uncategorized.
            </p>
            <AdminLabeledIconButton label="Add category" intent="create" onClick={openCreate} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-teal-600 to-cyan-700 text-white">
                  {['Display name', 'Slug', 'Sort', 'Status', 'Actions'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide border border-teal-500/50"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map((cat, index) => (
                  <tr
                    key={cat.id}
                    className={`transition-colors hover:bg-teal-50/60 ${
                      index % 2 === 0 ? 'bg-white' : 'bg-slate-50/80'
                    }`}
                  >
                    <td className="px-4 py-3 text-sm font-semibold text-slate-900 border border-slate-200">
                      {cat.displayName || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700 border border-slate-200">
                      {cat.slug || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm border border-slate-200">{cat.sortOrder ?? 0}</td>
                    <td className="px-4 py-3 text-sm border border-slate-200">
                      {cat.isActive !== false ? (
                        <span className="inline-flex px-2 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 border border-slate-200">
                      <AdminTableActionButtons
                        onEdit={() => openEdit(cat)}
                        onDelete={() => setDeleteTarget(cat)}
                        size="compact"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminViewSectionCard>

      <p className="text-xs text-slate-500">
        After you add categories, assign them on{' '}
        <Link href={albumsHref} className="text-indigo-700 font-semibold underline hover:text-indigo-900">
          Gallery Albums
        </Link>
        .
      </p>

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? 'Edit category' : 'Add category'}
      >
        <div className="space-y-4">
          {formError ? <FormApiErrorBanner error={formError} /> : null}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="cat-display-name">
              Display name *
            </label>
            <input
              id="cat-display-name"
              type="text"
              value={form.displayName}
              onChange={(e) => handleDisplayNameChange(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Major Events"
              maxLength={255}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="cat-slug">
              Slug *
            </label>
            <input
              id="cat-slug"
              type="text"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setForm((prev) => ({ ...prev, slug: e.target.value }));
              }}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="major-events"
              maxLength={EVENT_SLUG_MAX_LENGTH}
            />
            <p className="mt-1 text-xs text-gray-500">Lowercase letters, numbers, hyphens. Unique per tenant.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="cat-description">
              Description
            </label>
            <textarea
              id="cat-description"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="cat-sort">
                Sort order
              </label>
              <input
                id="cat-sort"
                type="number"
                value={form.sortOrder}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, sortOrder: parseInt(e.target.value, 10) || 0 }))
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700" htmlFor="cat-active">
                <input
                  id="cat-active"
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                />
                Active (shown on album forms)
              </label>
            </div>
          </div>
          <AdminFormActionBar
            onCancel={() => {
              if (!saving) setModalOpen(false);
            }}
            onPrimary={() => void handleSave()}
            primaryLabel={saving ? 'Saving…' : editing ? 'Save' : 'Create'}
            primaryIntent="save"
            primaryDisabled={saving}
            cancelDisabled={saving}
          />
        </div>
      </Modal>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete category?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete &quot;{deleteTarget?.displayName || deleteTarget?.slug}&quot;? Albums using it become
              Uncategorized. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              disabled={deleting}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
            >
              <span className="font-semibold text-blue-700">Cancel</span>
            </AlertDialogCancel>
            <AdminLabeledIconButton
              label={deleting ? 'Deleting…' : 'Delete'}
              intent="delete"
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="flex-1"
            />
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ErrorDialog
        isOpen={showFormErrorDialog}
        onClose={() => setShowFormErrorDialog(false)}
        title={formError?.title || 'Category error'}
        message={formError?.message || 'Something went wrong'}
        detail={formError?.detail}
      />
    </div>
  );
}
