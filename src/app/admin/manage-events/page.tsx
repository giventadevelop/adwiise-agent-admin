'use client';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import { EventDetailsDTO, EventTypeDetailsDTO, UserProfileDTO, EventCalendarEntryDTO } from '@/types';
import React, { useState, useEffect, useRef } from 'react';
import { EventList } from '@/components/EventList';
// Icons removed - using inline SVGs instead
import Link from 'next/link';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import AdminNavigation from '@/components/AdminNavigation';
import Image from 'next/image';
import DeleteConfirmationDialog, { type DeleteStatus } from '@/components/DeleteConfirmationDialog';
import { useAdminTenantId } from '../AdminTenantContext';
import AdminTenantFilterField from '../AdminTenantFilterField';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminFilterToolbar from '@/components/admin/AdminFilterToolbar';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import {
  fetchEventsFilteredServer,
  fetchEventTypesServer,
  fetchCalendarEventsServer,
  cancelEventServer,
  deleteCalendarEventForEventServer,
  fetchChildEventsBySeriesIdServer,
  fetchChildEventsByParentIdServer,
  softDeleteEventWithChildrenServer,
  hardDeleteEventWithChildrenServer,
  activateEventWithChildrenServer,
} from '../ApiServerActions';

export default function ManageEventsPage() {
  const tenantId = useAdminTenantId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [events, setEvents] = useState<EventDetailsDTO[]>([]);
  const [eventTypes, setEventTypes] = useState<EventTypeDetailsDTO[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<EventCalendarEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 10;
  // Search/filter state
  const [searchTitle, setSearchTitle] = useState('');
  const [searchCaption, setSearchCaption] = useState('');
  const [searchStartDate, setSearchStartDate] = useState('');
  const [searchEndDate, setSearchEndDate] = useState('');
  const [searchAdmissionType, setSearchAdmissionType] = useState('');
  const [sort, setSort] = useState('startDate,asc');
  const [searchField, setSearchField] = useState<'all' | 'title' | 'caption'>('all');
  const [searchId, setSearchId] = useState('');
  const [showPastEvents, setShowPastEvents] = useState(false);
  // Track event counts for both future and past to determine auto-switch and messages
  const [futureEventCount, setFutureEventCount] = useState<number | null>(null);
  const [pastEventCount, setPastEventCount] = useState<number | null>(null);
  const [hasCheckedInitialLoad, setHasCheckedInitialLoad] = useState(false);
  const [isAutoSwitching, setIsAutoSwitching] = useState(false);
  const lastCountCheckTenantRef = useRef<string | null>(null);
  const prevTenantIdRef = useRef<string | undefined>(tenantId);
  // Delete confirmation dialog state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<DeleteStatus>('idle');
  const [deleteMessage, setDeleteMessage] = useState<string>('');
  const [eventToDelete, setEventToDelete] = useState<EventDetailsDTO | null>(null);
  const [deleteMode, setDeleteMode] = useState<'soft' | 'hard'>('soft');
  const [childEventCount, setChildEventCount] = useState(0);

  // Activate confirmation dialog state
  const [activateDialogOpen, setActivateDialogOpen] = useState(false);
  const [activateStatus, setActivateStatus] = useState<DeleteStatus>('idle');
  const [activateMessage, setActivateMessage] = useState<string>('');
  const [eventToActivate, setEventToActivate] = useState<EventDetailsDTO | null>(null);
  const [activateChildEventCount, setActivateChildEventCount] = useState(0);

  async function loadAll(pageNum = 0, checkCounts = false) {
    setLoading(true);
    setError(null);
    try {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
      const lookupByEventId = Boolean(searchId.trim());
      let loadingPastEvents = showPastEvents;

      // Re-check future vs past counts on first load and whenever the tenant filter changes
      if (checkCounts && pageNum === 0 && !lookupByEventId && !searchTitle && !searchCaption && !searchStartDate && !searchEndDate) {
        // Future/ongoing = endDate still today or later; Past = endDate on or before today
        const futureParams = {
          admissionType: searchAdmissionType,
          sort: 'startDate,asc',
          pageNum: 0,
          pageSize: 1,
          endDateGte: today,
          tenantId,
        };
        const pastParams = {
          admissionType: searchAdmissionType,
          sort: 'startDate,desc',
          pageNum: 0,
          pageSize: 1,
          endDate: today,
          tenantId,
        };

        const [{ totalCount: futureCount }, { totalCount: pastCount }] = await Promise.all([
          fetchEventsFilteredServer(futureParams),
          fetchEventsFilteredServer(pastParams),
        ]);
        setFutureEventCount(futureCount);
        setPastEventCount(pastCount);
        setHasCheckedInitialLoad(true);
        lastCountCheckTenantRef.current = tenantId ?? '';

        if (futureCount === 0 && pastCount > 0) {
          if (!showPastEvents) {
            setIsAutoSwitching(true);
            setShowPastEvents(true);
          }
          loadingPastEvents = true;
        } else if (futureCount > 0 && showPastEvents) {
          setIsAutoSwitching(true);
          setShowPastEvents(false);
          loadingPastEvents = false;
        }
      }

      const filterParams: Record<string, unknown> = {
        admissionType: searchAdmissionType,
        sort: loadingPastEvents ? 'startDate,desc' : 'startDate,asc',
        pageNum,
        pageSize,
        tenantId,
      };

      // Event ID lookup should find the event regardless of Future/Past.
      // Future uses endDate >= today (includes ongoing); Past uses endDate <= today.
      if (!lookupByEventId) {
        if (loadingPastEvents) {
          filterParams.endDate = today;
        } else {
          filterParams.endDateGte = today;
        }
      }

      if (searchStartDate) filterParams.startDate = searchStartDate;
      if (searchEndDate) filterParams.endDate = searchEndDate;
      // "All fields" and "Title" share one text box.
      if (searchField === 'all' && searchTitle) filterParams.search = searchTitle;
      else if (searchField === 'title' && searchTitle) filterParams.title = searchTitle;
      else if (searchField === 'caption' && searchCaption) filterParams.caption = searchCaption;
      if (lookupByEventId) filterParams.id = searchId.trim();

      const { events: eventsResult, totalCount: fetchedTotalCount } = await fetchEventsFilteredServer(filterParams as Parameters<typeof fetchEventsFilteredServer>[0]);
      const types = await fetchEventTypesServer(tenantId);
      const eventIds = eventsResult.map(e => e.id).filter((id): id is number => id != null);
      const calendarEventsResult = await fetchCalendarEventsServer(tenantId, eventIds);
      setEvents(eventsResult);
      setTotalCount(fetchedTotalCount);
      setEventTypes(types);
      setCalendarEvents(calendarEventsResult);
    } catch (e: any) {
      setError(e.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Layout already verifies auth; don't gate on userId (avoids stuck loading when useAuth lags).
    if (isAutoSwitching) {
      setIsAutoSwitching(false);
      return;
    }

    const tenantChanged = prevTenantIdRef.current !== tenantId;
    prevTenantIdRef.current = tenantId;
    if (tenantChanged && page !== 0) {
      setPage(0);
      return;
    }

    const lookupByEventId = Boolean(searchId.trim());
    if (lookupByEventId && page !== 0) {
      setPage(0);
      return;
    }
    const isDefaultView =
      page === 0 &&
      !lookupByEventId &&
      !searchTitle &&
      !searchCaption &&
      !searchStartDate &&
      !searchEndDate;
    const tenantKey = tenantId ?? '';
    const needsCountCheck = isDefaultView && lastCountCheckTenantRef.current !== tenantKey;
    loadAll(page, needsCountCheck);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, searchTitle, searchId, searchCaption, searchField, searchStartDate, searchEndDate, searchAdmissionType, sort, showPastEvents, tenantId]);

  async function handleDeleteClick(event: EventDetailsDTO, mode: 'soft' | 'hard' = 'soft') {
    setEventToDelete(event);
    setDeleteMode(mode);
    setDeleteStatus('confirming');

    // Check if this is a parent event (parentEventId is null/undefined)
    const isParentEvent = event.parentEventId == null || event.parentEventId === undefined;

    if (isParentEvent && event.id != null) {
      // Only count real children — never use event.id as a fake recurrenceSeriesId
      // (backend null-field criteria can return the entire tenant event list)
      try {
        let children: EventDetailsDTO[] = [];
        if (event.recurrenceSeriesId != null) {
          const seriesEvents = await fetchChildEventsBySeriesIdServer(event.recurrenceSeriesId, tenantId);
          children = seriesEvents.filter(
            (e) => e.id !== event.id && e.parentEventId != null && Number(e.parentEventId) === Number(event.id)
          );
        } else {
          children = await fetchChildEventsByParentIdServer(event.id, tenantId);
        }
        console.log(`[handleDeleteClick] Child count for event ${event.id}: ${children.length}`);
        setChildEventCount(children.length);
      } catch (err) {
        console.error('Failed to fetch child events:', err);
        setChildEventCount(0);
      }
    } else {
      // Child event: no children, only delete this one
      setChildEventCount(0);
    }

    setDeleteDialogOpen(true);
  }

  async function handleConfirmDelete() {
    console.log('[handleConfirmDelete] Function called', { eventToDelete, deleteMode, childEventCount });

    if (!eventToDelete || !eventToDelete.id) {
      console.error('[handleConfirmDelete] No event to delete');
      return;
    }

    console.log(`[handleConfirmDelete] Starting ${deleteMode} delete for event ${eventToDelete.id}, parentEventId: ${eventToDelete.parentEventId}, childCount: ${childEventCount}`);

    setDeleteStatus('deleting');
    setDeleteMessage(
      deleteMode === 'hard'
        ? `Please wait while we permanently delete this event${childEventCount > 0 ? ` and ${childEventCount} child event${childEventCount !== 1 ? 's' : ''}` : ''}...`
        : `Please wait while we deactivate this event${childEventCount > 0 ? ` and ${childEventCount} child event${childEventCount !== 1 ? 's' : ''}` : ''}...`
    );

    try {
      setLoading(true);

      if (deleteMode === 'hard') {
        console.log(`[handleConfirmDelete] Hard deleting event ${eventToDelete.id}`);
        await hardDeleteEventWithChildrenServer(eventToDelete, tenantId);
        setDeleteStatus('success');
        setDeleteMessage(
          `The event${childEventCount > 0 ? ` and ${childEventCount} child event${childEventCount !== 1 ? 's' : ''} have` : ' has'} been permanently deleted.`
        );
      } else {
        // Soft delete: always use softDeleteEventWithChildrenServer (it handles parent/child logic internally)
        console.log(`[handleConfirmDelete] Soft deleting event ${eventToDelete.id}, isParent: ${eventToDelete.parentEventId == null}, childCount: ${childEventCount}`);
        await softDeleteEventWithChildrenServer(eventToDelete, tenantId);
        setDeleteStatus('success');
        if (childEventCount > 0) {
          setDeleteMessage(
            `The event and ${childEventCount} child event${childEventCount !== 1 ? 's' : ''} have been marked as inactive successfully.`
          );
        } else {
          setDeleteMessage('The event has been marked as inactive successfully.');
        }
      }

      console.log(`[handleConfirmDelete] Successfully ${deleteMode === 'hard' ? 'deleted' : 'deactivated'} event ${eventToDelete.id}`);
      await loadAll(page);

      // Close dialog after 1.5 seconds
      setTimeout(() => {
        setDeleteDialogOpen(false);
        setDeleteStatus('idle');
        setEventToDelete(null);
        setChildEventCount(0);
      }, 1500);
    } catch (e: any) {
      console.error(`[handleConfirmDelete] Error ${deleteMode === 'hard' ? 'deleting' : 'deactivating'} event ${eventToDelete.id}:`, e);
      setDeleteStatus('error');
      setDeleteMessage(e.message || `Failed to ${deleteMode === 'hard' ? 'delete' : 'deactivate'} event. Please try again.`);
    } finally {
      setLoading(false);
    }
  }

  function handleCancelDelete() {
    setDeleteDialogOpen(false);
    setDeleteStatus('idle');
    setEventToDelete(null);
    setDeleteMessage('');
    setChildEventCount(0);
  }

  function handleCloseDeleteDialog() {
    setDeleteDialogOpen(false);
    setDeleteStatus('idle');
    setEventToDelete(null);
    setDeleteMessage('');
    setChildEventCount(0);
  }

  async function handleActivateClick(event: EventDetailsDTO) {
    setEventToActivate(event);
    setActivateStatus('confirming');

    // Check if this is a parent event (parentEventId is null/undefined)
    const isParentEvent = event.parentEventId == null || event.parentEventId === undefined;

    if (isParentEvent && event.id != null) {
      try {
        let children: EventDetailsDTO[] = [];
        if (event.recurrenceSeriesId != null) {
          const seriesEvents = await fetchChildEventsBySeriesIdServer(event.recurrenceSeriesId, tenantId);
          children = seriesEvents.filter((e) => e.id !== event.id);
        } else {
          children = await fetchChildEventsByParentIdServer(event.id, tenantId);
        }
        setActivateChildEventCount(children.length);
      } catch (err) {
        console.error('Failed to fetch child events:', err);
        setActivateChildEventCount(0);
      }
    } else {
      // Child event: no children, only activate this one
      setActivateChildEventCount(0);
    }

    setActivateDialogOpen(true);
  }

  async function handleConfirmActivate() {
    if (!eventToActivate || !eventToActivate.id) return;

    setActivateStatus('activating');
    setActivateMessage(
      activateChildEventCount > 0
        ? `Please wait while we activate this event and ${activateChildEventCount} child event${activateChildEventCount !== 1 ? 's' : ''}...`
        : 'Please wait while we activate this event...'
    );

    try {
      setLoading(true);
      await activateEventWithChildrenServer(eventToActivate, tenantId);
      setActivateStatus('success');
      setActivateMessage(
        activateChildEventCount > 0
          ? `The event and ${activateChildEventCount} child event${activateChildEventCount !== 1 ? 's' : ''} have been activated successfully.`
          : 'The event has been activated successfully.'
      );

      await loadAll(page);
      // Close dialog after 1.5 seconds
      setTimeout(() => {
        setActivateDialogOpen(false);
        setActivateStatus('idle');
        setEventToActivate(null);
        setActivateChildEventCount(0);
      }, 1500);
    } catch (e: any) {
      setActivateStatus('error');
      setActivateMessage(e.message || 'Failed to activate event. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleCancelActivate() {
    setActivateDialogOpen(false);
    setActivateStatus('idle');
    setEventToActivate(null);
    setActivateMessage('');
    setActivateChildEventCount(0);
  }

  function handleCloseActivateDialog() {
    setActivateDialogOpen(false);
    setActivateStatus('idle');
    setEventToActivate(null);
    setActivateMessage('');
    setActivateChildEventCount(0);
  }

  async function handleCancelEvent(eventId: number) {
    // This function is kept for backward compatibility but should not be called directly
    // Use handleDeleteClick instead
    try {
      setLoading(true);
      await cancelEventServer(eventId);
      await loadAll(page);
    } catch (e: any) {
      setError(e.message || 'Failed to cancel event');
    } finally {
      setLoading(false);
    }
  }

  // Pagination controls
  function handlePrevPage() {
    setPage((p) => Math.max(0, p - 1));
  }
  function handleNextPage() {
    setPage((p) => p + 1);
  }

  const hasSearchFilters =
    Boolean(searchId.trim()) ||
    Boolean(searchTitle.trim()) ||
    Boolean(searchCaption.trim()) ||
    Boolean(searchStartDate) ||
    Boolean(searchEndDate) ||
    Boolean(searchAdmissionType) ||
    Boolean(tenantId) ||
    searchField !== 'all' ||
    sort !== 'startDate,asc';

  function handleClearSearchForm() {
    setSearchId('');
    setSearchTitle('');
    setSearchCaption('');
    setSearchStartDate('');
    setSearchEndDate('');
    setSearchAdmissionType('');
    setSearchField('all');
    setSort('startDate,asc');
    setPage(0);
    lastCountCheckTenantRef.current = null;

    const next = new URLSearchParams(searchParams.toString());
    if (next.has('tenant')) {
      next.delete('tenant');
      const qs = next.toString();
      router.replace(pathname + (qs ? `?${qs}` : ''), { scroll: false });
    }
  }

  // Layout already verifies auth; no need to block on userId (avoids stuck "Loading events..." when useAuth lags).
  return (
    <AdminPageShell maxWidth="5xl">
      <AdminBreadcrumb
        accent="indigo-teal"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', tone: 'teal' },
        ]}
      />

      <AdminPageHero
        tone="indigo-teal"
        title="Manage Events"
        description="Create, edit, and manage all events in the system."
        badges={[
          { label: 'Events', tone: 'indigo', uppercase: true },
          { label: `${totalCount} ${totalCount === 1 ? 'event' : 'events'}`, tone: 'teal' },
          { label: showPastEvents ? 'Past events' : 'Upcoming & ongoing', tone: showPastEvents ? 'sky' : 'violet' },
        ]}
        actions={
          <>
            <AdminBackButton href="/admin" label="Back to Admin" />
            <Link
              href="/admin/events/new"
              className="flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 w-full sm:w-auto"
              title="Create Event"
              aria-label="Create Event"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-semibold text-emerald-800">Create Event</span>
            </Link>
          </>
        }
      />

      {/* Admin Navigation (back only — tenant banner is global) */}
      <AdminNavigation
        currentPage="manage-events"
        contextLine="Events for this tenant — create, edit, and open event sections."
      />

      <EventSectionTiles kind="manage-quick" />

      <div className="mb-6">
        <AdminViewSectionCard
          title="Search & Filter Events"
          subtitle="Filter by tenant, event ID, text, date range, admission type, or upcoming/past status"
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          }
        >
          <AdminFilterToolbar>
            <AdminTenantFilterField />
            <div className="min-w-0">
              <label className="block text-xs font-semibold mb-1" htmlFor="manage-events-event-id">
                Event ID
              </label>
              <input
                id="manage-events-event-id"
                type="number"
                inputMode="numeric"
                min={1}
                className="border px-3 py-2 rounded w-full"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Event ID"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold mb-1">Search By</label>
              <select className="border px-3 py-2 rounded w-full" value={searchField} onChange={e => setSearchField(e.target.value as 'all' | 'title' | 'caption')}>
                <option value="all">All fields</option>
                <option value="title">Title</option>
                <option value="caption">Caption</option>
              </select>
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold mb-1">{searchField === 'all' ? 'Title or caption' : searchField.charAt(0).toUpperCase() + searchField.slice(1)}</label>
              <div className="relative">
                <input
                  type="text"
                  className="border px-3 py-2 pr-8 rounded w-full"
                  value={searchField === 'caption' ? searchCaption : searchTitle}
                  onChange={e => {
                    if (searchField === 'caption') setSearchCaption(e.target.value);
                    else setSearchTitle(e.target.value);
                  }}
                  placeholder={searchField === 'all' ? 'Search title or caption' : `Search by ${searchField}`}
                />
                {(searchField === 'caption' ? searchCaption : searchTitle) ? (
                  <SearchFieldClearButton
                    label="Clear event search"
                    onClear={() => {
                      if (searchField === 'caption') setSearchCaption('');
                      else setSearchTitle('');
                    }}
                  />
                ) : null}
              </div>
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold mb-1">Start Date</label>
              <input type="date" className="border px-3 py-2 rounded w-full" value={searchStartDate} onChange={e => setSearchStartDate(e.target.value)} />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold mb-1">End Date</label>
              <input type="date" className="border px-3 py-2 rounded w-full" value={searchEndDate} onChange={e => setSearchEndDate(e.target.value)} />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold mb-1">Admission</label>
              <select className="border px-3 py-2 rounded w-full" value={searchAdmissionType} onChange={e => setSearchAdmissionType(e.target.value)}>
                <option value="">All</option>
                <option value="Free">Free</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-semibold mb-1">Sort</label>
              <select className="border px-3 py-2 rounded w-full" value={sort} onChange={e => setSort(e.target.value)}>
                <option value="startDate,asc">Date (Earliest)</option>
                <option value="startDate,desc">Date (Latest)</option>
                <option value="title,asc">Title (A-Z)</option>
                <option value="title,desc">Title (Z-A)</option>
                <option value="id,desc">ID (Newest)</option>
                <option value="id,asc">ID (Oldest)</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleClearSearchForm}
              disabled={!hasSearchFilters}
              className="flex-shrink-0 h-14 rounded-xl bg-orange-100 hover:bg-orange-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 w-full sm:w-auto"
              title="Clear search form"
              aria-label="Clear search form"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-orange-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-orange-700">Clear</span>
            </button>
          </AdminFilterToolbar>

          {/* Event Filter Toggle */}
          <div className="flex justify-center items-center gap-4 mt-6">
            <span className={`text-lg font-semibold transition-colors duration-300 ${!showPastEvents ? 'text-purple-600' : 'text-purple-300'}`}>
              Future Events
            </span>
            <button
              onClick={() => setShowPastEvents(!showPastEvents)}
              className={`relative inline-flex h-10 w-16 items-center rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 hover:scale-105 ${
                showPastEvents
                  ? 'bg-blue-500 focus:ring-blue-500'
                  : 'bg-purple-500 focus:ring-purple-500'
              }`}
              title={showPastEvents ? 'Show Future Events' : 'Show Past Events'}
              aria-label={showPastEvents ? 'Show Future Events' : 'Show Past Events'}
            >
              <span
                className={`inline-flex items-center justify-center h-8 w-8 transform rounded-full bg-white transition-transform duration-300 shadow-md ${showPastEvents ? 'translate-x-7' : 'translate-x-1'}`}
              >
                {showPastEvents ? (
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                )}
              </span>
            </button>
            <span className={`text-lg font-semibold transition-colors duration-300 ${showPastEvents ? 'text-blue-600' : 'text-blue-300'}`}>
              Past Events
            </span>
          </div>
          <p className="text-center text-xs text-gray-500 mt-2">
            Future includes ongoing events (end date today or later). Events without an end date are omitted — set end date on the event, or look up by Event ID.
          </p>
        </AdminViewSectionCard>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Info box when there are no events at all (both future and past) */}
      {!loading && hasCheckedInitialLoad && !searchId.trim() && futureEventCount === 0 && pastEventCount === 0 && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-6 w-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-base font-medium text-blue-800 mb-1">
                There are no events listed yet.
              </h3>
              <p className="text-sm text-blue-700">
                Please check back again. New events will appear here once they are created. Please use future / past events switch above.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Message above table when showing past events because no future events exist */}
      {!loading && hasCheckedInitialLoad && !searchId.trim() && showPastEvents && futureEventCount === 0 && pastEventCount > 0 && (
        <div className="mb-4 bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-amber-800">
                Here is the list of recent events. New future events will be added soon. Please use future / past events switch above.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Info box when showing future events but there are no future events */}
      {!loading && hasCheckedInitialLoad && !searchId.trim() && !showPastEvents && futureEventCount === 0 && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-6 w-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-3 flex-1">
              <h3 className="text-base font-medium text-blue-800 mb-1">
                No future events created.
              </h3>
              <p className="text-sm text-blue-700 mb-4">
                Please use future / past events switch above.
              </p>
              {/* Create New Event Button */}
              <Link
                href="/admin/events/new"
                className="inline-flex items-center gap-2 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
                title="Create Event"
                aria-label="Create Event"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <span className="font-semibold text-blue-700">Create New Event</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      <AdminViewSectionCard
        title={showPastEvents ? 'Past Events Directory' : 'Upcoming & Ongoing Events'}
        subtitle={`${totalCount} matching ${totalCount === 1 ? 'event' : 'events'}`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        }
      >
        <EventList
          events={events}
          eventTypes={eventTypes}
          calendarEvents={calendarEvents}
          loading={loading}
          onCancel={(event) => handleDeleteClick(event, 'soft')}
          onHardDelete={(event) => handleDeleteClick(event, 'hard')}
          onActivate={(event) => handleActivateClick(event)}
          onPrevPage={handlePrevPage}
          onNextPage={handleNextPage}
          page={page}
          totalCount={totalCount}
          pageSize={pageSize}
          showPastEvents={showPastEvents}
        />
      </AdminViewSectionCard>

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={deleteDialogOpen}
        status={deleteStatus}
        eventTitle={eventToDelete?.title}
        isRecurring={eventToDelete?.isRecurring || false}
        hasChildren={childEventCount > 0}
        childCount={childEventCount}
        deleteMode={deleteMode}
        message={deleteMessage}
        onConfirm={async () => {
          console.log('[ManageEventsPage] onConfirm callback called, calling handleConfirmDelete');
          try {
            await handleConfirmDelete();
            console.log('[ManageEventsPage] handleConfirmDelete completed');
          } catch (err) {
            console.error('[ManageEventsPage] Error in handleConfirmDelete:', err);
          }
        }}
        onCancel={handleCancelDelete}
        onClose={handleCloseDeleteDialog}
      />

      {/* Activate Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={activateDialogOpen}
        status={activateStatus}
        eventTitle={eventToActivate?.title}
        isRecurring={eventToActivate?.isRecurring || false}
        hasChildren={activateChildEventCount > 0}
        childCount={activateChildEventCount}
        deleteMode="activate"
        message={activateMessage}
        onConfirm={handleConfirmActivate}
        onCancel={handleCancelActivate}
        onClose={handleCloseActivateDialog}
      />
    </AdminPageShell>
  );
}

