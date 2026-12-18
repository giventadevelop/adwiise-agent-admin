'use client';

import EventSectionTiles from '@/components/admin/EventSectionTiles';
import AdminFilterToolbar from '@/components/admin/AdminFilterToolbar';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import React, { useState, useEffect } from 'react';
import { FaPlus, FaSearch, FaHome, FaUsers, FaCalendarAlt, FaPhotoVideo, FaTags, FaTicketAlt, FaPercent } from 'react-icons/fa';
import { useAuth } from '@clerk/nextjs';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import DataTable, { Column } from '@/components/ui/DataTable';
import Modal, { ConfirmModal } from '@/components/ui/Modal';
import ImageUpload from '@/components/ui/ImageUpload';
import type { EventProgramDirectorsDTO, EventDetailsDTO } from '@/types';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import {
  fetchEventProgramDirectorsServer,
  createEventProgramDirectorServer,
  updateEventProgramDirectorServer,
  deleteEventProgramDirectorServer,
} from './ApiServerActions';

export default function EventProgramDirectorsPage() {
  const { userId } = useAuth();
  const router = useRouter();
  const params = useParams();
  const eventId = params?.id as string;

  const [event, setEvent] = useState<EventDetailsDTO | null>(null);
  const [programDirectors, setProgramDirectors] = useState<EventProgramDirectorsDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedDirector, setSelectedDirector] = useState<EventProgramDirectorsDTO | null>(null);

  // Form state
  const [formData, setFormData] = useState<Partial<EventProgramDirectorsDTO>>({
    name: '',
    photoUrl: '',
    bio: '',
    event: { id: parseInt(eventId) } as EventDetailsDTO,
  });

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (userId && eventId) {
      loadEventAndProgramDirectors();
    }
  }, [userId, eventId]);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const loadEventAndProgramDirectors = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load event details
      const eventResponse = await fetch(`/api/proxy/event-details/${eventId}`);
      if (eventResponse.ok) {
        const eventData = await eventResponse.json();
        setEvent(eventData);
      }

      // Load program directors for this event
      const directorsData = await fetchEventProgramDirectorsServer(parseInt(eventId));
      setProgramDirectors(directorsData);
    } catch (err: any) {
      setError(err.message || 'Failed to load event program directors');
      setToastMessage({ type: 'error', message: err.message || 'Failed to load event program directors' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      setLoading(true);
      const directorData = { ...formData, event: { id: parseInt(eventId) } as EventDetailsDTO };
      const newDirector = await createEventProgramDirectorServer(directorData as any);
      setProgramDirectors(prev => [...prev, newDirector]);
      setIsCreateModalOpen(false);
      resetForm();
      setToastMessage({ type: 'success', message: 'Program director created successfully' });
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to create program director' });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedDirector) return;

    try {
      setLoading(true);
      const updatedDirector = await updateEventProgramDirectorServer(selectedDirector.id!, formData);
      setProgramDirectors(prev => prev.map(d => d.id === selectedDirector.id ? updatedDirector : d));
      setIsEditModalOpen(false);
      setSelectedDirector(null);
      resetForm();
      setToastMessage({ type: 'success', message: 'Program director updated successfully' });
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to update program director' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDirector) return;

    try {
      setLoading(true);
      await deleteEventProgramDirectorServer(selectedDirector.id!);
      setProgramDirectors(prev => prev.filter(d => d.id !== selectedDirector.id));
      setIsDeleteModalOpen(false);
      setSelectedDirector(null);
      setToastMessage({ type: 'success', message: 'Program director deleted successfully' });
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to delete program director' });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      photoUrl: '',
      bio: '',
      event: { id: parseInt(eventId) } as EventDetailsDTO,
    });
  };

  const openEditModal = (director: EventProgramDirectorsDTO) => {
    setSelectedDirector(director);
    setFormData(director);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (director: EventProgramDirectorsDTO) => {
    setSelectedDirector(director);
    setIsDeleteModalOpen(true);
  };

  const handleSort = (key: string, direction: 'asc' | 'desc') => {
    setSortKey(key);
    setSortDirection(direction);

    const sorted = [...programDirectors].sort((a, b) => {
      const aVal = a[key as keyof EventProgramDirectorsDTO];
      const bVal = b[key as keyof EventProgramDirectorsDTO];

      if (direction === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });

    setProgramDirectors(sorted);
  };

  const filteredDirectors = programDirectors.filter(director =>
    director.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    director.bio?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const columns: Column<EventProgramDirectorsDTO>[] = [
    { key: 'name', label: 'Name', sortable: true },
    {
      key: 'bio',
      label: 'Bio',
      render: (value) => value ? (value.length > 50 ? value.substring(0, 50) + '...' : value) : '-'
    },
  ];

  if (!userId) {
    return (
      <div className="flex justify-center items-center h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  if (!eventId) {
    return (
      <div className="flex justify-center items-center h-screen">
        <p>Event ID not found</p>
      </div>
    );
  }

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <AdminRecordTenantLabel tenantId={event?.tenantId} />
      <AdminBreadcrumb
        accent="indigo-teal"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Event Analytics', href: '/admin/events-analytics', tone: 'sky' },
          { label: event?.title || `Event #${eventId}`, href: `/admin/events/${eventId}/edit`, tone: 'violet' },
          { label: 'Program Directors', tone: 'indigo' },
        ]}
      />

      <AdminPageHero
        tone="blue-indigo"
        className="mb-0"
        badges={[
          { label: 'Program Directors', tone: 'indigo', uppercase: true },
          { label: `${programDirectors.length} Total`, tone: 'blue' },
        ]}
        title="Event Program Directors"
        description={event ? `Manage program directors for ${event.title}` : 'Manage program directors for this event'}
        actions={
          <>
            <AdminBackButton href={`/admin/events/${eventId}/edit`} label="Back to Event" />
            <AdminLabeledIconButton
              label="Add Program Director"
              intent="create"
              onClick={() => setIsCreateModalOpen(true)}
            />
          </>
        }
      />

      {/* Toast Message */}
      {toastMessage && (
        <div className={`p-4 rounded-xl border-2 ${toastMessage.type === 'success'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
          {toastMessage.message}
        </div>
      )}

      <EventSectionTiles eventId={eventId} current="directors" showTickets showDiscounts  />

      {/* Search and Filter Bar */}
      <AdminViewSectionCard
        title="Search & Filter"
        subtitle="Search program directors by name or bio"
        tone={ADMIN_VIEW_TONES.blue}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        }
      >
        <AdminFilterToolbar>
          <div className="w-full min-w-0">
            <div className="relative">
              <FaSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="All fields (name, bio)…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-12 pr-10 h-12 w-full text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              {searchTerm ? (
                <SearchFieldClearButton label="Clear director search" onClear={() => setSearchTerm('')} />
              ) : null}
            </div>
          </div>
          <AdminLabeledIconButton
            label="Add Program Director"
            intent="create"
            onClick={() => setIsCreateModalOpen(true)}
            className="w-full"
          />
        </AdminFilterToolbar>
      </AdminViewSectionCard>

      {error && (
        <div className="rounded-xl border-2 border-rose-200 bg-rose-50 text-rose-800 px-4 py-3 text-sm font-medium">
          {error}
        </div>
      )}

      <AdminViewSectionCard
        title="Program Directors Directory"
        subtitle={`${filteredDirectors.length} director${filteredDirectors.length === 1 ? '' : 's'} shown`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      >

      <AdminMobileCardList>
        {loading ? (
          <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
            Loading program directors…
          </div>
        ) : filteredDirectors.length > 0 ? (
          filteredDirectors.map((director) => (
            <article
              key={director.id}
              className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4"
            >
              <h3 className="text-base font-bold text-gray-900 break-words mb-3">
                {director.name || 'Unnamed director'}
              </h3>
              <dl className="grid grid-cols-1 gap-2 text-sm text-gray-700 mb-4">
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Bio</dt>
                  <dd className="break-words">
                    {director.bio ? (director.bio.length > 50 ? director.bio.substring(0, 50) + '...' : director.bio) : '-'}
                  </dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2">
                <AdminLabeledIconButton
                  label="Edit"
                  intent="edit"
                  size="sm"
                  onClick={() => openEditModal(director)}
                />
                <AdminLabeledIconButton
                  label="Delete"
                  intent="delete"
                  size="sm"
                  onClick={() => openDeleteModal(director)}
                />
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
            No program directors found for this event
          </div>
        )}
      </AdminMobileCardList>
      <div className="hidden md:block">
        <DataTable
          data={filteredDirectors}
          columns={columns}
          loading={loading}
          onSort={handleSort}
          onEdit={openEditModal}
          onDelete={openDeleteModal}
          sortKey={sortKey}
          sortDirection={sortDirection}
          emptyMessage="No program directors found for this event"
        />
      </div>
      </AdminViewSectionCard>

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          resetForm();
        }}
        title="Add Program Director"
        size="lg"
      >
        <ProgramDirectorForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleCreate}
          loading={loading}
          submitText="Create Program Director"
          eventId={eventId}
        />
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedDirector(null);
          resetForm();
        }}
        title="Edit Program Director"
        size="lg"
      >
        <ProgramDirectorForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleEdit}
          loading={loading}
          submitText="Update Program Director"
          eventId={eventId}
        />
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedDirector(null);
        }}
        onConfirm={handleDelete}
        title="Delete Program Director"
        message={`Are you sure you want to delete "${selectedDirector?.name || 'this program director'}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
    </AdminPageShell>
  );
}

// Program Director Form Component
interface ProgramDirectorFormProps {
  formData: Partial<EventProgramDirectorsDTO>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<EventProgramDirectorsDTO>>>;
  onSubmit: () => void;
  loading: boolean;
  submitText: string;
  eventId: string;
}

function ProgramDirectorForm({ formData, setFormData, onSubmit, loading, submitText, eventId }: ProgramDirectorFormProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Name *
          </label>
          <input
            type="text"
            name="name"
            value={formData.name || ''}
            onChange={handleChange}
            required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Photo URL
          </label>
          <input
            type="url"
            name="photoUrl"
            value={formData.photoUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="https://example.com/photo.jpg"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Bio
          </label>
          <textarea
            name="bio"
            value={formData.bio || ''}
            onChange={handleChange}
            rows={4}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Enter director's bio and background information"
          />
        </div>
      </div>

      {/* Image Upload Section */}
      {formData.id && (
        <div className="border-t pt-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Profile Photo</h3>
          <div className="max-w-md">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Upload Profile Photo
            </label>
            <ImageUpload
              entityId={formData.id}
              entityType="program-director"
              imageType="photo"
              eventId={parseInt(eventId)}
              currentImageUrl={formData.photoUrl}
              onImageUploaded={(url) => setFormData(prev => ({ ...prev, photoUrl: url }))}
              onError={(error) => console.error('Profile photo upload error:', error)}
              disabled={loading}
            />
          </div>
        </div>
      )}

      <div className="flex justify-end space-x-3 pt-4">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="px-4 py-2 text-sm font-semibold text-blue-700 bg-blue-100 border border-blue-300 rounded-md hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
        >
          {loading ? 'Saving...' : submitText}
        </button>
      </div>
    </form>
  );
}

