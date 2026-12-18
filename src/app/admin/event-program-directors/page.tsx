'use client';

import React, { useState, useEffect, useRef } from 'react';
import { FaPlus, FaSearch } from 'react-icons/fa';
import { useAuth } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import DataTable, { Column } from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import { ConfirmModal } from '@/components/ui/Modal';
import AdminNavigation from '@/components/AdminNavigation';
import type { EventProgramDirectorsDTO, EventDetailsDTO } from '@/types';
import { useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';
import AdminHoverDetailsCard, { useAdminHoverDetails } from '@/components/admin/AdminHoverDetailsCard';
import AdminFilterToolbar from '@/components/admin/AdminFilterToolbar';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import {
  fetchEventProgramDirectorsServer,
  createEventProgramDirectorServer,
  updateEventProgramDirectorServer,
  deleteEventProgramDirectorServer,
} from './ApiServerActions';
import { fetchEventsFilteredServer } from '../ApiServerActions';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';

export default function GlobalEventProgramDirectorsPage() {
  const { userId } = useAuth();
  const router = useRouter();
  const tenantId = useAdminTenantId();

  const [directors, setDirectors] = useState<EventProgramDirectorsDTO[]>([]);
  const [events, setEvents] = useState<EventDetailsDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eventFilter, setEventFilter] = useState<string>('');

  // Pagination state
  const [page, setPage] = useState(0);
  const [pageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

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
    event: undefined,
  });

  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const directorTooltip = useAdminHoverDetails<EventProgramDirectorsDTO>();
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (userId) {
      loadEvents();
    }
  }, [userId, tenantId]);

  const listQueryKey = `${debouncedSearch}|${eventFilter}|${tenantId ?? ''}`;
  const listQueryKeyRef = useRef(listQueryKey);

  useEffect(() => {
    if (!userId) return;
    if (listQueryKeyRef.current !== listQueryKey) {
      listQueryKeyRef.current = listQueryKey;
      if (page !== 0) {
        setPage(0);
        return;
      }
    }
    loadDirectors();
  }, [userId, page, listQueryKey]);

  const loadEvents = async () => {
    try {
      const result = await fetchEventsFilteredServer({
        pageSize: 100, // Bounded page of most recent events for dropdown (same pattern as EventSearchSelect)
        sort: 'startDate,desc',
        tenantId,
      });
      setEvents(result.events);
    } catch (err: any) {
      console.error('Failed to load events:', err);
    }
  };

  const loadDirectors = async () => {
    try {
      setLoading(true);
      const eventId = eventFilter ? Number(eventFilter) : undefined;
      const result = await fetchEventProgramDirectorsServer(eventId, page, pageSize, tenantId, {
        search: debouncedSearch,
      });
      setDirectors(result.data);
      setTotalCount(result.totalCount);
    } catch (err: any) {
      setError(err.message || 'Failed to load program directors');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    console.log('🚀 Global handleCreate called!');
    try {
      setLoading(true);

      // Validate required fields
      if (!formData.name?.trim()) {
        setToastMessage({ type: 'error', message: 'Name is required' });
        return;
      }

      const directorData = {
        name: formData.name.trim(),
        photoUrl: formData.photoUrl?.trim() || undefined,
        bio: formData.bio?.trim() || undefined,
        event: formData.event?.id ? { id: formData.event.id } as EventDetailsDTO : undefined
      };

      // Debug logging
      console.log('🔍 Global Frontend Event Program Director Debug:');
      console.log('📝 Form data:', formData);
      console.log('📤 Director data being sent:', directorData);

      await createEventProgramDirectorServer(directorData, tenantId);
      setIsCreateModalOpen(false);
      resetForm();
      setToastMessage({ type: 'success', message: 'Program director created successfully' });
      // Reload current page to refresh the list
      await loadDirectors();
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
      // Include event association if selected
      const directorData = {
        ...formData,
        event: formData.event?.id ? { id: formData.event.id } as EventDetailsDTO : undefined
      };
      await updateEventProgramDirectorServer(selectedDirector.id!, directorData, tenantId);
      setIsEditModalOpen(false);
      setSelectedDirector(null);
      resetForm();
      setToastMessage({ type: 'success', message: 'Program director updated successfully' });
      // Reload current page to refresh the list
      await loadDirectors();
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
      setIsDeleteModalOpen(false);
      setSelectedDirector(null);
      setToastMessage({ type: 'success', message: 'Program director deleted successfully' });
      // Reload current page to refresh the list
      await loadDirectors();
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
      event: undefined,
    });
  };

  const openEditModal = (director: EventProgramDirectorsDTO) => {
    // Navigate to detail/edit page instead of opening modal
    router.push(`/admin/event-program-directors/${director.id}`);
  };

  const openDeleteModal = (director: EventProgramDirectorsDTO) => {
    setSelectedDirector(director);
    setIsDeleteModalOpen(true);
  };

  const sortedDirectors = [...directors].sort((a, b) => {
    if (!sortKey) return 0;

    const aValue = a[sortKey as keyof EventProgramDirectorsDTO];
    const bValue = b[sortKey as keyof EventProgramDirectorsDTO];

    if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
    if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  const columns: Column<EventProgramDirectorsDTO>[] = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (value, director) => (
        <div
          onMouseEnter={(event) => directorTooltip.handleMouseEnter(director, event)}
          onMouseLeave={directorTooltip.handleMouseLeave}
          className="cursor-pointer hover:text-blue-600 transition-colors"
          title="Hover to view full details"
        >
          {value || '-'}
        </div>
      ),
    },
    {
      key: 'bio',
      label: 'Bio',
      sortable: true,
      width: '200px',
      className: 'max-w-xs whitespace-normal',
      render: (value) => {
        if (!value) return <span className="text-gray-400">-</span>;
        const bioText = String(value);
        return (
          <div
            className="line-clamp-2 text-sm text-gray-900"
            title={bioText}
            style={{ maxWidth: '200px' }}
          >
            {bioText}
          </div>
        );
      }
    },
    {
      key: 'event',
      label: 'Event',
      sortable: false,
      render: (value, row) => {
        if (row.event?.id && row.event?.title) {
          return (
            <a
              href={`/admin/events/${row.event.id}`}
              className="text-blue-600 hover:text-blue-800 underline"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              {row.event.title}
            </a>
          );
        }
        return <span className="text-gray-400">-</span>;
      }
    },
  ];

  if (loading && directors.length === 0) {
    return (
      <AdminPageShell maxWidth="7xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <AdminNavigation currentPage="event-program-directors" />
          <div className="flex justify-center items-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading program directors...</p>
            </div>
          </div>
        </div>
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell maxWidth="7xl" className="space-y-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <AdminNavigation currentPage="event-program-directors" />

        <AdminBreadcrumb
          accent="emerald-teal"
          className="mb-0"
          items={[
            { label: 'Admin Dashboard', href: '/admin' },
            { label: 'Global Program Directors', tone: 'emerald' },
          ]}
        />

        <AdminPageHero
          tone="emerald-teal"
          className="mb-0"
          badges={[
            { label: 'Global Directory', tone: 'emerald', uppercase: true },
            { label: `${totalCount} ${totalCount === 1 ? 'director' : 'directors'}`, tone: 'teal' },
          ]}
          title="Global Program Directors"
          description="Manage reusable program directors. Associate or disassociate directors from any event's management page."
          actions={
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex-shrink-0 h-14 rounded-xl bg-indigo-100 hover:bg-indigo-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Add Director"
              aria-label="Add Director"
              type="button"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-200 flex items-center justify-center">
                <FaPlus className="w-5 h-5 text-indigo-600" />
              </div>
              <span className="font-semibold text-indigo-700">Add Director</span>
            </button>
          }
        />

        <AdminViewSectionCard
          title="Search & Filters"
          subtitle="Filter directors by tenant, name, or assigned event"
          tone={ADMIN_VIEW_TONES.teal}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
          }
        >
            {/* Search and Filter */}
            <AdminFilterToolbar>
              <AdminTenantFilterField className="w-full" />
              <div className="w-full min-w-0">
                <div className="relative">
                  <FaSearch className="pointer-events-none absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search directors..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full h-12 pl-12 pr-10 text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  {searchTerm ? (
                    <SearchFieldClearButton label="Clear director search" onClear={() => setSearchTerm('')} />
                  ) : null}
                </div>
              </div>
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="w-full h-12 text-base px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              >
                    <option value="">All Events</option>
                    {events.map(event => (
                      <option key={event.id} value={event.id?.toString()}>
                        {event.title}
                      </option>
                    ))}
              </select>
            </AdminFilterToolbar>
        </AdminViewSectionCard>

        <AdminViewSectionCard
          title="Program Directors Directory"
          subtitle="Edit bios, photos, event links, or remove directors"
          tone={ADMIN_VIEW_TONES.emerald}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          }
        >
            {/* Data Table */}
            <AdminMobileCardList>
              {sortedDirectors.length > 0 ? (
                sortedDirectors.map((director) => (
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
                        <dd className="break-words line-clamp-3">{director.bio || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-indigo-800 uppercase">Event</dt>
                        <dd className="break-words">{director.event?.title || '—'}</dd>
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
                  No directors found
                </div>
              )}
            </AdminMobileCardList>
            <div className="hidden md:block">
              <DataTable
                data={sortedDirectors}
                columns={columns}
                onEdit={openEditModal}
                onDelete={openDeleteModal}
                sortKey={sortKey}
                sortDirection={sortDirection}
                onSort={(key, direction) => {
                  setSortKey(key);
                  setSortDirection(direction);
                }}
              />
            </div>
            <AdminHoverDetailsCard
              title={directorTooltip.item?.name || 'Director Details'}
              anchorRect={directorTooltip.item ? directorTooltip.anchorRect : null}
              onClose={directorTooltip.close}
              details={[
                { label: 'Name', value: directorTooltip.item?.name },
                { label: 'Bio', value: directorTooltip.item?.bio },
                { label: 'Photo URL', value: directorTooltip.item?.photoUrl },
                { label: 'Event', value: directorTooltip.item?.event?.title },
              ]}
            />

            {/* Pagination Controls - Always visible, matching admin page style */}
            <div className="mt-8">
              <div className="flex justify-between items-center gap-2">
                {/* Previous Button */}
                <button
                  onClick={() => setPage(prev => Math.max(0, prev - 1))}
                  disabled={page === 0 || loading}
                  className="px-3 sm:px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
                  title="Previous Page"
                  aria-label="Previous Page"
                  type="button"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                  </svg>
                  <span className="hidden sm:inline">Previous</span>
                </button>

                {/* Page Info */}
                <div className="px-2 sm:px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm flex-shrink-0">
                  <span className="text-xs sm:text-sm font-bold text-blue-700">
                    Page <span className="text-blue-600">{page + 1}</span> of <span className="text-blue-600">{Math.max(1, Math.ceil(totalCount / pageSize))}</span>
                  </span>
                </div>

                {/* Next Button */}
                <button
                  onClick={() => setPage(prev => prev + 1)}
                  disabled={page >= Math.ceil(totalCount / pageSize) - 1 || loading}
                  className="px-3 sm:px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md"
                  title="Next Page"
                  aria-label="Next Page"
                  type="button"
                >
                  <span className="hidden sm:inline">Next</span>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              {/* Item Count Text */}
              <div className="text-center mt-3">
                {totalCount > 0 ? (
                  <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
                    <span className="text-sm text-gray-700">
                      Showing <span className="font-bold text-blue-600">{totalCount > 0 ? page * pageSize + 1 : 0}</span> to <span className="font-bold text-blue-600">{Math.min((page + 1) * pageSize, totalCount)}</span> of <span className="font-bold text-blue-600">{totalCount}</span> directors
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
                    <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm font-medium text-orange-700">No directors found</span>
                    <span className="text-sm text-orange-600">[No directors match your criteria]</span>
                  </div>
                )}
              </div>
            </div>
        </AdminViewSectionCard>

        {/* Toast Message */}
        {toastMessage && (
          <div className={`fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 ${toastMessage.type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
            }`}>
            {toastMessage.message}
            <button
              onClick={() => setToastMessage(null)}
              className="ml-4 text-white hover:text-gray-200"
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          resetForm();
        }}
        title="Add Global Program Director"
        size="lg"
      >
        <DirectorForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleCreate}
          onCancel={() => {
            setIsCreateModalOpen(false);
            resetForm();
          }}
          loading={loading}
          submitText="Create Director"
          events={events}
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
        title="Edit Global Program Director"
        size="lg"
      >
        <DirectorForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleEdit}
          onCancel={() => {
            setIsEditModalOpen(false);
            setSelectedDirector(null);
            resetForm();
          }}
          loading={loading}
          submitText="Update Director"
          events={events}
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
        message={`Are you sure you want to delete "${selectedDirector?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
    </AdminPageShell>
  );
}

// Director Form Component
interface DirectorFormProps {
  formData: Partial<EventProgramDirectorsDTO>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<EventProgramDirectorsDTO>>>;
  onSubmit: () => void;
  onCancel: () => void;
  loading: boolean;
  submitText: string;
  events: EventDetailsDTO[];
}

function DirectorForm({ formData, setFormData, onSubmit, onCancel, loading, submitText, events }: DirectorFormProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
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
            Event (Optional)
          </label>
          <select
            name="event"
            value={formData.event?.id?.toString() || ''}
            onChange={(e) => {
              const eventId = e.target.value ? parseInt(e.target.value) : undefined;
              setFormData(prev => ({
                ...prev,
                event: eventId ? { id: eventId } as EventDetailsDTO : undefined
              }));
            }}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">No Event (Global)</option>
            {events.map(event => (
              <option key={event.id} value={event.id?.toString()}>
                {event.title} {event.startDate ? `(${event.startDate})` : ''}
              </option>
            ))}
          </select>
        </div>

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
            placeholder="Enter program director's name"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Photo URL (Optional)
          </label>
          <input
            type="url"
            name="photoUrl"
            value={formData.photoUrl || ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Enter photo URL (optional)"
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
            placeholder="Enter director's biography"
          />
        </div>
      </div>
      <div className="flex justify-end space-x-3 pt-4">
        <AdminLabeledIconButton label="Cancel" intent="cancel" disabled={loading} onClick={onCancel} />
        <button
          type="submit"
          className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed disabled:hover:scale-100"
          disabled={loading}
          title={submitText}
          aria-label={submitText}
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="font-semibold text-blue-700">{loading ? 'Processing...' : submitText}</span>
        </button>
      </div>
    </form>
  );
}
