"use client";
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminPageShell from '@/components/admin/AdminPageShell';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import React, { useRef, useState, useEffect, useCallback, useTransition } from "react";
import { EventMediaDTO, EventDetailsDTO } from "@/types";
import { FaUsers, FaPhotoVideo, FaCalendarAlt, FaTimes, FaTicketAlt, FaTags, FaHome } from 'react-icons/fa';
import { deleteMediaServer, editMediaServer, fetchMediaFilteredServer } from '../ApiServerActions';
import { fetchEventDetailsServer } from '@/app/admin/ApiServerActions';
import { createPortal } from "react-dom";
import Link from 'next/link';
import { useRouter, useParams } from "next/navigation";
import { Modal } from "@/components/Modal";
import { MediaPreviewButton, toMediaPreviewItem } from '@/components/admin/MediaPreview';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminImagePreviewCard from '@/components/admin/AdminImagePreviewCard';
import AdminTenantFilterField from '@/app/admin/AdminTenantFilterField';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import { formatInTimeZone } from 'date-fns-tz';

// Helper function for timezone-aware date formatting
function formatDateInTimezone(dateString: string, timezone: string = 'America/New_York'): string {
  if (!dateString) return 'N/A';
  try {
    return formatInTimeZone(dateString, timezone, 'EEEE, MMMM d, yyyy');
  } catch {
    // Fallback to simple date formatting if timezone parsing fails
    return new Date(dateString).toLocaleDateString();
  }
}

