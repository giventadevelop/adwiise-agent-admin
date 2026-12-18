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
import type { EventFeaturedPerformersDTO, EventDetailsDTO } from '@/types';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import {
  fetchEventFeaturedPerformersServer,
  createEventFeaturedPerformerServer,
  updateEventFeaturedPerformerServer,
  deleteEventFeaturedPerformerServer,
} from './ApiServerActions';

export default function EventPerformersPage() {
  const { userId } = useAuth();
  const router = useRouter();
  const params = useParams();
  const eventId = params?.id as string;

  const [event, setEvent] = useState<EventDetailsDTO | null>(null);
  const [performers, setPerformers] = useState<EventFeaturedPerformersDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedPerformer, setSelectedPerformer] = useState<EventFeaturedPerformersDTO | null>(null);

  // Form state
  const [formData, setFormData] = useState<Partial<EventFeaturedPerformersDTO>>({
    name: '',
    stageName: '',
    role: '',
    bio: '',
    nationality: '',
    dateOfBirth: '',
    email: '',
    phone: '',
    websiteUrl: '',
    portraitImageUrl: '',
    performanceImageUrl: '',
    galleryImageUrls: '',
    performanceDurationMinutes: 1,
    performanceOrder: 0,
    isHeadliner: false,
    facebookUrl: '',
    twitterUrl: '',
    instagramUrl: '',
    youtubeUrl: '',
    linkedinUrl: '',
    tiktokUrl: '',
    isActive: true,
    priorityRanking: 0,
    event: { id: parseInt(eventId) } as EventDetailsDTO,
  });

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (userId && eventId) {
      loadEventAndPerformers();
    }
  }, [userId, eventId]);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const loadEventAndPerformers = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load event details
      const eventResponse = await fetch(`/api/proxy/event-details/${eventId}`);
      if (eventResponse.ok) {
        const eventData = await eventResponse.json();
        setEvent(eventData);
      }

      // Load performers for this event
      const performersData = await fetchEventFeaturedPerformersServer(parseInt(eventId));
      setPerformers(performersData);
    } catch (err: any) {
      setError(err.message || 'Failed to load event performers');
      setToastMessage({ type: 'error', message: err.message || 'Failed to load event performers' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      setLoading(true);
      const performerData = { ...formData, event: { id: parseInt(eventId) } as EventDetailsDTO };
      const newPerformer = await createEventFeaturedPerformerServer(performerData as any);
      setPerformers(prev => [...prev, newPerformer]);
      setIsCreateModalOpen(false);
      resetForm();
      setToastMessage({ type: 'success', message: 'Performer created successfully' });
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to create performer' });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedPerformer) return;

    try {
      setLoading(true);
      const updatedPerformer = await updateEventFeaturedPerformerServer(selectedPerformer.id!, formData);
      setPerformers(prev => prev.map(p => p.id === selectedPerformer.id ? updatedPerformer : p));
      setIsEditModalOpen(false);
      setSelectedPerformer(null);
      resetForm();
      setToastMessage({ type: 'success', message: 'Performer updated successfully' });
    } catch (err: any) {
      setToastMessage({ type: 'error', message: err.message || 'Failed to update performer' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedPerformer) {
      console.log('❌ No selected performer for deletion');
      return;
    }

    console.log('🗑️ Deleting performer:', selectedPerformer);

    try {
      setLoading(true);
      console.log('🔄 Calling deleteEventFeaturedPerformerServer with ID:', selectedPerformer.id);
      await deleteEventFeaturedPerformerServer(selectedPerformer.id!);

      console.log('✅ Performer deleted successfully, updating UI');
      setPerformers(prev => prev.filter(p => p.id !== selectedPerformer.id));
      setIsDeleteModalOpen(false);
      setSelectedPerformer(null);
      setToastMessage({ type: 'success', message: 'Performer deleted successfully' });
    } catch (err: any) {
      console.error('❌ Delete error:', err);
      setToastMessage({ type: 'error', message: err.message || 'Failed to delete performer' });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      stageName: '',
      role: '',
      bio: '',
      performanceDescription: '',
      socialMediaLinks: '',
      website: '',
      contactEmail: '',
      contactPhone: '',
      performanceOrder: 0,
      isHeadliner: false,
      performanceDuration: 0,
      specialRequirements: '',
      event: { id: parseInt(eventId) } as EventDetailsDTO,
    });
  };

  const openEditModal = (performer: EventFeaturedPerformersDTO) => {
    setSelectedPerformer(performer);
    setFormData(performer);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (performer: EventFeaturedPerformersDTO) => {
    console.log('🗑️ Opening delete modal for performer:', performer);
    setSelectedPerformer(performer);
    setIsDeleteModalOpen(true);
  };

  const handleSort = (key: string, direction: 'asc' | 'desc') => {
    setSortKey(key);
    setSortDirection(direction);

    const sorted = [...performers].sort((a, b) => {
      const aVal = a[key as keyof EventFeaturedPerformersDTO];
      const bVal = b[key as keyof EventFeaturedPerformersDTO];

      if (direction === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });

    setPerformers(sorted);
  };

  const filteredPerformers = performers.filter(performer =>
    performer.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    performer.stageName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    performer.role?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    performer.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const columns: Column<EventFeaturedPerformersDTO>[] = [
    { key: 'name', label: 'Name', sortable: true },
    {
      key: 'stageName',
      label: 'Stage Name',
      sortable: true,
      render: (value) => value || '-'
    },
    {
      key: 'role',
      label: 'Role',
      sortable: true,
      render: (value) => value || '-'
    },
    {
      key: 'isHeadliner',
      label: 'Headliner',
      sortable: true,
      render: (value) => value ? 'Yes' : 'No'
    },
    {
      key: 'performanceOrder',
      label: 'Order',
      sortable: true,
      render: (value) => value || 0
    },
    {
      key: 'email',
      label: 'Email',
      render: (value) => value || '-'
    },
    {
      key: 'isActive',
      label: 'Active',
      sortable: true,
      render: (value) => value ? 'Yes' : 'No'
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
        accent="indigo-violet"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Event Analytics', href: '/admin/events-analytics', tone: 'sky' },
          { label: event?.title || `Event #${eventId}`, href: `/admin/events/${eventId}/edit`, tone: 'violet' },
          { label: 'Performers', tone: 'fuchsia' },
        ]}
      />

      <AdminPageHero
        tone="violet-fuchsia"
        className="mb-0"
        badges={[
          { label: 'Featured Performers', tone: 'violet', uppercase: true },
          { label: `${performers.length} Total`, tone: 'fuchsia' },
        ]}
        title="Event Performers"
        description={event ? `Manage featured performers for ${event.title}` : 'Manage featured performers for this event'}
        actions={
          <>
            <AdminBackButton href={`/admin/events/${eventId}/edit`} label="Back to Event" />
            <AdminLabeledIconButton
              label="Add Performer"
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

      <EventSectionTiles eventId={eventId} current="performers" showTickets showDiscounts  />

      {/* Search and Filter Bar */}
      <AdminViewSectionCard
        title="Search & Filter"
        subtitle="Search performers by name, stage name, role, or email"
        tone={ADMIN_VIEW_TONES.fuchsia}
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
                placeholder="All fields (name, stage, role, email)…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-12 pr-10 h-12 w-full text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              {searchTerm ? (
                <SearchFieldClearButton label="Clear performer search" onClear={() => setSearchTerm('')} />
              ) : null}
            </div>
          </div>
          <AdminLabeledIconButton
            label="Add Performer"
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
        title="Performers Roster"
        subtitle={`${filteredPerformers.length} performer${filteredPerformers.length === 1 ? '' : 's'} shown`}
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
        }
      >

      <AdminMobileCardList>
        {loading ? (
          <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
            Loading performers…
          </div>
        ) : filteredPerformers.length > 0 ? (
          filteredPerformers.map((performer) => (
            <article
              key={performer.id}
              className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <h3 className="text-base font-bold text-gray-900 break-words min-w-0 flex-1">
                  {performer.name || performer.stageName || 'Unnamed performer'}
                </h3>
                <span
                  className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold shrink-0 ${
                    performer.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {performer.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-4">
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Stage</dt>
                  <dd className="break-words">{performer.stageName || '-'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Role</dt>
                  <dd className="break-words">{performer.role || '-'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Headliner</dt>
                  <dd>{performer.isHeadliner ? 'Yes' : 'No'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Order</dt>
                  <dd>{performer.performanceOrder || 0}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Email</dt>
                  <dd className="break-all">{performer.email || '-'}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2">
                <AdminLabeledIconButton
                  label="Edit"
                  intent="edit"
                  size="sm"
                  onClick={() => openEditModal(performer)}
                />
                <AdminLabeledIconButton
                  label="Delete"
                  intent="delete"
                  size="sm"
                  onClick={() => openDeleteModal(performer)}
                />
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 text-center text-indigo-700">
            No performers found for this event
          </div>
        )}
      </AdminMobileCardList>
      <div className="hidden md:block">
        <DataTable
          data={filteredPerformers}
          columns={columns}
          loading={loading}
          onSort={handleSort}
          onEdit={openEditModal}
          onDelete={openDeleteModal}
          sortKey={sortKey}
          sortDirection={sortDirection}
          emptyMessage="No performers found for this event"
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
        title="Add Featured Performer"
        size="lg"
      >
        <PerformerForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleCreate}
          loading={loading}
          submitText="Create Performer"
          eventId={eventId}
        />
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedPerformer(null);
          resetForm();
        }}
        title="Edit Featured Performer"
        size="lg"
      >
        <PerformerForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleEdit}
          loading={loading}
          submitText="Update Performer"
          eventId={eventId}
        />
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedPerformer(null);
        }}
        onConfirm={handleDelete}
        title="Delete Performer"
        message={`Are you sure you want to delete "${selectedPerformer?.name || 'this performer'}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
    </AdminPageShell>
  );
}

// Performer Form Component
interface PerformerFormProps {
  formData: Partial<EventFeaturedPerformersDTO>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<EventFeaturedPerformersDTO>>>;
  onSubmit: () => void;
  loading: boolean;
  submitText: string;
  eventId: string;
}

function PerformerForm({ formData, setFormData, onSubmit, loading, submitText, eventId }: PerformerFormProps) {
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
            Stage Name
          </label>
          <input
            type="text"
            name="stageName"
            value={formData.stageName || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Role
          </label>
          <input
            type="text"
            name="role"
            value={formData.role || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Performance Order
          </label>
          <input
            type="number"
            name="performanceOrder"
            value={formData.performanceOrder || 0}
            onChange={handleChange}
            min="0"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Performance Duration (minutes)
          </label>
          <input
            type="number"
            name="performanceDurationMinutes"
            value={formData.performanceDurationMinutes || 1}
            onChange={handleChange}
            min="1"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div className="flex items-center">
          <input
            type="checkbox"
            name="isHeadliner"
            checked={formData.isHeadliner || false}
            onChange={handleChange}
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
          />
          <label className="ml-2 block text-sm text-gray-900">
            Is Headliner
          </label>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Bio
        </label>
        <textarea
          name="bio"
          value={formData.bio || ''}
          onChange={handleChange}
          rows={3}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>


      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Email
          </label>
          <input
            type="email"
            name="email"
            value={formData.email || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Phone
          </label>
          <input
            type="tel"
            name="phone"
            value={formData.phone || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Website URL
        </label>
        <input
          type="url"
          name="websiteUrl"
          value={formData.websiteUrl || ''}
          onChange={handleChange}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Nationality
          </label>
          <input
            type="text"
            name="nationality"
            value={formData.nationality || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Date of Birth
          </label>
          <input
            type="date"
            name="dateOfBirth"
            value={formData.dateOfBirth || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Priority Ranking
          </label>
          <input
            type="number"
            name="priorityRanking"
            value={formData.priorityRanking || 0}
            onChange={handleChange}
            min="0"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div className="flex items-center">
          <input
            type="checkbox"
            name="isActive"
            checked={formData.isActive || false}
            onChange={handleChange}
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
          />
          <label className="ml-2 block text-sm text-gray-900">
            Is Active
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Facebook URL
          </label>
          <input
            type="url"
            name="facebookUrl"
            value={formData.facebookUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Twitter URL
          </label>
          <input
            type="url"
            name="twitterUrl"
            value={formData.twitterUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Instagram URL
          </label>
          <input
            type="url"
            name="instagramUrl"
            value={formData.instagramUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            YouTube URL
          </label>
          <input
            type="url"
            name="youtubeUrl"
            value={formData.youtubeUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            LinkedIn URL
          </label>
          <input
            type="url"
            name="linkedinUrl"
            value={formData.linkedinUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            TikTok URL
          </label>
          <input
            type="url"
            name="tiktokUrl"
            value={formData.tiktokUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Image Upload Section */}
      {formData.id && (
        <div className="border-t pt-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Images</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Portrait Image
              </label>
              <ImageUpload
                entityId={formData.id}
                entityType="featured-performer"
                imageType="portrait"
                eventId={parseInt(eventId)}
                currentImageUrl={formData.portraitImageUrl}
                onImageUploaded={(url) => setFormData(prev => ({ ...prev, portraitImageUrl: url }))}
                onError={(error) => console.error('Portrait upload error:', error)}
                disabled={loading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Performance Image
              </label>
              <ImageUpload
                entityId={formData.id}
                entityType="featured-performer"
                imageType="performance"
                eventId={parseInt(eventId)}
                currentImageUrl={formData.performanceImageUrl}
                onImageUploaded={(url) => setFormData(prev => ({ ...prev, performanceImageUrl: url }))}
                onError={(error) => console.error('Performance image upload error:', error)}
                disabled={loading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gallery Images
              </label>
              <ImageUpload
                entityId={formData.id}
                entityType="featured-performer"
                imageType="gallery"
                eventId={parseInt(eventId)}
                currentImageUrl={formData.galleryImageUrls}
                onImageUploaded={(url) => setFormData(prev => ({ ...prev, galleryImageUrls: url }))}
                onError={(error) => console.error('Gallery upload error:', error)}
                disabled={loading}
              />
            </div>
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

