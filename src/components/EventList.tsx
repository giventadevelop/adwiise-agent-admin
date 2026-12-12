"use client";

import React, { useState, useEffect } from 'react';
import type { EventDetailsDTO, EventTypeDetailsDTO, EventCalendarEntryDTO } from '@/types';
import Link from 'next/link';
import ReactDOM from 'react-dom';
import Image from 'next/image';
import { isManualPaymentEvent, manualPaymentMethodsPath } from '@/lib/manualPaymentEvent';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';

interface EventListProps {
  events: EventDetailsDTO[];
  eventTypes: EventTypeDetailsDTO[];
  calendarEvents?: EventCalendarEntryDTO[];
  onEdit?: (event: EventDetailsDTO) => void;
  onCancel: (event: EventDetailsDTO) => void;
  onHardDelete?: (event: EventDetailsDTO) => void;
  onActivate?: (event: EventDetailsDTO) => void;
  loading?: boolean;
  showDetailsOnHover?: boolean;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  page?: number;
  totalCount?: number;
  pageSize?: number;
  boldEventIdLabel?: boolean;
  showPastEvents?: boolean;
}

export function EventList({
  events,
  eventTypes: eventTypesProp,
  calendarEvents: calendarEventsProp = [],
  onEdit,
  onCancel,
  onHardDelete,
  onActivate,
  loading,
  showDetailsOnHover = false,
  onPrevPage,
  onNextPage,
  page = 1,
  totalCount = 0,
  pageSize = 10,
  boldEventIdLabel = false
}: EventListProps) {
  const [hoveredEventId, setHoveredEventId] = useState<number | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<EventCalendarEntryDTO[]>(calendarEventsProp);
  const [eventTypes, setEventTypes] = useState<EventTypeDetailsDTO[]>(eventTypesProp || []);
  const [tooltipEvent, setTooltipEvent] = useState<EventDetailsDTO | null>(null);
  const [tooltipAnchor, setTooltipAnchor] = useState<DOMRect | null>(null);
  const [isZoomingOut, setIsZoomingOut] = useState(false);
  const [showContent, setShowContent] = useState(false);

  useEffect(() => {
    // Use provided calendar events or fetch if not provided
    if (calendarEventsProp.length > 0) {
      setCalendarEvents(calendarEventsProp);
    } else {
      // Fallback: fetch calendar events if not provided (tenant-agnostic: no tenantId unless caller passes it)
      // Scoped to the rendered events via repeated eventId.in instead of loading every entry
      const eventIds = events.map(e => e.id).filter((id): id is number => id != null);
      if (eventIds.length === 0) return;
      const params = new URLSearchParams();
      eventIds.forEach(id => params.append('eventId.in', String(id)));
      params.set('size', String(eventIds.length));
      fetch(`/api/proxy/event-calendar-entries?${params.toString()}`)
        .then(res => res.ok ? res.json() : [])
        .then(data => setCalendarEvents(Array.isArray(data) ? data : []));
    }
  }, [calendarEventsProp, events]);

  useEffect(() => {
    // Use provided event types or fetch if not provided
    if (eventTypesProp && eventTypesProp.length > 0) {
      setEventTypes(eventTypesProp);
    } else {
      // Fallback: fetch event types if not provided (tenant-agnostic: no tenantId unless caller passes it)
      fetch(`/api/proxy/event-type-details`)
        .then(res => res.ok ? res.json() : [])
        .then(data => setEventTypes(Array.isArray(data) ? data : []));
    }
  }, [eventTypesProp]);

  // Handle zoom-out effect when loading changes from true to false
  useEffect(() => {
    if (!loading && events.length > 0) {
      // Start zoom-out effect
      setIsZoomingOut(true);

      // After zoom-out animation completes, show content
      const timer = setTimeout(() => {
        setShowContent(true);
        setIsZoomingOut(false);
      }, 500); // Match the zoom-out animation duration

      return () => clearTimeout(timer);
    } else if (loading) {
      // Reset states when loading starts
      setShowContent(false);
      setIsZoomingOut(false);
    } else if (!loading && events.length === 0) {
      setShowContent(true);
      setIsZoomingOut(false);
    }
  }, [loading, events.length]);

  function getEventTypeName(event: EventDetailsDTO) {
    if (event?.eventType?.name) return event.eventType.name;
    if (event?.eventType?.id != null) {
      const found = eventTypes.find(et => et.id === event.eventType?.id);
      if (found) return found.name;
    }
    return '';
  }

  function getCalendarEventForEvent(eventId?: number) {
    if (!eventId) return undefined;
    return calendarEvents.find(ce => ce.event && ce.event.id === eventId);
  }

  function toGoogleCalendarDate(date: string, time: string) {
    if (!date || !time) return '';
    const [year, month, day] = date.split('-');
    let [hour, minute] = time.split(':');
    let ampm = '';
    if (minute && minute.includes(' ')) {
      [minute, ampm] = minute.split(' ');
    }
    let h = parseInt(hour, 10);
    if (ampm && ampm.toUpperCase() === 'PM' && h !== 12) h += 12;
    if (ampm && ampm.toUpperCase() === 'AM' && h === 12) h = 0;
    return `${year}${month}${day}T${String(h).padStart(2, '0')}${minute}00`;
  }

  function EventDetailsTooltip({ event, anchorRect, onClose }: { event: EventDetailsDTO, anchorRect: DOMRect | null, onClose: () => void }) {
    if (!anchorRect) return null;
    if (typeof window === 'undefined' || !document.body) return null;
    const tooltipWidth = 420;
    const spacing = 12;
    let top = anchorRect.top;
    let left = anchorRect.right + spacing;
    const estimatedHeight = 300;
    if (top + estimatedHeight > window.innerHeight) {
      top = window.innerHeight - estimatedHeight - spacing;
    }
    if (top < spacing) {
      top = spacing;
    }
    if (left + tooltipWidth > window.innerWidth) {
      left = window.innerWidth - tooltipWidth - spacing;
    }
    const style: React.CSSProperties = {
      position: 'fixed',
      top,
      left,
      zIndex: 9999,
      background: 'white',
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: '#cbd5e1',
      borderRadius: 12,
      boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
      padding: 16,
      width: tooltipWidth,
      fontSize: 14,
      maxHeight: 400,
      overflowY: 'auto',
      transition: 'opacity 0.1s ease-in-out',
    };
    return ReactDOM.createPortal(
      <div style={style} tabIndex={-1} className="admin-tooltip">
        <div className="sticky top-0 right-0 z-10 bg-white flex justify-end">
          <button
            onClick={onClose}
            className="w-10 h-10 text-2xl bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all"
            aria-label="Close tooltip"
          >
            &times;
          </button>
        </div>
        <table className="w-full text-sm border border-gray-300">
          <tbody>
            {Object.entries(event).map(([key, value]) => {
              let displayValue: string | number = '';
              if ((key === 'createdBy' || key === 'eventType') && value && typeof value === 'object' && 'id' in value) {
                displayValue = value.id;
              } else if (typeof value === 'object' && value !== null) {
                displayValue = JSON.stringify(value);
              } else {
                displayValue = String(value);
              }
              return (
                <tr key={key} className="border-b border-gray-200">
                  <td className="font-bold pr-4 border-r border-gray-200 align-top">{key}:</td>
                  <td className="align-top break-all">{displayValue}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>,
      document.body
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[600px] w-full">
        <div className="relative w-full max-w-6xl">
          <Image
            src="/images/loading_events.jpg"
            alt="Loading events..."
            width={800}
            height={600}
            className="w-full h-auto rounded-lg shadow-2xl animate-pulse zoom-loading"
            priority
          />
          <div className="absolute inset-0 rounded-lg overflow-hidden">
            <div className="wavy-animation"></div>
          </div>
        </div>
      </div>
    );
  }

  if (isZoomingOut) {
    return (
      <div className="flex justify-center items-center min-h-[600px] w-full">
        <div className="relative w-full max-w-6xl">
          <Image
            src="/images/loading_events.jpg"
            alt="Loading events..."
            width={800}
            height={600}
            className="w-full h-auto rounded-lg shadow-2xl zoom-out"
            priority
          />
          <div className="absolute inset-0 rounded-lg overflow-hidden">
            <div className="wavy-animation"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!showContent) {
    return null; // Don't show anything during transition
  }

  // EventList uses 1-based page indexing by default, but manage-events uses 0-based
  // Convert to 0-based for calculations if page is 0 (indicating 0-based indexing)
  const isZeroBased = page === 0;
  const currentPageZeroBased = isZeroBased ? page : page - 1;
  const displayPage = isZeroBased ? page + 1 : page; // Display as 1-based

  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const isPrevDisabled = currentPageZeroBased === 0 || loading;
  const isNextDisabled = currentPageZeroBased >= totalPages - 1 || loading;

  const startItem = totalCount > 0 ? currentPageZeroBased * pageSize + 1 : 0;
  const endItem = totalCount > 0 ? currentPageZeroBased * pageSize + Math.min(pageSize, totalCount - currentPageZeroBased * pageSize) : 0;

  const handleTooltipClose = () => setTooltipEvent(null);

  const formatShortDate = (dateStr: string) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-').map(Number);
    if (!year || !month || !day) return dateStr;
    const date = new Date(year, month - 1, day);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  };

  const calendarLinkFor = (event: EventDetailsDTO) => {
    const calendarEvent = getCalendarEventForEvent(event.id);
    if (calendarEvent?.calendarLink) return calendarEvent.calendarLink;
    const start = toGoogleCalendarDate(event.startDate, event.startTime);
    const end = toGoogleCalendarDate(event.endDate, event.endTime);
    const text = encodeURIComponent(event.title);
    const details = encodeURIComponent(event.description || '');
    const location = encodeURIComponent(event.location || '');
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${start}/${end}&details=${details}&location=${location}`;
  };

  return (
    <>
      {events.length > 0 && (
        <div className="mb-4 text-sm border rounded-lg px-4 py-3 text-blue-700 bg-blue-50 border-blue-200">
          <div className="flex items-start gap-2">
            <span className="font-semibold shrink-0">Tip:</span>
            <span>
              Tap <strong>View</strong> to open the event overview with management tiles. Use <strong>Edit</strong> for event details.
            </span>
          </div>
        </div>
      )}
      {events.length > 0 ? (
        <>
        {/* Mobile: card stack (md+ keeps the table) */}
        <div className="md:hidden space-y-4">
          {events.map((event) => {
            const isActive = !!event.isActive;
            const cardBg = isActive ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200';
            return (
              <article
                key={event.id}
                className={`rounded-xl border shadow-sm p-4 cursor-default ${cardBg}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-gray-500">
                      {boldEventIdLabel ? <b>Event ID:</b> : 'Event ID:'} {event.id}
                    </p>
                    <h3 className="text-base font-bold text-gray-900 break-words mt-1">{event.title}</h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {getEventTypeName(event) || <span className="italic text-gray-400">Unknown type</span>}
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-bold shrink-0 ${isActive ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
                    {isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                {event.parentEventId == null ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-purple-100 text-purple-800 text-xs font-bold rounded border border-purple-300 mb-3">
                    Parent Event
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-bold rounded border border-blue-300 mb-3">
                    Child · Parent ID {event.parentEventId}
                  </span>
                )}
                <div className="text-sm text-gray-700 mb-4">
                  <div>
                    <span className="font-semibold">{formatShortDate(event.startDate)}</span>
                    {event.startTime ? <span className="text-gray-600"> · {event.startTime}</span> : null}
                  </div>
                  <div className="text-xs text-gray-500 my-0.5">to</div>
                  <div>
                    <span className="font-semibold">{formatShortDate(event.endDate)}</span>
                    {event.endTime ? <span className="text-gray-600"> · {event.endTime}</span> : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <AdminLabeledIconButton label="View" intent="view" size="sm" href={`/admin/events/${event.id}`} />
                  <AdminLabeledIconButton label="Edit" intent="edit" size="sm" href={`/admin/events/${event.id}/edit`} onClick={() => onEdit?.(event)} />
                  <AdminLabeledIconButton label="Copy event" intent="copy" size="sm" href={`/admin/events/new?copyFrom=${event.id}`} />
                  {!isActive && onActivate && (
                    <AdminLabeledIconButton label="Activate" intent="toggle" size="sm" onClick={() => onActivate(event)} />
                  )}
                  <AdminLabeledIconButton label="Deactivate" intent="deactivate" size="sm" onClick={() => onCancel(event)} disabled={!isActive} />
                  {onHardDelete && (
                    <AdminLabeledIconButton label="Hard delete" intent="delete" size="sm" onClick={() => onHardDelete(event)} />
                  )}
                  <AdminLabeledIconButton label="List media" intent="view" size="sm" href={`/admin/events/${event.id}/media/list`} />
                  <AdminLabeledIconButton label="Upload media" intent="upload" size="sm" href={`/admin/events/${event.id}/media`} />
                  <AdminLabeledIconButton
                    label="View calendar"
                    intent="orange"
                    size="sm"
                    onClick={() => window.open(calendarLinkFor(event), '_blank', 'noopener,noreferrer')}
                  />
                  {event.admissionType?.toLowerCase() === 'ticketed' && (
                    <>
                      <AdminLabeledIconButton label="Ticket types" intent="teal" size="sm" href={`/admin/events/${event.id}/ticket-types/list`} />
                      <AdminLabeledIconButton label="Tickets sold" intent="cyan" size="sm" href={`/admin/events/${event.id}/tickets/list`} />
                      {isManualPaymentEvent(event) && event.id != null && (
                        <AdminLabeledIconButton label="Manual pay" intent="teal" size="sm" href={manualPaymentMethodsPath(event.id)} />
                      )}
                    </>
                  )}
                  <AdminLabeledIconButton label="Competitions" intent="indigo" size="sm" href={`/events/${event.id}/competitions`} />
                </div>
              </article>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
        <table
        className="w-full border text-sm relative bg-white rounded shadow-md"
      >
        <thead>
          <tr className="bg-blue-100 font-bold border-b-2 border-blue-300">
            <th className="p-2 border" rowSpan={2}>Event Info</th>
            <th className="p-2 border" rowSpan={2}>Type</th>
            <th className="p-2 border" rowSpan={2}>Dates</th>
            <th className="p-2 border" rowSpan={2}>Active</th>
            <th className="p-2 border" rowSpan={2}>Edit/View</th>
            <th className="p-2 border" colSpan={2}>Delete Actions</th>
            <th className="p-2 border" rowSpan={2}>Media</th>
            <th className="p-2 border" rowSpan={2}>Upload</th>
            <th className="p-2 border" rowSpan={2}>Calendar</th>
            <th className="p-2 border" rowSpan={2}>Tickets</th>
            <th className="p-2 border" rowSpan={2}>Competitions</th>
          </tr>
          <tr className="bg-blue-50 font-bold border-b border-blue-200">
            <th className="p-2 border text-xs font-bold text-center">Deactivate</th>
            <th className="p-2 border text-xs font-bold text-center">Hard Delete</th>
          </tr>
        </thead>
        <tbody>
          {events.map(event => {
            const isActive = !!event.isActive;
            const rowBg = isActive ? 'bg-green-50 hover:bg-green-100' : 'bg-red-50 hover:bg-red-100';
            const calendarEvent = getCalendarEventForEvent(event.id);
            return (
              <tr
                key={event.id}
                className={`${rowBg} transition-colors duration-150 border-b border-gray-300`}
                style={{ position: 'relative' }}
              >
                <td
                  className="p-2 border font-medium align-middle"
                  onMouseEnter={e => {
                    if (showDetailsOnHover) {
                      setTooltipEvent(event);
                      setTooltipAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
                    }
                  }}
                >
                  <div className="text-xs text-gray-500" style={boldEventIdLabel ? { fontWeight: 700 } : {}}>
                    {boldEventIdLabel ? <b>Event ID:</b> : 'Event ID:'} {event.id}
                  </div>
                  {/* Parent/Child Event Indicator */}
                  {event.parentEventId == null ? (
                    <div className="mt-1 mb-1">
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-purple-100 text-purple-800 text-xs font-bold rounded border border-purple-300">
                        <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        Parent Event
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 mb-1">
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-bold rounded border border-blue-300">
                        <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                        </svg>
                        Child Event
                      </span>
                      <div className="text-xs text-gray-600 mt-1">
                        Parent ID: {event.parentEventId}
                      </div>
                    </div>
                  )}
                  <div><span className="font-bold">Title:</span> {event.title}</div>
                  <div className="mt-2">
                    <AdminLabeledIconButton
                      label="Copy event"
                      intent="copy"
                      size="sm"
                      href={`/admin/events/new?copyFrom=${event.id}`}
                    />
                  </div>
                </td>
                <td
                  className="p-2 border align-middle"
                  onMouseEnter={e => {
                    if (showDetailsOnHover) {
                      setTooltipEvent(event);
                      setTooltipAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
                    }
                  }}
                >
                  {getEventTypeName(event) || <span className="text-gray-400 italic">Unknown</span>}
                </td>
                <td
                  className="p-2 border align-middle w-32"
                  onMouseEnter={e => {
                    if (showDetailsOnHover) {
                      setTooltipEvent(event);
                      setTooltipAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
                    }
                  }}
                >
                  <>
                    <div className="text-xs">
                      <span className="font-semibold">{formatShortDate(event.startDate)}</span>
                      <div className="text-gray-600">{event.startTime}</div>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">to</div>
                    <div className="text-xs">
                      <span className="font-semibold">{formatShortDate(event.endDate)}</span>
                      <div className="text-gray-600">{event.endTime}</div>
                    </div>
                  </>
                </td>
                <td className="p-2 border text-center align-middle">
                  <div className="flex flex-col gap-2 items-center">
                    <span className={`px-2 py-1 rounded text-xs font-bold ${isActive ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
                      {isActive ? 'Yes' : 'No'}
                    </span>
                    {!isActive && onActivate && (
                      <button
                        className="relative inline-flex items-center justify-center px-3 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded border-2 border-green-800 shadow-lg transition-all transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                        style={{
                          boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2), 0 2px 4px rgba(0,0,0,0.3)',
                          borderStyle: 'outset',
                        }}
                        onClick={() => onActivate(event)}
                        disabled={isActive}
                        title={isActive ? "Event is already active" : "Activate event"}
                      >
                        <div className="flex items-center gap-1.5">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>Activate</span>
                        </div>
                      </button>
                    )}
                  </div>
                </td>
                <td className="p-2 border text-center align-middle">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <AdminLabeledIconButton
                      label="View"
                      intent="view"
                      size="sm"
                      href={`/admin/events/${event.id}`}
                    />
                    <AdminLabeledIconButton
                      label="Edit"
                      intent="edit"
                      size="sm"
                      href={`/admin/events/${event.id}/edit`}
                      onClick={() => onEdit?.(event)}
                    />
                  </div>
                </td>
                {/* Deactivate Button Cell */}
                <td className="p-2 border text-center align-middle">
                  <AdminLabeledIconButton
                    label="Deactivate"
                    intent="deactivate"
                    size="sm"
                    onClick={() => onCancel(event)}
                    disabled={!isActive}
                  />
                </td>
                {/* Hard Delete Button Cell */}
                <td className="p-2 border text-center align-middle">
                  {onHardDelete ? (
                    <AdminLabeledIconButton
                      label="Hard delete"
                      intent="delete"
                      size="sm"
                      onClick={() => onHardDelete(event)}
                    />
                  ) : (
                    <span className="text-gray-400 text-xs">—</span>
                  )}
                </td>
                <td className="p-2 border text-center align-middle">
                  <AdminLabeledIconButton
                    label="List media"
                    intent="view"
                    size="sm"
                    href={`/admin/events/${event.id}/media/list`}
                    icon={
                      <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    }
                  />
                </td>
                <td className="p-2 border text-center align-middle">
                  <AdminLabeledIconButton
                    label="Upload media"
                    intent="upload"
                    size="sm"
                    href={`/admin/events/${event.id}/media`}
                  />
                </td>
                <td className="p-2 border text-center align-middle">
                  {(() => {
                    let calendarLink = '';
                    if (calendarEvent && calendarEvent.calendarLink) {
                      calendarLink = calendarEvent.calendarLink;
                    } else {
                      const start = toGoogleCalendarDate(event.startDate, event.startTime);
                      const end = toGoogleCalendarDate(event.endDate, event.endTime);
                      const text = encodeURIComponent(event.title);
                      const details = encodeURIComponent(event.description || '');
                      const location = encodeURIComponent(event.location || '');
                      calendarLink = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${start}/${end}&details=${details}&location=${location}`;
                    }
                    return (
                      <AdminLabeledIconButton
                        label="View calendar"
                        intent="orange"
                        size="sm"
                        icon={
                          <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        }
                        onClick={() => window.open(calendarLink, '_blank', 'noopener,noreferrer')}
                      />
                    );
                  })()}
                </td>
                <td className="p-2 border text-center align-middle">
                  {event.admissionType?.toLowerCase() === 'ticketed' ? (
                    <div className="flex flex-col items-center gap-2">
                      <AdminLabeledIconButton
                        label="Ticket types"
                        intent="teal"
                        size="sm"
                        href={`/admin/events/${event.id}/ticket-types/list`}
                        icon={
                          <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4v-3a2 2 0 00-2-2H5z" />
                          </svg>
                        }
                      />
                      <AdminLabeledIconButton
                        label="Tickets sold"
                        intent="cyan"
                        size="sm"
                        href={`/admin/events/${event.id}/tickets/list`}
                        icon={
                          <svg className="w-5 h-5 text-cyan-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                          </svg>
                        }
                      />
                      {isManualPaymentEvent(event) && event.id != null && (
                        <AdminLabeledIconButton
                          label="Manual pay"
                          intent="teal"
                          size="sm"
                          href={manualPaymentMethodsPath(event.id)}
                          icon={
                            <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                            </svg>
                          }
                        />
                      )}
                    </div>
                  ) : (
                    <span className="text-gray-400 text-xs">—</span>
                  )}
                </td>
                {/* Competitions Button Cell */}
                <td className="p-2 border text-center align-middle">
                  <AdminLabeledIconButton
                    label="Competitions"
                    intent="indigo"
                    size="sm"
                    href={`/events/${event.id}/competitions`}
                    icon={
                      <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 21h8M12 17v4M7 4h10v4a5 5 0 01-10 0V4zM7 4H5a2 2 0 00-2 2 3 3 0 003 3M17 4h2a2 2 0 012 2 3 3 0 01-3 3" />
                      </svg>
                    }
                  />
                </td>

                {showDetailsOnHover && hoveredEventId === event.id && (
                  <td
                    colSpan={8}
                    style={{ position: 'absolute', left: 10, top: '50%', zIndex: 10, width: '100%' }}
                  >
                    <div className="bg-white border rounded shadow-lg p-6 text-xs w-max max-w-2xl mx-auto mt-2 relative max-h-96 overflow-auto">
                      <button
                        className="absolute top-2 right-2 text-gray-400 hover:text-red-500 text-lg font-bold focus:outline-none"
                        onClick={() => setHoveredEventId(null)}
                        aria-label="Close tooltip"
                      >
                        &times;
                      </button>
                      <table className="w-full text-sm border border-gray-300">
                        <tbody>
                          {Object.entries(event).map(([key, value]) => {
                            let displayValue: string | number = '';
                            if ((key === 'createdBy' || key === 'eventType') && value && typeof value === 'object' && 'id' in value) {
                              displayValue = value.id;
                            } else if (typeof value === 'object' && value !== null) {
                              displayValue = JSON.stringify(value);
                            } else {
                              displayValue = String(value);
                            }
                            return (
                              <tr key={key} className="border-b border-gray-200">
                                <td className="font-bold pr-4 border-r border-gray-200 align-top">{key}:</td>
                                <td className="align-top break-all">{displayValue}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
        </div>
        </>
      ) : (
        <div className="text-center py-8 text-gray-500">
          <p className="text-lg font-medium mb-2">No events found</p>
          <p className="text-sm">No events match your current search criteria.</p>
        </div>
      )}

      {/* Pagination Controls - Always visible, matching admin page style */}
      <div className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
          {/* Previous Button */}
          <button
            onClick={onPrevPage}
            disabled={isPrevDisabled}
            className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
            title="Previous Page"
            aria-label="Previous Page"
            type="button"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Previous</span>
          </button>

          {/* Page Info */}
          <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
            <span className="text-sm font-bold text-blue-700">
              Page <span className="text-blue-600">{displayPage}</span> of <span className="text-blue-600">{totalPages}</span>
            </span>
          </div>

          {/* Next Button */}
          <button
            onClick={onNextPage}
            disabled={isNextDisabled}
            className="px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md w-full sm:w-auto min-h-11"
            title="Next Page"
            aria-label="Next Page"
            type="button"
          >
            <span>Next</span>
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
                Showing <span className="font-bold text-blue-600">{startItem}</span> to <span className="font-bold text-blue-600">{endItem}</span> of <span className="font-bold text-blue-600">{totalCount}</span> events
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-orange-700">No events found</span>
              <span className="text-sm text-orange-600">[No events match your criteria]</span>
            </div>
          )}
        </div>
      </div>

      {tooltipEvent && (
        <EventDetailsTooltip event={tooltipEvent} anchorRect={tooltipAnchor} onClose={handleTooltipClose} />
      )}
    </>
  );
}