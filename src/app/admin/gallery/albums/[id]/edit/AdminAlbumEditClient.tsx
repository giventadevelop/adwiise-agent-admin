'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { GalleryAlbumDTO, GalleryCategoryDTO } from '@/types';
import {
  updateAlbumServer,
  deleteAlbumServer,
  fetchGalleryCategoriesServer,
} from '../../ApiServerActions';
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

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <nav className="flex mb-8" aria-label="Breadcrumb">
        <ol className="inline-flex items-center space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link
              href="/admin"
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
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
              <svg className="w-6 h-6 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <Link href={albumsListHref} className="ml-1 text-sm font-medium text-gray-500 md:ml-2 hover:text-gray-700">
                Albums
              </Link>
            </div>
          </li>
          <li aria-current="page">
            <div className="flex items-center">
              <svg className="w-6 h-6 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <span className="ml-1 text-sm font-medium text-gray-500 md:ml-2">Edit Album</span>
            </div>
          </li>
        </ol>
      </nav>

      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Edit Album</h1>
        <p className="mt-2 text-sm text-gray-600">
          Update album details and settings
        </p>
        <AdminTenantIdBanner tenantId={albumTenantId} entityLabel="album" />
      </div>

      {error && (
        <FormApiErrorBanner error={error} heading="Error updating album" />
      )}

      {/* Edit Form */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="title">
              Title *
            </label>
            <input
              id="title"
              type="text"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter album title"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="album-slug">
              Share link <span className="text-sm text-gray-500">(optional)</span>
            </label>
            <div className="flex items-stretch w-full border border-gray-300 rounded-lg overflow-hidden">
              <span className="bg-gray-50 px-2 py-2 text-sm text-gray-500 border-r border-gray-300 whitespace-nowrap">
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
                className="flex-1 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              The readable web address people get from the Share button, e.g. /gallery?album=picnic-2026.
              Leave it blank and it is made from the title when you save. If you change it after sharing,
              links that use the old wording stop working (links with the album number keep working).
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="description">
              Description
            </label>
            <textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              rows={4}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter album description (optional)"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Cover Image
            </label>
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
            <p className="mt-2 text-xs text-gray-500">
              Upload saves the cover immediately (S3). You can also set a cover from the{' '}
              <Link
                href={`/admin/gallery/albums/${initialAlbum.id}/media${
                  albumTenantId ? `?tenant=${encodeURIComponent(albumTenantId)}` : ''
                }`}
                className="text-blue-600 hover:underline"
              >
                media management page
              </Link>
              .
            </p>
            <button
              type="button"
              onClick={() => setShowAdvancedCoverUrl((v) => !v)}
              className="mt-2 text-xs text-blue-600 hover:underline"
            >
              {showAdvancedCoverUrl ? 'Hide' : 'Show'} advanced: paste cover URL
            </button>
            {showAdvancedCoverUrl && (
              <div className="mt-2">
                <input
                  id="coverImageUrl"
                  type="url"
                  value={formData.coverImageUrl}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, coverImageUrl: e.target.value }))
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="https://example.com/image.jpg (optional)"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Manual URL is saved when you click Save Changes below.
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="displayOrder">
              Display Order
            </label>
            <input
              id="displayOrder"
              type="number"
              value={formData.displayOrder}
              onChange={(e) => setFormData(prev => ({ ...prev, displayOrder: parseInt(e.target.value) || 0 }))}
              min="0"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="0"
            />
            <p className="mt-1 text-xs text-gray-500">
              Lower values appear first in the gallery. Default: 0.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="visibility">
              Visibility
            </label>
            <select
              id="visibility"
              value={formData.isPublic ? 'public' : 'private'}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, isPublic: e.target.value === 'public' }))
              }
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="public">Public — visible in gallery</option>
              <option value="private">Private — hidden from public gallery</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Uses the album <code className="text-xs">isPublic</code> flag. Private albums stay in admin but are hidden on the public site.
            </p>
          </div>

          <div>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700" htmlFor="isFeatured">
              <input
                id="isFeatured"
                type="checkbox"
                checked={formData.isFeatured}
                onChange={(e) => setFormData((prev) => ({ ...prev, isFeatured: e.target.checked }))}
              />
              Featured in portfolio
            </label>
            <p className="mt-1 text-xs text-gray-500">
              On a personal profile site, featured albums show in the homepage portfolio strip when the portfolio section is on.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="galleryCategoryId">
              Category
            </label>
            <select
              id="galleryCategoryId"
              value={formData.galleryCategoryId}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, galleryCategoryId: e.target.value }))
              }
              className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 ${
                error?.field === 'galleryCategoryId'
                  ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
                  : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
              }`}
            >
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.displayName || cat.slug || `Category ${cat.id}`}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Optional gallery grouping (e.g. Ecumenical Visits, Major Events).
            </p>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-gray-200">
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
        </form>
      </div>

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

