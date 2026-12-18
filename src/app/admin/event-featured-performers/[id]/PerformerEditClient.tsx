'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FaSpinner } from 'react-icons/fa';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminNavigation from '@/components/AdminNavigation';
import PerformerImageUploadArea from '@/components/performers/PerformerImageUploadArea';
import type { EventFeaturedPerformersDTO, EventMediaDTO } from '@/types';
import { updateEventFeaturedPerformerServer } from '../ApiServerActions';
import PaginatedMediaList from './PaginatedMediaList';
import Modal from '@/components/ui/Modal';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

interface PerformerEditClientProps {
  performer: EventFeaturedPerformersDTO;
  initialMediaList: EventMediaDTO[];
  totalMediaCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

export default function PerformerEditClient({
  performer: initialPerformer,
  initialMediaList,
  totalMediaCount,
  currentPage,
  pageSize,
  totalPages,
}: PerformerEditClientProps) {
  const router = useRouter();
  const [performer, setPerformer] = useState<EventFeaturedPerformersDTO>(initialPerformer);
  const [formData, setFormData] = useState<Partial<EventFeaturedPerformersDTO>>(initialPerformer);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [mediaRefreshKey, setMediaRefreshKey] = useState(0);
  const [saveSuccessModalOpen, setSaveSuccessModalOpen] = useState(false);

  React.useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!performer.id) return;

