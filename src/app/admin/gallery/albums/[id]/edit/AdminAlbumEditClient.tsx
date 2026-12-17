'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { GalleryAlbumDTO, GalleryCategoryDTO } from '@/types';
import {
  updateAlbumServer,
  deleteAlbumServer,
} from '../../ApiServerActions';
import { fetchGalleryCategoriesServer } from '../../../categories/ApiServerActions';
import { Modal } from '@/components/Modal';
import GalleryAlbumCoverImageUpload from '@/components/admin/gallery/GalleryAlbumCoverImageUpload';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import ErrorDialog from '@/components/ErrorDialog';
import AdminLabeledIconButton, { AdminFormActionBar } from '@/components/admin/AdminLabeledIconButton';
import { FormApiErrorBanner } from '@/components/FormApiErrorBanner';
import { formatUnknownError, type FormattedBackendError } from '@/lib/api/formatBackendError';
import { slugifyAlbumTitle, EVENT_SLUG_MAX_LENGTH } from '@/lib/eventSlug';

interface AdminAlbumEditClientProps {
  initialAlbum: GalleryAlbumDTO;
}

export default function AdminAlbumEditClient({ initialAlbum }: AdminAlbumEditClientProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [showAdvancedCoverUrl, setShowAdvancedCoverUrl] = useState(false);
  const [error, setError] = useState<FormattedBackendError | null>(null);
  const [showSaveErrorDialog, setShowSaveErrorDialog] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteError, setDeleteError] = useState<FormattedBackendError | null>(null);
  const [showDeleteErrorDialog, setShowDeleteErrorDialog] = useState(false);
  const [categories, setCategories] = useState<GalleryCategoryDTO[]>([]);
  const [formData, setFormData] = useState({
    title: initialAlbum.title || '',
    slug: initialAlbum.slug || '',
    description: initialAlbum.description || '',
    coverImageUrl: initialAlbum.coverImageUrl || '',
    isPublic: initialAlbum.isPublic ?? true,
    isFeatured: initialAlbum.isFeatured ?? false,
    displayOrder: initialAlbum.displayOrder || 0,
    galleryCategoryId: initialAlbum.galleryCategoryId
      ? String(initialAlbum.galleryCategoryId)
      : initialAlbum.galleryCategory?.id
        ? String(initialAlbum.galleryCategory.id)
        : '',
  });

  const albumTenantId = initialAlbum.tenantId?.trim() || '';

  useEffect(() => {
    let cancelled = false;
    async function loadCategories() {
      try {
        const list = await fetchGalleryCategoriesServer(initialAlbum.tenantId);
        if (!cancelled) setCategories(list);
      } catch {
        if (!cancelled) setCategories([]);
      }
    }
    void loadCategories();
    return () => {
      cancelled = true;
    };
  }, [initialAlbum.tenantId]);

  const albumsListHref = initialAlbum.tenantId
    ? `/admin/gallery/albums?tenant=${encodeURIComponent(initialAlbum.tenantId)}`
    : '/admin/gallery/albums';

  const categoriesManageHref = albumTenantId
    ? `/admin/gallery/categories?tenant=${encodeURIComponent(albumTenantId)}`
    : '/admin/gallery/categories';

  /** Active list plus current album category if inactive/missing from the fetch. */
  const categorySelectOptions: GalleryCategoryDTO[] = (() => {
    const currentId = formData.galleryCategoryId;
    if (!currentId) return categories;
    if (categories.some((c) => String(c.id) === currentId)) return categories;
    const nested = initialAlbum.galleryCategory;
    if (nested && String(nested.id) === currentId) {
      return [nested, ...categories];
    }
    return [
      {
        id: Number(currentId),
        displayName:
          nested?.displayName ||
          nested?.slug ||
          `Category ${currentId} (inactive)`,
        slug: nested?.slug || `category-${currentId}`,
        isActive: false,
        tenantId: albumTenantId || nested?.tenantId || '',
      } as GalleryCategoryDTO,
      ...categories,
    ];
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setShowSaveErrorDialog(false);

    try {
      await updateAlbumServer(
        initialAlbum.id!,
        {
          title: formData.title,
          slug: slugifyAlbumTitle(formData.slug),
          description: formData.description || undefined,
          coverImageUrl: formData.coverImageUrl || undefined,
          isPublic: formData.isPublic,
          isFeatured: formData.isFeatured,
          displayOrder: formData.displayOrder,
          galleryCategoryId: formData.galleryCategoryId
            ? Number(formData.galleryCategoryId)
            : null,
        },
        initialAlbum.tenantId,
      );

      router.push(albumsListHref);
    } catch (err) {
      const formatted = formatUnknownError(err, 'Failed to update album');
      setError(formatted);
      setShowSaveErrorDialog(true);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!initialAlbum.id) return;

    try {
      await deleteAlbumServer(initialAlbum.id, initialAlbum.tenantId);
      router.push(albumsListHref);
    } catch (err) {
      setDeleteError(formatUnknownError(err, 'Failed to delete album'));
      setShowDeleteErrorDialog(true);
    }
  };

  const fieldClass =
    'w-full border border-slate-300 rounded-xl bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200';

  return (
    <div className="space-y-6">
      <nav className="flex mb-6" aria-label="Breadcrumb">
        <ol className="inline-flex items-center space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
              title="Admin Dashboard"
              aria-label="Admin Dashboard"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </div>
              <span className="font-semibold text-indigo-700">Admin Dashboard</span>
            </Link>
          </li>
          <li>
            <div className="flex items-center">
              <svg className="w-6 h-6 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <Link href={albumsListHref} className="ml-1 text-sm font-medium text-slate-500 md:ml-2 hover:text-slate-800 transition-colors duration-200">
                Albums
              </Link>
            </div>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-6 h-6 text-slate-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <span className="ml-1 text-sm font-semibold text-slate-700 md:ml-2">Edit Album</span>
            </div>
          </li>
        </ol>
      </nav>

      <div className="relative overflow-hidden rounded-3xl border border-indigo-200/60 bg-gradient-to-br from-indigo-50 via-white to-sky-50 shadow-sm mb-2">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{ backgroundImage: 'radial-gradient(circle at top left, rgba(99,102,241,0.14), transparent 55%)' }}
          aria-hidden="true"
        />
        <div className="relative px-5 py-6 sm:px-8 sm:py-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center">
                  <svg className="w-7 h-7 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <h1 className="text-3xl font-bold text-slate-900 truncate">
                  {formData.title?.trim() || 'Edit Album'}
                </h1>
              </div>
              <p className="text-sm text-slate-600 max-w-2xl">
                Update album details, cover, visibility, and category for the public gallery.
              </p>
              <AdminTenantIdBanner tenantId={albumTenantId} entityLabel="album" />
            </div>
            <Link
              href={`/admin/gallery/albums/${initialAlbum.id}/media${
                albumTenantId ? `?tenant=${encodeURIComponent(albumTenantId)}` : ''
              }`}
              className="flex-shrink-0 h-14 rounded-xl bg-violet-100 hover:bg-violet-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 cursor-pointer"
              title="Manage album media"
              aria-label="Manage album media"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-violet-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-violet-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="font-semibold text-violet-800">Manage media</span>
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <FormApiErrorBanner error={error} heading="Error updating album" />
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basics */}
        <section className="rounded-2xl border-2 border-blue-200 bg-blue-50 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-blue-900">Album details</h2>
              <p className="text-xs text-blue-700/80">Title, share link, and description</p>
            </div>
          </div>
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="title">
                Title *
              </label>
              <input
                id="title"
                type="text"
                value={formData.title}
                onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                required
                className={fieldClass}
                placeholder="Enter album title"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="album-slug">
                Share link <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <div className="flex items-stretch w-full rounded-xl border border-slate-300 overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-500">
                <span className="bg-slate-50 px-3 py-3 text-sm text-slate-500 border-r border-slate-300 whitespace-nowrap">
                  /gallery?album=
                </span>
                <input
                  id="album-slug"
                  type="text"
                  value={formData.slug}
                  onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
                  onBlur={() =>
                    setFormData((prev) => ({ ...prev, slug: slugifyAlbumTitle(prev.slug) }))
                  }
                  placeholder={slugifyAlbumTitle(formData.title) || 'made-from-the-title'}
                  maxLength={EVENT_SLUG_MAX_LENGTH}
                  className="flex-1 px-3 py-3 outline-none text-base"
                />
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Readable share URL, e.g. /gallery?album=picnic-2026. Blank uses the title on save.
                Changing it after sharing breaks old slug links (numeric album links still work).
              </p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="description">
                Description
              </label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                rows={4}
                className={fieldClass}
                placeholder="Enter album description (optional)"
              />
            </div>
          </div>
        </section>

        {/* Cover */}
        <section className="rounded-2xl border-2 border-violet-200 bg-violet-50 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-violet-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-violet-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-violet-900">Cover image</h2>
              <p className="text-xs text-violet-700/80">Upload saves to S3 immediately</p>
            </div>
          </div>
          {initialAlbum.id != null && (
            <GalleryAlbumCoverImageUpload
              albumId={initialAlbum.id}
              tenantId={albumTenantId || undefined}
              currentImageUrl={formData.coverImageUrl || undefined}
              onImageUploaded={(url) => setFormData((prev) => ({ ...prev, coverImageUrl: url }))}
              onError={() => {}}
              onUploadingChange={setCoverUploading}
              disabled={loading}
            />
          )}
          <p className="mt-3 text-xs text-violet-900/70">
            You can also set a cover from the{' '}
            <Link
              href={`/admin/gallery/albums/${initialAlbum.id}/media${
                albumTenantId ? `?tenant=${encodeURIComponent(albumTenantId)}` : ''
              }`}
              className="font-semibold text-violet-800 underline hover:text-violet-950 cursor-pointer"
            >
              media management page
            </Link>
            .
          </p>
          <button
            type="button"
            onClick={() => setShowAdvancedCoverUrl((v) => !v)}
            className="mt-3 text-sm font-medium text-violet-800 hover:text-violet-950 underline cursor-pointer transition-colors duration-200"
          >
            {showAdvancedCoverUrl ? 'Hide' : 'Show'} advanced: paste cover URL
          </button>
          {showAdvancedCoverUrl && (
            <div className="mt-3">
              <input
                id="coverImageUrl"
                type="url"
                value={formData.coverImageUrl}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, coverImageUrl: e.target.value }))
                }
                className={fieldClass}
                placeholder="https://example.com/image.jpg (optional)"
              />
              <p className="mt-1.5 text-xs text-violet-900/70">
                Manual URL is saved when you click Save Changes below.
              </p>
            </div>
          )}
        </section>

        {/* Visibility */}
        <section className="rounded-2xl border-2 border-teal-200 bg-teal-50 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-teal-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-teal-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-teal-900">Display &amp; visibility</h2>
              <p className="text-xs text-teal-700/80">Order, public gallery, and portfolio</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="displayOrder">
                Display order
              </label>
              <input
                id="displayOrder"
                type="number"
                value={formData.displayOrder}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, displayOrder: parseInt(e.target.value) || 0 }))
                }
                min="0"
                className={fieldClass}
                placeholder="0"
              />
              <p className="mt-1.5 text-xs text-teal-900/70">Lower values appear first. Default: 0.</p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="visibility">
                Visibility
              </label>
              <select
                id="visibility"
                value={formData.isPublic ? 'public' : 'private'}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, isPublic: e.target.value === 'public' }))
                }
                className={fieldClass}
              >
                <option value="public">Public — visible in gallery</option>
                <option value="private">Private — hidden from public gallery</option>
              </select>
              <p className="mt-1.5 text-xs text-teal-900/70">
                Private albums stay in admin but are hidden on the public site.
              </p>
            </div>
            <div className="md:col-span-2 rounded-xl border border-teal-200 bg-white/70 px-4 py-3">
              <label className="inline-flex items-center gap-3 text-sm font-semibold text-slate-800 cursor-pointer" htmlFor="isFeatured">
                <input
                  id="isFeatured"
                  type="checkbox"
                  checked={formData.isFeatured}
                  onChange={(e) => setFormData((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                  className="h-5 w-5 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                />
                Featured in portfolio
              </label>
              <p className="mt-1.5 ml-8 text-xs text-teal-900/70">
                On a personal profile site, featured albums show in the homepage portfolio strip when that section is on.
              </p>
            </div>
          </div>
        </section>

        {/* Category — Manage categories CTA highlighted */}
        <section className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-emerald-50 to-teal-50 p-5 sm:p-6 shadow-md">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-emerald-900">Category</h2>
                <p className="text-xs text-emerald-800/80">Group this album on the public gallery</p>
              </div>
            </div>
            <Link
              href={categoriesManageHref}
              className="inline-flex flex-shrink-0 h-14 min-h-[56px] items-center justify-center gap-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-6 text-white shadow-lg shadow-emerald-500/30 transition-all duration-300 hover:scale-105 hover:shadow-xl cursor-pointer ring-4 ring-emerald-200/80"
              title="Manage gallery categories"
              aria-label="Manage gallery categories"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-400/90 flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
              </div>
              <span className="text-base font-bold tracking-tight">Manage categories</span>
            </Link>
          </div>

          <label className="block text-sm font-semibold text-slate-800 mb-1.5" htmlFor="galleryCategoryId">
            Assign category
          </label>
          <select
            id="galleryCategoryId"
            value={formData.galleryCategoryId}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, galleryCategoryId: e.target.value }))
            }
            className={`w-full border-2 rounded-xl bg-white px-4 py-3 text-base text-slate-900 focus:outline-none focus:ring-2 transition-colors duration-200 ${
              error?.field === 'galleryCategoryId'
                ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
                : 'border-emerald-300 focus:ring-emerald-500 focus:border-emerald-500'
            }`}
          >
            <option value="">Uncategorized</option>
            {categorySelectOptions.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.displayName || cat.slug || `Category ${cat.id}`}
                {cat.isActive === false ? ' (inactive)' : ''}
              </option>
            ))}
          </select>

          {categories.length === 0 ? (
            <div className="mt-4 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm">
              <p className="font-semibold text-base mb-1">No categories for this tenant yet</p>
              <p>
                The dropdown only shows <span className="font-semibold">Uncategorized</span> until you
                create some. Use the large <span className="font-bold text-emerald-800">Manage categories</span>{' '}
                button above.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-emerald-900/80 leading-relaxed">
              Optional grouping for the public gallery (e.g. Team Photos, Major Events). Need a new
              label? Open{' '}
              <Link
                href={categoriesManageHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-200/80 px-2.5 py-1 text-base font-bold text-emerald-900 underline decoration-2 underline-offset-2 hover:bg-emerald-300 transition-colors duration-200 cursor-pointer"
              >
                Manage categories
              </Link>
              .
            </p>
          )}
        </section>

        <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <AdminLabeledIconButton
              label="Delete Album"
              intent="delete"
              size="sm"
              onClick={() => setShowDeleteModal(true)}
            />
            <div className="flex flex-wrap gap-3 justify-end">
              <AdminLabeledIconButton label="Cancel" intent="cancel" href={albumsListHref} />
              <AdminLabeledIconButton
                label={loading ? 'Saving...' : coverUploading ? 'Uploading cover...' : 'Save Changes'}
                intent="save"
                type="submit"
                disabled={loading || coverUploading}
              />
            </div>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      <Modal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete Album"
      >
        <div className="space-y-4">
          <p className="text-gray-700">
            Are you sure you want to delete album <strong>"{initialAlbum.title}"</strong>? This action cannot be undone.
          </p>
          <p className="text-sm text-gray-600">
            Media files associated with this album will not be deleted, but they will be removed from the album.
          </p>
          <AdminFormActionBar
            className="pt-4 border-t border-gray-200 w-full [&>button]:flex-1"
            onCancel={() => setShowDeleteModal(false)}
            onPrimary={() => {
              setShowDeleteModal(false);
              handleDelete();
            }}
            cancelLabel="Keep Album"
            primaryIntent="delete"
            primaryLabel="Delete Album"
          />
        </div>
      </Modal>

      <ErrorDialog
        isOpen={showSaveErrorDialog && !!error}
        onClose={() => setShowSaveErrorDialog(false)}
        title={error?.title || 'Error updating album'}
        message={error?.message || 'Failed to update album'}
        detail={error?.detail}
      />
      <ErrorDialog
        isOpen={showDeleteErrorDialog && !!deleteError}
        onClose={() => setShowDeleteErrorDialog(false)}
        title={deleteError?.title || 'Error deleting album'}
        message={deleteError?.message || 'Failed to delete album'}
        detail={deleteError?.detail}
      />
    </div>
  );
}

