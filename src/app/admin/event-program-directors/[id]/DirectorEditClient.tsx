'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FaSpinner } from 'react-icons/fa';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminNavigation from '@/components/AdminNavigation';
import DirectorImageUploadArea from '@/components/directors/DirectorImageUploadArea';
import type { EventProgramDirectorsDTO, EventMediaDTO } from '@/types';
import { updateEventProgramDirectorServer } from '../ApiServerActions';
import PaginatedMediaList from './PaginatedMediaList';
import AdminTenantIdBanner from '@/components/admin/AdminTenantIdBanner';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

interface DirectorEditClientProps {
  director: EventProgramDirectorsDTO;
  initialMediaList: EventMediaDTO[];
  totalMediaCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

export default function DirectorEditClient({
  director: initialDirector,
  initialMediaList,
  totalMediaCount,
  currentPage,
  pageSize,
  totalPages,
}: DirectorEditClientProps) {
  const router = useRouter();
  const [director, setDirector] = useState<EventProgramDirectorsDTO>(initialDirector);
  const [formData, setFormData] = useState<Partial<EventProgramDirectorsDTO>>(initialDirector);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [mediaRefreshKey, setMediaRefreshKey] = useState(0);

  React.useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!director.id) return;

    try {
      setLoading(true);
      const updatedDirector = await updateEventProgramDirectorServer(director.id, formData);
      setDirector(updatedDirector);
      setToastMessage({ type: 'success', message: 'Director updated successfully' });
      setMediaRefreshKey(prev => prev + 1);
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to update director' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUploadSuccess = () => {
    setToastMessage({ type: 'success', message: 'Image uploaded successfully' });
    setMediaRefreshKey(prev => prev + 1);
  };

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminNavigation currentPage="event-program-directors" />

      <AdminBreadcrumb
        accent="emerald-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Program Directors', href: '/admin/event-program-directors', tone: 'emerald' },
          { label: director.name || `Director #${director.id}`, tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="emerald-teal"
        className="mb-0"
        badges={[
          { label: 'Program Director', tone: 'emerald', uppercase: true },
          { label: `${totalMediaCount} Media`, tone: 'teal' },
        ]}
        title="Edit Director"
        description={director.name || 'Director Details'}
        actions={<AdminBackButton href="/admin/event-program-directors" label="Back to Directors" />}
        footer={<AdminTenantIdBanner tenantId={director.tenantId} entityLabel="director" />}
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
          title="Director Details"
          subtitle="Name and public biography"
          tone={ADMIN_VIEW_TONES.emerald}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          }
        >
          <div className="space-y-6">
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
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Bio
            </label>
            <textarea
              name="bio"
              value={formData.bio || ''}
              onChange={handleChange}
              rows={6}
              className="w-full border border-border rounded-lg px-3 py-2 bg-input text-foreground focus:ring-2 focus:ring-ring focus:border-ring reverent-transition"
              placeholder="Enter director biography"
            />
          </div>
          </div>
        </AdminViewSectionCard>

        {/* Image Upload Section with Drag-and-Drop */}
        <AdminViewSectionCard
          title="Photo Upload"
          subtitle="Upload multiple photo images. Drag and drop images directly or click to browse."
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        >
          <div className="max-w-md">
            <DirectorImageUploadArea
              directorId={director.id!}
              currentImageUrl={director.photoUrl}
              onUploadSuccess={handleImageUploadSuccess}
              disabled={loading || !director.id}
            />
          </div>
        </AdminViewSectionCard>

        <div className="flex justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={() => router.push('/admin/event-program-directors')}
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
            title={loading ? 'Saving...' : 'Update Director'}
            aria-label={loading ? 'Saving...' : 'Update Director'}
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
              {loading ? (
                <FaSpinner className="animate-spin w-6 h-6 text-green-600" />
              ) : (
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
            <span className="font-semibold text-green-700">{loading ? 'Saving...' : 'Update Director'}</span>
          </button>
        </div>
      </form>

      {/* Overview Section with Paginated Media Files */}
      <AdminViewSectionCard
        title="Media Overview"
        subtitle="Media files associated with this director. Sorted by priority ranking (lower = higher priority)."
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        }
      >
        <PaginatedMediaList
          directorId={director.id!}
          initialMediaList={initialMediaList}
          totalCount={totalMediaCount}
          currentPage={currentPage}
          pageSize={pageSize}
          totalPages={totalPages}
          refreshKey={mediaRefreshKey}
        />
      </AdminViewSectionCard>
    </AdminPageShell>
  );
}