    try {
      setLoading(true);
      const updatedPerformer = await updateEventFeaturedPerformerServer(performer.id, formData);
      setPerformer(updatedPerformer);
      setToastMessage({ type: 'success', message: 'Performer updated successfully' });
      setMediaRefreshKey(prev => prev + 1);
      setSaveSuccessModalOpen(true);
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to update performer' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else if (type === 'number') {
      setFormData(prev => ({ ...prev, [name]: Number(value) }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleImageUploadSuccess = () => {
    setToastMessage({ type: 'success', message: 'Image uploaded successfully' });
    setMediaRefreshKey(prev => prev + 1);
  };

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation currentPage="event-featured-performers" />

      <AdminBreadcrumb
        accent="rose-amber"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Global Performers', href: '/admin/event-featured-performers', tone: 'rose' },
          { label: performer.name || `Performer #${performer.id}`, tone: 'amber' },
        ]}
      />

      <AdminPageHero
        tone="amber-rose"
        className="mb-0"
        badges={[
          { label: 'Performer', tone: 'rose', uppercase: true },
          ...(performer.isHeadliner ? [{ label: 'Headliner', tone: 'amber' as const }] : []),
          { label: performer.isActive !== false ? 'Active' : 'Inactive', tone: performer.isActive !== false ? 'emerald' : 'rose' },
        ]}
        title="Edit Performer"
        description={performer.stageName ? `${performer.name} (${performer.stageName})` : (performer.name || 'Performer Details')}
        actions={<AdminBackButton href="/admin/event-featured-performers" label="Back to Performers" />}
        footer={<AdminTenantIdBanner tenantId={performer.tenantId} entityLabel="performer" />}
      />

      {/* Toast Message */}
      {toastMessage && (
        <div className={`mb-4 p-4 rounded-lg sacred-shadow ${
          toastMessage.type === 'success'
            ? 'bg-success/10 border border-success/20 text-success-foreground'
            : 'bg-destructive/10 border border-destructive/20 text-destructive-foreground'
        }`}>
          {toastMessage.message}
        </div>
      )}

      {/* Edit Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <AdminViewSectionCard
          title="Performer Details"
          subtitle="Name, stage name, role, ordering, and status"
          tone={ADMIN_VIEW_TONES.rose}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          }
        >
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name || ''}
                onChange={handleChange}
                required
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Stage Name
              </label>
              <input
                type="text"
                name="stageName"
                value={formData.stageName || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Role
              </label>
              <input
                type="text"
                name="role"
                value={formData.role || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Performance Order
              </label>
              <input
                type="number"
                name="performanceOrder"
                value={formData.performanceOrder || 0}
                onChange={handleChange}
                min="0"
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Performance Duration (minutes)
              </label>
              <input
                type="number"
                name="performanceDurationMinutes"
                value={formData.performanceDurationMinutes || 0}
                onChange={handleChange}
                min="1"
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                name="isHeadliner"
                checked={formData.isHeadliner || false}
                onChange={handleChange}
                className="h-4 w-4 text-primary focus:ring-ring border-border rounded"
              />
              <label className="ml-2 block text-sm text-foreground">
                Is Headliner
              </label>
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive !== undefined ? formData.isActive : true}
                onChange={handleChange}
                className="h-4 w-4 text-primary focus:ring-ring border-border rounded"
              />
              <label className="ml-2 block text-sm text-foreground">
                Active
              </label>
            </div>
          </div>
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Biography & Performance"
          subtitle="Public bio and performance description"
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h10" />
            </svg>
          }
        >
          <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Bio
            </label>
            <textarea
              name="bio"
              value={formData.bio || ''}
              onChange={handleChange}
              rows={4}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              placeholder="Enter performer biography"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Performance Description
            </label>
            <textarea
              name="performanceDescription"
              value={formData.performanceDescription || ''}
              onChange={handleChange}
              rows={4}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              placeholder="Enter performance description"
            />
          </div>
          </div>
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Contact & Social Links"
          subtitle="Email, phone, website, and social profiles"
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          }
        >
          <div className="space-y-6">
          {/* Contact Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Email
              </label>
              <input
                type="email"
                name="email"
                value={formData.email || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Phone
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Website URL
              </label>
              <input
                type="url"
                name="websiteUrl"
                value={formData.websiteUrl || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
                placeholder="https://example.com"
              />
            </div>
          </div>

          {/* Social Media Links */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Facebook URL
              </label>
              <input
                type="url"
                name="facebookUrl"
                value={formData.facebookUrl || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Twitter URL
              </label>
              <input
                type="url"
                name="twitterUrl"
                value={formData.twitterUrl || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Instagram URL
              </label>
              <input
                type="url"
                name="instagramUrl"
                value={formData.instagramUrl || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                YouTube URL
              </label>
              <input
                type="url"
                name="youtubeUrl"
                value={formData.youtubeUrl || ''}
                onChange={handleChange}
                className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              />
            </div>
          </div>
          </div>
        </AdminViewSectionCard>

        {/* Image Upload Section with Drag-and-Drop */}
        <AdminViewSectionCard
          title="Images"
          subtitle="Upload multiple images per type. Drag and drop images directly or click to browse."
          tone={ADMIN_VIEW_TONES.amber}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <PerformerImageUploadArea
                performerId={performer.id!}
                imageType="portrait"
                currentImageUrl={performer.portraitImageUrl}
                onUploadSuccess={handleImageUploadSuccess}
                disabled={loading || !performer.id}
              />
              <PerformerImageUploadArea
                performerId={performer.id!}
                imageType="performance"
                currentImageUrl={performer.performanceImageUrl}
                onUploadSuccess={handleImageUploadSuccess}
                disabled={loading || !performer.id}
              />
            </div>
        </AdminViewSectionCard>

        <div className="flex justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={() => router.push('/admin/event-featured-performers')}
            className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
            title="Cancel"
            aria-label="Cancel"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <span className="font-semibold text-blue-700">Cancel</span>
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            title="Update Performer"
            aria-label="Update Performer"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
              {loading ? (
                <FaSpinner className="w-6 h-6 text-green-600 animate-spin" />
              ) : (
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
            <span className="font-semibold text-green-700">
              {loading ? 'Saving...' : 'Update Performer'}
            </span>
          </button>
        </div>
      </form>

      {/* Overview Section with Paginated Media Files */}
      <AdminViewSectionCard
        title="Media Overview"
        subtitle="Media files associated with this performer. Sorted by priority ranking (lower = higher priority)."
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        }
      >
        <PaginatedMediaList
          performerId={performer.id!}
          initialMediaList={initialMediaList}
          totalCount={totalMediaCount}
          currentPage={currentPage}
          pageSize={pageSize}
          totalPages={totalPages}
          refreshKey={mediaRefreshKey}
        />
      </AdminViewSectionCard>

      <Modal
        isOpen={saveSuccessModalOpen}
        onClose={() => setSaveSuccessModalOpen(false)}
        title="Changes Saved"
        size="sm"
      >
        <div className="space-y-6">
          <p className="text-gray-700">
            Performer information has been updated successfully.
          </p>
          <div className="flex justify-end">
            <button
              onClick={() => setSaveSuccessModalOpen(false)}
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Got it"
              aria-label="Got it"
              type="button"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Got it</span>
            </button>
          </div>
        </div>
      </Modal>
    </AdminPageShell>
  );
}