// Tooltip component with improved functionality
function MediaDetailsTooltip({ media, anchorRect, onClose, onTooltipMouseEnter, onTooltipMouseLeave, tooltipType, serialNumber }: {
  media: EventMediaDTO | null,
  anchorRect: DOMRect | null,
  onClose: () => void,
  onTooltipMouseEnter: () => void,
  onTooltipMouseLeave: () => void,
  tooltipType: 'officialDocs' | 'uploadedMedia' | null,
  serialNumber?: number
}) {
  if (!media || !anchorRect) return null;
  const entries = Object.entries(media).filter(([key]) => key !== 'fileUrl' && key !== 'preSignedUrl');
  const tooltipWidth = 600; // Increased width
  const thWidth = 200; // Increased column width
  const spacing = 16; // Increased spacing

  // Mobile responsive positioning
  const isMobile = window.innerWidth <= 768;
  let top = anchorRect.top;
  let left = anchorRect.right + spacing;

  // Mobile positioning - center the tooltip
  if (isMobile) {
    left = Math.max(spacing, (window.innerWidth - tooltipWidth) / 2);
    top = Math.max(spacing, anchorRect.top - 50);
  } else {
    // Desktop positioning - to the right of the anchor
    if (left + tooltipWidth > window.innerWidth) {
      left = anchorRect.left - tooltipWidth - spacing;
    }
  }

  // Clamp position to stay within the viewport
  const estimatedHeight = 400; // Increased height
  if (top + estimatedHeight > window.innerHeight) {
    top = window.innerHeight - estimatedHeight - spacing;
  }
  if (top < spacing) {
    top = spacing;
  }
  if (left < spacing) {
    left = spacing;
  }
  if (left + tooltipWidth > window.innerWidth) {
    left = window.innerWidth - tooltipWidth - spacing;
  }

  const style: React.CSSProperties = {
    position: 'fixed',
    top,
    left,
    zIndex: 9999,
    width: isMobile ? Math.min(tooltipWidth, window.innerWidth - 32) : tooltipWidth,
    maxWidth: isMobile ? '90vw' : 600,
    maxHeight: isMobile ? '70vh' : 500, // Increased height
    overflowY: 'auto',
    pointerEvents: 'auto',
    background: '#fff',
    borderWidth: 2,
    borderStyle: 'solid',
    borderColor: '#3b82f6', // Blue border for better visibility
    borderRadius: 16,
    boxShadow: '0 8px 32px rgba(0,0,0,0.2)', // Enhanced shadow
    fontSize: 16, // Increased font size
    padding: 20, // Increased padding
    paddingBottom: 20,
  };

  return createPortal(
    <div
      className="admin-tooltip"
      style={style}
      tabIndex={-1}
      onMouseEnter={onTooltipMouseEnter}
      onMouseLeave={onTooltipMouseLeave}
    >
      {/* Header with close button and hint */}
      <div className="sticky top-0 right-0 z-10 bg-white flex justify-between items-center mb-4 pb-2 border-b border-gray-200">
        <div className="flex items-center gap-3">
          {serialNumber && (
            <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-bold">
              #{serialNumber}
            </div>
          )}
          <span className="text-sm text-gray-600 font-medium">
            Click the × button to close this dialog
          </span>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 text-2xl bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all"
          aria-label="Close tooltip"
        >
          <FaTimes />
        </button>
      </div>

      <table className="admin-tooltip-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {entries.map(([key, value]) => (
            <tr key={key} className="border-b border-gray-100">
              <th style={{
                textAlign: 'left',
                width: thWidth,
                minWidth: thWidth,
                maxWidth: thWidth,
                fontWeight: 600,
                wordBreak: 'break-word',
                whiteSpace: 'normal',
                boxSizing: 'border-box',
                padding: '12px 16px 12px 0',
                fontSize: '14px',
                color: '#374151'
              }}>
                {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
              </th>
              <td style={{
                textAlign: 'left',
                width: 'auto',
                padding: '12px 0',
                fontSize: '14px',
                color: '#6b7280'
              }}>
                {typeof value === 'boolean' ? (
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${value ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                    {value ? 'Yes' : 'No'}
                  </span>
                ) : value instanceof Date ? value.toLocaleString() :
                  (key.toLowerCase().includes('date') || key.toLowerCase().includes('at')) && value ? formatDateInTimezone(value, 'America/New_York') :
                    value === null || value === undefined || value === '' ? <span className="text-gray-400 italic">(empty)</span> : String(value)
                }
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>,
    document.body
  );
}

function EventDetailsTable({ event }: { event: EventDetailsDTO | null }) {
  if (!event) {
    return null;
  }

  const details = [
    { label: 'Event ID', value: event.id },
    { label: 'Title', value: event.title },
    { label: 'Start Date', value: formatDateInTimezone(event.startDate, event.timezone) },
    { label: 'End Date', value: formatDateInTimezone(event.endDate, event.timezone) },
    { label: 'Start Time', value: event.startTime || 'N/A' },
    { label: 'End Time', value: event.endTime || 'N/A' },
    { label: 'Description', value: event.description },
  ];

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-8">
      <div className="overflow-hidden border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <tbody className="bg-white divide-y divide-gray-200">
            {details.map((detail, index) => (
              <tr key={index} className="bg-blue-50 odd:bg-blue-100">
                <td className="px-6 py-3 w-1/4 text-sm font-semibold text-gray-800">{detail.label}</td>
                <td className="px-6 py-3 text-sm text-gray-600">{detail.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface EditMediaModalProps {
  media: EventMediaDTO;
  onClose: () => void;
  onSave: (updated: Partial<EventMediaDTO>) => void;
  loading: boolean;
}

type MediaCheckboxName = 'isPublic' | 'eventFlyer' | 'isAgendaFlyer' | 'isEventManagementOfficialDocument' | 'isHeroImage' | 'isActiveHeroImage' | 'isFeaturedVideo' | 'isHomePageHeroImage' | 'isFeaturedEventImage' | 'isLiveEventImage';

function EditMediaModal({ media, onClose, onSave, loading }: EditMediaModalProps) {
  const [form, setForm] = useState<Partial<EventMediaDTO>>(() => ({
    id: media.id,
    tenantId: media.tenantId,
    title: media.title || '',
    description: media.description || '',
    eventMediaType: media.eventMediaType || '',
    storageType: media.storageType || '',
    fileUrl: media.fileUrl || '',
    contentType: media.contentType,
    fileSize: media.fileSize,
    isPublic: Boolean(media.isPublic),
    eventFlyer: Boolean(media.eventFlyer),
    isAgendaFlyer: Boolean(media.isAgendaFlyer),
    isEventManagementOfficialDocument: Boolean(media.isEventManagementOfficialDocument),
    preSignedUrl: media.preSignedUrl || '',
    preSignedUrlExpiresAt: media.preSignedUrlExpiresAt,
    altText: media.altText || '',
    displayOrder: media.displayOrder,
    downloadCount: media.downloadCount,
    isFeaturedVideo: Boolean(media.isFeaturedVideo),
    featuredVideoUrl: media.featuredVideoUrl || '',
    isHeroImage: Boolean(media.isHeroImage),
    isActiveHeroImage: Boolean(media.isActiveHeroImage),
    isHomePageHeroImage: Boolean(media.isHomePageHeroImage),
    isFeaturedEventImage: Boolean(media.isFeaturedEventImage),
    isLiveEventImage: Boolean(media.isLiveEventImage),
    eventId: media.eventId,
    uploadedById: media.uploadedById,
    createdAt: media.createdAt,
    updatedAt: media.updatedAt,
    startDisplayingFromDate: media.startDisplayingFromDate ?
      (typeof media.startDisplayingFromDate === 'string' ?
        media.startDisplayingFromDate :
        new Date(media.startDisplayingFromDate).toISOString().split('T')[0]) : '',
  }));

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (loading) return;

    try {
      const payload = {
        ...form,
        updatedAt: new Date().toISOString(),
        ...Object.fromEntries(
          Object.entries(form)
            .filter(([_, v]) => v !== undefined && v !== null && v !== '')
            .map(([k, v]) => [
              k,
              k === 'startDisplayingFromDate' && (v === '' || v === 'null') ? null :
                k === 'startDisplayingFromDate' && v ? new Date(v as string).toISOString().split('T')[0] :
                  typeof v === 'boolean' ? Boolean(v) : v
            ])
        ),
      };
      await onSave(payload);
    } catch (error) {
      console.error('Error in form submission:', error);
    }
  }, [form, onSave, loading]);

  const handleCheckboxChange = useCallback((name: MediaCheckboxName) => {
    setForm(prev => {
      const newValue = !prev[name];
      let updates: Partial<EventMediaDTO> = { [name]: newValue };

      if (name === 'isHeroImage' && !newValue) {
        updates.isActiveHeroImage = false;
      }
      if (name === 'isActiveHeroImage' && newValue) {
        updates.isHeroImage = true;
      }
      if (name === 'isEventManagementOfficialDocument' && newValue) {
        updates.eventFlyer = false;
        updates.isAgendaFlyer = false;
      }
      if (name === 'eventFlyer' && newValue) {
        updates.isEventManagementOfficialDocument = false;
        updates.isAgendaFlyer = false;
      }
      if (name === 'isAgendaFlyer' && newValue) {
        updates.isEventManagementOfficialDocument = false;
        updates.eventFlyer = false;
      }
      if (name === 'isFeaturedVideo' && !newValue) {
        updates.featuredVideoUrl = '';
      }
      return { ...prev, ...updates };
    });
  }, []);

  return (
    <Modal open={true} onClose={onClose} title="Edit Media">
      <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700" htmlFor="title">
              Title
            </label>
            <input
              id="title"
              type="text"
              value={form.title || ''}
              onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700" htmlFor="description">
              Description
            </label>
            <textarea
              id="description"
              value={form.description || ''}
              onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
              rows={3}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700" htmlFor="altText">
              Alt Text
            </label>
            <input
              id="altText"
              type="text"
              value={form.altText || ''}
              onChange={(e) => setForm(prev => ({ ...prev, altText: e.target.value }))}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700" htmlFor="startDisplayingFromDate">
              Start Displaying From Date
            </label>
            <input
              id="startDisplayingFromDate"
              type="date"
              value={form.startDisplayingFromDate || ''}
              onChange={(e) => setForm(prev => ({ ...prev, startDisplayingFromDate: e.target.value }))}
              className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
            />
            <p className="mt-1 text-sm text-gray-500">
              Leave empty to display immediately, or set a future date to schedule when this media should start being displayed.
            </p>
          </div>

          {form.isFeaturedVideo && (
            <div>
              <label className="block text-sm font-medium text-gray-700" htmlFor="featuredVideoUrl">
                Featured Video URL
              </label>
              <input
                id="featuredVideoUrl"
                type="text"
                value={form.featuredVideoUrl || ''}
                onChange={(e) => setForm(prev => ({ ...prev, featuredVideoUrl: e.target.value }))}
                className="mt-1 block w-full border border-gray-400 rounded-xl focus:border-blue-500 focus:ring-blue-500 px-4 py-3 text-base"
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
          )}

          <div className="border border-gray-200 rounded-lg p-6">
            <label className="block text-sm font-medium text-gray-700">
              Media Properties
            </label>
            <div className="custom-grid-table mt-4 p-4" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
              {[
                { name: 'isPublic' as const, label: 'Public' },
                { name: 'eventFlyer' as const, label: 'Event Flyer' },
                { name: 'isAgendaFlyer' as const, label: 'Agenda Flyer' },
                { name: 'isEventManagementOfficialDocument' as const, label: 'Official Doc' },
                { name: 'isHeroImage' as const, label: 'Hero Image' },
                { name: 'isActiveHeroImage' as const, label: 'Active Hero' },
                { name: 'isFeaturedVideo' as const, label: 'Featured Video' },
                { name: 'isHomePageHeroImage' as const, label: 'Home Page Hero' },
                { name: 'isFeaturedEventImage' as const, label: 'Featured Event Image' },
                { name: 'isLiveEventImage' as const, label: 'Live Event Image' },
              ].map(({ name, label }) => (
                <label key={name} className="flex flex-col items-center">
                  <span className="relative flex items-center justify-center">
                    <input
                      type="checkbox"
                      className="custom-checkbox"
                      checked={Boolean(form[name])}
                      onChange={() => handleCheckboxChange(name)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <span className="custom-checkbox-tick">
                      {Boolean(form[name]) && (
                        <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                        </svg>
                      )}
                    </span>
                  </span>
                  <span className="mt-2 text-xs text-center select-none break-words max-w-[6rem]">{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-row gap-3 sm:gap-4 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-100 hover:bg-blue-200 flex items-center justify-center transition-all duration-300 hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            disabled={loading}
            title="Cancel"
            aria-label="Cancel"
          >
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <button
            type="button"
            onClick={(e) => handleSubmit(e)}
            className="flex-1 flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            disabled={loading}
            title={loading ? 'Saving...' : 'Save Changes'}
            aria-label={loading ? 'Saving...' : 'Save Changes'}
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
              {loading ? (
                <svg className="animate-spin w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
            <span className="font-semibold text-green-700">{loading ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function EventMediaListPage() {
  const router = useRouter();
  const params = useParams();
  const eventId = params ? (params.id as string) : null;
  const tenantId = useAdminTenantId();

  const [media, setMedia] = useState<EventMediaDTO[]>([]);
  const [eventDetails, setEventDetails] = useState<EventDetailsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editMedia, setEditMedia] = useState<EventMediaDTO | null>(null);
  const [deletingMedia, setDeletingMedia] = useState<EventMediaDTO | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [page, setPage] = useState(0);
  const [pageSize] = useState(12);
  const [totalCount, setTotalCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<'all' | 'title'>('all');
  const [eventFlyerOnly, setEventFlyerOnly] = useState(false);
  const [isFeaturedVideo, setIsFeaturedVideo] = useState<boolean | undefined>(undefined);
  const [isHeroImage, setIsHeroImage] = useState<boolean | undefined>(undefined);
  const [isActiveHeroImage, setIsActiveHeroImage] = useState<boolean | undefined>(undefined);
  const [isHomePageHeroImage, setIsHomePageHeroImage] = useState<boolean | undefined>(undefined);
  const [isFeaturedEventImage, setIsFeaturedEventImage] = useState<boolean | undefined>(undefined);
  const [isLiveEventImage, setIsLiveEventImage] = useState<boolean | undefined>(undefined);
  const [serialNumberInput, setSerialNumberInput] = useState('');
  const totalPages = Math.ceil(totalCount / pageSize);

  const [activeTooltip, setActiveTooltip] = useState<{ media: EventMediaDTO, type: 'officialDocs' | 'uploadedMedia', serialNumber: number } | null>(null);
  const [tooltipAnchorRect, setTooltipAnchorRect] = useState<DOMRect | null>(null);
  const [isTooltipHovered, setIsTooltipHovered] = useState(false);
  const [isCellHovered, setIsCellHovered] = useState(false);
  const [isTooltipClosed, setIsTooltipClosed] = useState(false);
  const tooltipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mediaGridRef = useRef<HTMLDivElement>(null);
  const pageTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      async function fetchData() {
        if (!eventId) return;
        setLoading(true);
        try {
          const details = await fetchEventDetailsServer(parseInt(eventId, 10));
          setEventDetails(details);

          const mediaResponse = await fetchMediaFilteredServer(
            eventId,
            page,
            pageSize,
            searchTerm,
            eventFlyerOnly,
            {
              isFeaturedVideo,
              isHeroImage,
              isActiveHeroImage,
              isHomePageHeroImage,
              isFeaturedEventImage,
              isLiveEventImage,
            },
            tenantId,
            searchField
          );
          setMedia(mediaResponse.data);
          setTotalCount(mediaResponse.totalCount);

        } catch (err: any) {
          setError(err.message || 'Failed to fetch data.');
          console.error(err);
        } finally {
          setLoading(false);
        }
      }
      fetchData();
    }, 500); // Debounce search
    return () => clearTimeout(timer);
  }, [eventId, page, pageSize, searchTerm, searchField, eventFlyerOnly, isFeaturedVideo, isHeroImage, isActiveHeroImage, isHomePageHeroImage, isFeaturedEventImage, isLiveEventImage, tenantId]);

  function handleCellMouseEnter(media: EventMediaDTO, e: React.MouseEvent<HTMLTableCellElement>, type: 'officialDocs' | 'uploadedMedia', serialNumber: number) {
    // Don't show tooltip if it was recently closed
    if (isTooltipClosed) return;

    if (tooltipTimeoutRef.current) clearTimeout(tooltipTimeoutRef.current);
    setIsCellHovered(true);
    setTooltipAnchorRect(e.currentTarget.getBoundingClientRect());
    setActiveTooltip({ media, type, serialNumber });
  }

  function handleCellMouseLeave() {
    setIsCellHovered(false);
    // Don't auto-close tooltip - only close on button click
  }

  function handleTooltipMouseEnter() {
    setIsTooltipHovered(true);
  }

  function handleTooltipMouseLeave() {
    setIsTooltipHovered(false);
    // Don't auto-close tooltip - only close on button click
  }

  function handleCloseTooltip() {
    setActiveTooltip(null);
    setTooltipAnchorRect(null);
    setIsTooltipHovered(false);
    setIsCellHovered(false);
    setIsTooltipClosed(true);

    // Scroll to the top of the page to move away from the tooltip area
    if (pageTopRef.current) {
      pageTopRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
        inline: 'nearest'
      });
    } else {
      // Fallback: scroll to top of window
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }

    // Reset the closed state after a delay to allow tooltips again
    setTimeout(() => {
      setIsTooltipClosed(false);
    }, 1500); // 1.5 second delay before allowing tooltips again
  }

  const handleScrollToSerialNumber = () => {
    const serialNumber = parseInt(serialNumberInput, 10);
    if (isNaN(serialNumber) || serialNumber < 1) {
      alert('Please enter a valid serial number (1 or greater)');
      return;
    }

    // Calculate which page the serial number is on
    const targetPage = Math.floor((serialNumber - 1) / pageSize);

    if (targetPage !== page) {
      // If the serial number is on a different page, navigate to that page first
      setPage(targetPage);
      // Wait for the page to load, then scroll to the specific item
      setTimeout(() => {
        scrollToSerialNumberOnPage(serialNumber);
      }, 500);
    } else {
      // If on the same page, scroll directly to the item
      scrollToSerialNumberOnPage(serialNumber);
    }
  }

  const scrollToSerialNumberOnPage = (serialNumber: number) => {
    // Find the element with the specific serial number
    const targetElement = document.querySelector(`[data-serial-number="${serialNumber}"]`);
    if (targetElement) {
      targetElement.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest'
      });
      // Highlight the element briefly
      targetElement.classList.add('ring-4', 'ring-blue-500', 'ring-opacity-50');
      setTimeout(() => {
        targetElement.classList.remove('ring-4', 'ring-blue-500', 'ring-opacity-50');
      }, 3000);
    } else {
      alert(`Serial number #${serialNumber} not found on the current page. Please check the number and try again.`);
    }
  }

  const handleEditClick = (media: EventMediaDTO) => {
    setEditMedia(media);
    setIsEditModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsEditModalOpen(false);
    setEditMedia(null);
  };

  const handleSave = async (updated: Partial<EventMediaDTO>) => {
    if (!editMedia || !editMedia.id) return;
    setEditLoading(true);
    try {
      const result = await editMediaServer(editMedia.id, updated);
      const clearHome = Boolean(result?.isHomePageHeroImage ?? updated.isHomePageHeroImage);
      const clearHero = Boolean(result?.isHeroImage ?? updated.isHeroImage);
      setMedia(prev =>
        prev.map((m) => {
          if (m.id === editMedia.id) return { ...m, ...result };
          const next = { ...m };
          if (clearHome) next.isHomePageHeroImage = false;
          if (clearHero) {
            next.isHeroImage = false;
            next.isActiveHeroImage = false;
          }
          return next;
        })
      );
      handleCloseModal();
    } catch (error: any) {
      console.error('Failed to save media:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = (media: EventMediaDTO) => {
    setDeletingMedia(media);
  };

  const confirmDelete = async () => {
    if (!deletingMedia) return;
    startTransition(async () => {
      try {
        await deleteMediaServer(deletingMedia.id!);
        setMedia(prev => prev.filter(m => m.id !== deletingMedia.id));
        setDeletingMedia(null);
      } catch (error: any) {
        alert(`Failed to delete media: ${error.message}`);
        setDeletingMedia(null);
      }
    });
  };

  const sortedMedia = media.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());

  const mediaPreviewGallery = sortedMedia.map(toMediaPreviewItem);

  if (error) {
    return <div className="text-red-500 text-center p-8">{error}</div>;
  }

  const handleNextPage = () => {
    if (page < totalPages - 1) {
      setPage(page + 1);
    }
  };

  const handlePrevPage = () => {
    if (page > 0) {
      setPage(page - 1);
    }
  };

  const startItem = page * pageSize + 1;
  const endItem = Math.min((page + 1) * pageSize, totalCount);

  return (
    <AdminPageShell maxWidth="none"><div ref={pageTopRef} className="w-full">
      <AdminRecordTenantLabel tenantId={eventDetails?.tenantId} />
      <AdminBreadcrumb
        accent="indigo-violet"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Manage Events', href: '/admin/manage-events', tone: 'sky' },
          { label: eventDetails?.title || `Event #${eventId}`, href: `/admin/events/${eventId}`, tone: 'violet' },
          { label: 'Media Files', tone: 'amber' },
        ]}
      />

      <AdminPageHero
        tone="amber-rose"
        title="Media Files for Event"
        description="Browse, filter, edit metadata, and preview uploaded media and official documents."
        badges={[
          { label: 'Media Library', tone: 'amber', uppercase: true },
          ...(eventDetails?.title ? [{ label: eventDetails.title, tone: 'violet' as const }] : []),
          { label: `${totalCount} total`, tone: 'sky' },
        ]}
        actions={
          <>
            <AdminBackButton href={`/admin/events/${eventId}/edit`} label="Back to Event" />
            <Link
              href={`/admin/events/${eventId}/media`}
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Upload New Media"
              aria-label="Upload New Media"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Upload New Media</span>
            </Link>
          </>
        }
      />

      <EventSectionTiles eventId={eventId || undefined} current="media" showTickets={eventDetails?.admissionType === 'ticketed'} showDiscounts={false} />

      <EventDetailsTable event={eventDetails} />

      <div className="mb-8 bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Search Media</h2>

        <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center flex-wrap">
          {/* Tenant ID filter – combine with other criteria */}
          <AdminTenantFilterField />
          <div>
            <label htmlFor="media-search-field" className="block text-sm font-medium text-gray-700 mb-1">
              Search By
            </label>
            <select
              id="media-search-field"
              value={searchField}
              onChange={(e) => {
                setSearchField(e.target.value as 'all' | 'title');
                setPage(0);
              }}
              className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All fields</option>
              <option value="title">Title</option>
            </select>
          </div>
          <div className="flex-grow min-w-[200px]">
            <label htmlFor="search-input" className="block text-sm font-medium text-gray-700 mb-1">
              {searchField === 'all' ? 'All fields' : 'Title'}
            </label>
            <div className="relative">
              <input
                id="search-input"
                type="text"
                placeholder={searchField === 'all' ? 'Search title or description…' : 'Enter media title to search...'}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(0);
                }}
                className="w-full px-4 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {searchTerm ? (
                <SearchFieldClearButton label="Clear media search" onClear={() => setSearchTerm('')} />
              ) : null}
            </div>
          </div>

          {/* Scroll to serial number */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div>
              <label htmlFor="serial-input" className="block text-sm font-medium text-gray-700 mb-1">
                Go to Serial #
              </label>
              <input
                id="serial-input"
                type="number"
                placeholder="e.g., 5"
                value={serialNumberInput}
                onChange={(e) => setSerialNumberInput(e.target.value)}
                className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="1"
              />
            </div>
            <button
              onClick={handleScrollToSerialNumber}
              className="mt-6 sm:mt-0 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6"
              title="Go to Image"
              aria-label="Go to Image"
              type="button"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Go to Image</span>
            </button>
          </div>

          {/* Boolean field filters */}
          <div className="flex flex-wrap items-center gap-4 mt-4 pl-10">
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  className="custom-checkbox"
                  checked={eventFlyerOnly}
                  onChange={(e) => setEventFlyerOnly(e.target.checked)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="custom-checkbox-tick">
                  {eventFlyerOnly && (
                    <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-sm font-medium text-gray-700 select-none">Event Flyers</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  className="custom-checkbox"
                  checked={isFeaturedVideo === true}
                  onChange={(e) => setIsFeaturedVideo(e.target.checked ? true : undefined)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="custom-checkbox-tick">
                  {isFeaturedVideo === true && (
                    <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-sm font-medium text-gray-700 select-none">Featured Video</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  className="custom-checkbox"
                  checked={isHeroImage === true}
                  onChange={(e) => setIsHeroImage(e.target.checked ? true : undefined)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="custom-checkbox-tick">
                  {isHeroImage === true && (
                    <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-sm font-medium text-gray-700 select-none">Hero Image</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  className="custom-checkbox"
                  checked={isActiveHeroImage === true}
                  onChange={(e) => setIsActiveHeroImage(e.target.checked ? true : undefined)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="custom-checkbox-tick">
                  {isActiveHeroImage === true && (
                    <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-sm font-medium text-gray-700 select-none">Active Hero Image</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  className="custom-checkbox"
                  checked={isHomePageHeroImage === true}
                  onChange={(e) => setIsHomePageHeroImage(e.target.checked ? true : undefined)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="custom-checkbox-tick">
                  {isHomePageHeroImage === true && (
                    <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-sm font-medium text-gray-700 select-none">Home Page Hero Image</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  className="custom-checkbox"
                  checked={isFeaturedEventImage === true}
                  onChange={(e) => setIsFeaturedEventImage(e.target.checked ? true : undefined)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="custom-checkbox-tick">
                  {isFeaturedEventImage === true && (
                    <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-sm font-medium text-gray-700 select-none">Featured Event Image</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  className="custom-checkbox"
                  checked={isLiveEventImage === true}
                  onChange={(e) => setIsLiveEventImage(e.target.checked ? true : undefined)}
                  onClick={(e) => e.stopPropagation()}
                />
                <span className="custom-checkbox-tick">
                  {isLiveEventImage === true && (
                    <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="text-sm font-medium text-gray-700 select-none">Live Event Image</span>
            </label>
          </div>
        </div>
      </div>

      <div className={`mb-4 text-sm border rounded-lg px-4 py-3 ${isTooltipClosed ? 'text-orange-700 bg-orange-50 border-orange-200' : 'text-blue-700 bg-blue-50 border-blue-200'}`}>
        <div className="flex items-center gap-2">
          <span className="font-semibold">{isTooltipClosed ? '⏳' : '💡'} Tip:</span>
          <span>
            {isTooltipClosed
              ? 'Tooltips temporarily disabled. Please wait a moment before hovering over images again.'
              : 'Mouse over an image to see full details. Click the × button to close the tooltip dialog.'
            }
          </span>
        </div>
      </div>

      {loading && <div className="text-center p-8">Loading media...</div>}
      {!loading && sortedMedia.length === 0 && <div className="text-center p-8">No media found for this event.</div>}
      {!loading && sortedMedia.length > 0 && (
        <div ref={mediaGridRef} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {sortedMedia.map((item, index) => {
            const serialNumber = page * pageSize + index + 1;
            return (
              <div key={item.id} data-serial-number={serialNumber}>
                <AdminImagePreviewCard
                  aspect="h48"
                  objectFit="cover"
                  useNextImage={false}
                  title={item.title || 'Untitled'}
                  href={item.fileUrl || undefined}
                  meta={
                    item.description ? (
                      <p className="h-10 overflow-hidden" title={item.description}>
                        {item.description}
                      </p>
                    ) : null
                  }
                  imageContainerProps={{
                    className: 'cursor-pointer',
                    onMouseEnter: (e) =>
                      handleCellMouseEnter(item, e as any, 'uploadedMedia', serialNumber),
                    onMouseLeave: handleCellMouseLeave,
                  }}
                  imageContent={
                    item.fileUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={
                          item.fileUrl.startsWith('http')
                            ? item.fileUrl
                            : `https://placehold.co/600x400?text=${item.title}`
                        }
                        alt={item.altText || item.title || ''}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.onerror = null;
                          target.src = `https://placehold.co/600x400?text=No+Image`;
                        }}
                      />
                    ) : null
                  }
                  imageOverlay={
                    <div className="absolute top-2 left-2 bg-blue-600 text-white px-2 py-1 rounded-full text-sm font-bold z-10 shadow-lg">
                      #{serialNumber}
                    </div>
                  }
                  footer={
                    <div className="flex flex-wrap gap-2 justify-end pt-1">
                      <MediaPreviewButton
                        item={mediaPreviewGallery[index]}
                        gallery={mediaPreviewGallery}
                        onOpen={() => setIsTooltipHovered(false)}
                        variant="action"
                      />
                      <AdminLabeledIconButton
                        label="Edit"
                        intent="edit"
                        size="sm"
                        onClick={() => handleEditClick(item)}
                      />
                      <AdminLabeledIconButton
                        label="Delete"
                        intent="delete"
                        size="sm"
                        onClick={() => handleDelete(item)}
                      />
                    </div>
                  }
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls - Always visible, matching admin page style */}
      <div className="mt-8">
        <div className="flex justify-between items-center gap-2">
          {/* Previous Button */}
          <button
            onClick={handlePrevPage}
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
              Page <span className="text-blue-600">{page + 1}</span> of <span className="text-blue-600">{totalPages}</span>
            </span>
          </div>

          {/* Next Button */}
          <button
            onClick={handleNextPage}
            disabled={page >= totalPages - 1 || loading}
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
                Showing <span className="font-bold text-blue-600">{startItem}</span> to <span className="font-bold text-blue-600">{endItem}</span> of <span className="font-bold text-blue-600">{totalCount}</span> results
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-orange-700">No media found</span>
              <span className="text-sm text-orange-600">[No media match your criteria]</span>
            </div>
          )}
        </div>
      </div>

      {deletingMedia && (
        <Modal open={!!deletingMedia} onClose={() => setDeletingMedia(null)} title="Confirm Deletion">
          <div className="text-center">
            <p className="text-lg">
              Are you sure you want to delete this media item: <strong>{deletingMedia.title}</strong>?
            </p>
            <p className="text-sm text-gray-500 mt-2">This action cannot be undone.</p>
            <div className="mt-6 flex flex-row gap-3 sm:gap-4 justify-center">
              <button
                onClick={() => setDeletingMedia(null)}
                className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                disabled={isPending}
                title="Cancel"
                aria-label="Cancel"
                type="button"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <span className="font-semibold text-blue-700">Cancel</span>
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                disabled={isPending}
                title={isPending ? 'Deleting...' : 'Confirm Delete'}
                aria-label={isPending ? 'Deleting...' : 'Confirm Delete'}
                type="button"
              >
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                  {isPending ? (
                    <svg className="animate-spin w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : (
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  )}
                </div>
                <span className="font-semibold text-red-700">{isPending ? 'Deleting...' : 'Confirm Delete'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {isEditModalOpen && editMedia && (
        <EditMediaModal
          media={editMedia}
          onClose={handleCloseModal}
          onSave={handleSave}
          loading={editLoading}
        />
      )}
      <MediaDetailsTooltip
        media={activeTooltip?.media || null}
        anchorRect={tooltipAnchorRect}
        onClose={handleCloseTooltip}
        onTooltipMouseEnter={handleTooltipMouseEnter}
        onTooltipMouseLeave={handleTooltipMouseLeave}
        tooltipType={activeTooltip?.type || null}
        serialNumber={activeTooltip?.serialNumber}
      />
    </div></AdminPageShell>
  );
}