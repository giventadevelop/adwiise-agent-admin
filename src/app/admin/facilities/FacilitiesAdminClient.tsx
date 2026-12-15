'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import AdminHelpDialog from '@/components/admin/AdminHelpDialog';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminTableActionButtons from '@/components/admin/AdminTableActionButtons';
import SearchFieldClearButton from '@/components/admin/SearchFieldClearButton';
import SuccessDialog from '@/components/SuccessDialog';
import SaveStatusDialog from '@/components/SaveStatusDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  approveFacilityBookingServer,
  createFacilityBookingAsAdminServer,
  denyFacilityBookingServer,
  deleteFacilityRecordServer,
  fetchFacilityAvailabilityServer,
  fetchFacilityListServer,
  fetchFacilityListWithSearchServer,
  fetchFacilityManualPaymentMethodsCheckoutServer,
  fetchFacilityManualPaymentMethodsServer,
  markFacilityDepositReceivedServer,
  patchFacilityBookingServer,
  clearFacilityRentalsHeroImageServer,
  clearFacilitySpaceEmailHeaderImageServer,
  fetchFacilityRentalsHeroServer,
  fetchFacilityAmenityCatalogServer,
  fetchFacilityGalleryAlbumsServer,
  fetchFacilitySpaceByIdServer,
  saveFacilityBlackoutServer,
  saveFacilityRatePlanServer,
  saveFacilitySpaceServer,
  uploadFacilityRentalsHeroImageServer,
  uploadFacilitySpaceEmailHeaderImageServer,
} from './ApiServerActions';
import { useAdminAccess, useAdminTenantId } from '@/app/admin/AdminTenantContext';
import {
  FacilityAvailabilityCalendar,
  facilityConflictMessage,
  findFacilityTimeConflict,
  isoToDatetimeLocalValue,
  type SfFacilityAvailabilityInterval,
} from '@adwiise/site-features/facility-rentals';
import { stageFileIfLarge } from '@/lib/media/directMediaUpload';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import AdminFacilityAvailabilityPanel from './AdminFacilityAvailabilityPanel';
import { SpaceHubPublicLink } from './HubPublicBookingLink';
import { getHubFacilityBookingLinkAction } from '@/lib/site-features/facilityRentalsActions';
import {
  DEFAULT_FACILITY_TIMEZONE,
  FACILITY_TIMEZONE_OPTIONS,
  normalizeFacilityTimezone,
} from '@/lib/facilityTimezones';
import type {
  FacilityAmenityCatalogDTO,
  FacilityBlackoutDTO,
  FacilityBookingDTO,
  FacilityBookingStatus,
  FacilityManualPaymentMethodDTO,
  FacilityPaymentFlowMode,
  FacilityRatePlanDTO,
  FacilitySpaceDTO,
} from '@/types/facility';
import type { GalleryAlbumDTO } from '@/types';
import { IMAGE_MAX_BYTES, IMAGE_MAX_LABEL, IMAGE_TOO_LARGE_MESSAGE } from '@/lib/media/uploadLimits';

type Tab = 'spaces' | 'rates' | 'blackouts' | 'bookings' | 'bookings-list' | 'calendar';

/** Canonical image max (240MB) shared with TenantSettingsServiceImpl / MediaUploadLimits. */
const MAX_FACILITY_HERO_BYTES = IMAGE_MAX_BYTES;

/** Space email/cover header — canonical image max (240MB), same as backend MediaUploadLimits. */
const MAX_SPACE_HEADER_BYTES = IMAGE_MAX_BYTES;

const SPACES_PANEL_SHELL =
  'relative overflow-hidden rounded-2xl border-2 border-teal-400/80 bg-gradient-to-br from-teal-50 via-cyan-50/80 to-indigo-50 p-4 sm:p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_10px_28px_rgba(15,23,42,0.1)]';
const SPACES_PANEL_ACCENT =
  'pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-teal-500 via-cyan-500 to-indigo-500';
const SPACES_FORM_BEVEL =
  'shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-1px_0_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.08)]';

const VALID_TABS: Tab[] = ['spaces', 'bookings', 'bookings-list', 'calendar', 'rates', 'blackouts'];

const BOOKING_STATUS_OPTIONS: FacilityBookingStatus[] = [
  'REQUESTED',
  'APPROVED',
  'DENIED',
  'DEPOSIT_PENDING',
  'CONFIRMED',
  'CANCELLED',
  'COMPLETED',
];

/** Friendly labels for admin status dropdowns (values stay as FacilityBookingStatus). */
const BOOKING_STATUS_LABELS: Record<FacilityBookingStatus, string> = {
  REQUESTED: 'Requested',
  APPROVED: 'Approved',
  DENIED: 'Denied',
  DEPOSIT_PENDING: 'Deposit pending',
  CONFIRMED: 'Deposit received',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Payment received / Completed',
};

function parseTabParam(value: string | null): Tab {
  if (value && VALID_TABS.includes(value as Tab)) return value as Tab;
  return 'spaces';
}

const PAGE_SIZE = 10;

type TabGuide = {
  id: Tab;
  label: string;
  summary: string;
  footer: string;
  helpTitle: string;
  helpSteps: string[];
};

type ActionColor =
  | 'cyan'
  | 'teal'
  | 'blue'
  | 'green'
  | 'orange'
  | 'indigo'
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'fuchsia'
  | 'purple'
  | 'pink'
  | 'lime'
  | 'sky';

const ACTION_COLOR: Record<
  ActionColor,
  { btn: string; iconBg: string; icon: string; text: string; ring: string; activeBtn: string }
> = {
  cyan: {
    btn: 'bg-cyan-100 hover:bg-cyan-200',
    iconBg: 'bg-cyan-200',
    icon: 'text-cyan-600',
    text: 'text-cyan-700',
    ring: 'ring-cyan-300',
    activeBtn: 'bg-cyan-600 text-white',
  },
  teal: {
    btn: 'bg-teal-100 hover:bg-teal-200',
    iconBg: 'bg-teal-200',
    icon: 'text-teal-600',
    text: 'text-teal-700',
    ring: 'ring-teal-300',
    activeBtn: 'bg-teal-600 text-white',
  },
  blue: {
    btn: 'bg-blue-100 hover:bg-blue-200',
    iconBg: 'bg-blue-200',
    icon: 'text-blue-600',
    text: 'text-blue-700',
    ring: 'ring-blue-300',
    activeBtn: 'bg-blue-600 text-white',
  },
  green: {
    btn: 'bg-green-100 hover:bg-green-200',
    iconBg: 'bg-green-200',
    icon: 'text-green-600',
    text: 'text-green-700',
    ring: 'ring-green-300',
    activeBtn: 'bg-green-600 text-white',
  },
  orange: {
    btn: 'bg-orange-100 hover:bg-orange-200',
    iconBg: 'bg-orange-200',
    icon: 'text-orange-600',
    text: 'text-orange-700',
    ring: 'ring-orange-300',
    activeBtn: 'bg-orange-600 text-white',
  },
  indigo: {
    btn: 'bg-indigo-100 hover:bg-indigo-200',
    iconBg: 'bg-indigo-200',
    icon: 'text-indigo-600',
    text: 'text-indigo-700',
    ring: 'ring-indigo-300',
    activeBtn: 'bg-indigo-600 text-white',
  },
  violet: {
    btn: 'bg-violet-100 hover:bg-violet-200',
    iconBg: 'bg-violet-200',
    icon: 'text-violet-600',
    text: 'text-violet-700',
    ring: 'ring-violet-300',
    activeBtn: 'bg-violet-600 text-white',
  },
  emerald: {
    btn: 'bg-emerald-100 hover:bg-emerald-200',
    iconBg: 'bg-emerald-200',
    icon: 'text-emerald-600',
    text: 'text-emerald-700',
    ring: 'ring-emerald-300',
    activeBtn: 'bg-emerald-600 text-white',
  },
  amber: {
    btn: 'bg-amber-100 hover:bg-amber-200',
    iconBg: 'bg-amber-200',
    icon: 'text-amber-600',
    text: 'text-amber-700',
    ring: 'ring-amber-300',
    activeBtn: 'bg-amber-600 text-white',
  },
  rose: {
    btn: 'bg-rose-100 hover:bg-rose-200',
    iconBg: 'bg-rose-200',
    icon: 'text-rose-600',
    text: 'text-rose-700',
    ring: 'ring-rose-300',
    activeBtn: 'bg-rose-600 text-white',
  },
  fuchsia: {
    btn: 'bg-fuchsia-100 hover:bg-fuchsia-200',
    iconBg: 'bg-fuchsia-200',
    icon: 'text-fuchsia-600',
    text: 'text-fuchsia-700',
    ring: 'ring-fuchsia-300',
    activeBtn: 'bg-fuchsia-600 text-white',
  },
  purple: {
    btn: 'bg-purple-100 hover:bg-purple-200',
    iconBg: 'bg-purple-200',
    icon: 'text-purple-600',
    text: 'text-purple-700',
    ring: 'ring-purple-300',
    activeBtn: 'bg-purple-600 text-white',
  },
  pink: {
    btn: 'bg-pink-100 hover:bg-pink-200',
    iconBg: 'bg-pink-200',
    icon: 'text-pink-600',
    text: 'text-pink-700',
    ring: 'ring-pink-300',
    activeBtn: 'bg-pink-600 text-white',
  },
  lime: {
    btn: 'bg-lime-100 hover:bg-lime-200',
    iconBg: 'bg-lime-200',
    icon: 'text-lime-600',
    text: 'text-lime-700',
    ring: 'ring-lime-300',
    activeBtn: 'bg-lime-600 text-white',
  },
  sky: {
    btn: 'bg-sky-100 hover:bg-sky-200',
    iconBg: 'bg-sky-200',
    icon: 'text-sky-600',
    text: 'text-sky-700',
    ring: 'ring-sky-300',
    activeBtn: 'bg-sky-600 text-white',
  },
};

/** Distinct tab colors — never gray */
const TAB_COLOR: Record<Tab, ActionColor> = {
  bookings: 'violet',
  'bookings-list': 'rose',
  calendar: 'teal',
  spaces: 'sky',
  rates: 'emerald',
  blackouts: 'amber',
};

function IconSvg({
  path,
  className = 'w-7 h-7',
}: {
  path: string | readonly string[];
  className?: string;
}) {
  const paths = Array.isArray(path) ? path : [path];
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      {paths.map((d) => (
        <path key={d} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
      ))}
    </svg>
  );
}

  const ICONS = {
  inbox:
    'M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4',
  building: [
    'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  ],
  currency: [
    'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  ],
  ban: 'M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636',
  refresh:
    'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  save: 'M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4',
  update:
    'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
  cancel: 'M6 18L18 6M6 6l12 12',
  search: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  clear: [
    'M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z',
  ],
  check: 'M5 13l4 4L19 7',
  x: 'M6 18L18 6M6 6l12 12',
  calendar: [
    'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  ],
  plus: 'M12 4v16m8-8H4',
  /** Clipboard / list — Bookings list tab */
  list: [
    'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
  ],
} as const;

const TAB_ICON_PATH: Record<Tab, string | readonly string[]> = {
  bookings: ICONS.inbox,
  'bookings-list': ICONS.list,
  calendar: ICONS.calendar,
  spaces: ICONS.building,
  rates: ICONS.currency,
  blackouts: ICONS.ban,
};

function FacilityActionButton({
  type = 'button',
  color = 'cyan',
  onClick,
  disabled,
  title,
  iconPath,
  children,
  className = '',
  href,
}: {
  type?: 'button' | 'submit';
  color?: ActionColor;
  onClick?: () => void | Promise<void>;
  disabled?: boolean;
  title?: string;
  iconPath: string | readonly string[];
  children: ReactNode;
  className?: string;
  /** When set, renders a Link so right-click → Open in new tab works. */
  href?: string;
}) {
  const c = ACTION_COLOR[color];
  const label = title || (typeof children === 'string' ? children : undefined);
  const classes = `flex-shrink-0 h-16 px-6 sm:px-8 rounded-xl ${c.btn} flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${className}`;
  const inner = (
    <>
      <div className={`flex-shrink-0 w-12 h-12 rounded-lg ${c.iconBg} flex items-center justify-center`}>
        <IconSvg path={iconPath} className={`w-7 h-7 ${c.icon}`} />
      </div>
      <span className={`font-semibold text-base sm:text-lg ${c.text}`}>{children}</span>
    </>
  );
  if (href && !disabled) {
    return (
      <Link href={href} className={classes} title={label} aria-label={label} onClick={onClick}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={classes}
    >
      {inner}
    </button>
  );
}

const TAB_GUIDES: TabGuide[] = [
  {
    id: 'spaces',
    label: 'Spaces',
    summary:
      'Add each rentable room (name, address, contact email, capacity, description). New spaces default to active and public so they can appear on /facilities.',
    footer:
      'Only active + public spaces show on the public rental page. Delete removes a space (confirm first). Set up Spaces before Rate plans.',
    helpTitle: 'Spaces — how to use',
    helpSteps: [
      'Open Facility Rentals → tab Spaces.',
      'Add each rentable room: Name (required), Capacity, Description → Save space.',
      'Set Payment flow (Off / Manual only). Stripe modes are reserved for later. When Manual only, use Configure Payment Methods.',
      'Slug is generated from the name. New spaces default to active and public.',
      'Cards below list every space for this tenant. Use Delete only when the room should no longer be rented.',
      'Next: open Rate plans and attach at least one plan per space.',
    ],
  },
  {
    id: 'bookings',
    label: 'Booking inbox',
    summary:
      'Review rental requests newest first. Approve or deny REQUESTED rows. Approve with a deposit moves the booking to DEPOSIT_PENDING; approve with $0 deposit confirms immediately.',
    footer:
      'After you approve, share status with the requester. Confirmed bookings (paid deposit or no deposit) appear here for reference; process new REQUESTED rows daily.',
    helpTitle: 'Booking inbox — how to use',
    helpSteps: [
      'Open Facility Rentals → tab Booking inbox (this list).',
      'Each card shows requester, email, organization, space, start/end, quote, deposit, purpose, and status.',
      'For status REQUESTED: click Approve or Deny.',
      'Approve + deposit > 0 → DEPOSIT_PENDING. Manual-only spaces: requester pays offline (Facility manual payments inbox). Stripe deposit is reserved for later.',
      'Approve + deposit = 0 → CONFIRMED right away.',
      'Deny → DENIED. Public visitors book only at /facilities.',
      'Use View on calendar to open the Calendar tab for that space’s booked vs available hours.',
      'Use Export Excel (opens /admin/facilities/export) to download bookings for a period — right-click to open in a new tab.',
    ],
  },
  {
    id: 'bookings-list',
    label: 'Bookings list',
    summary:
      'Schedule ledger of all bookings. Toggle Future vs Past (by start time). Search, open details, approve or deny REQUESTED rows, and jump to the calendar.',
    footer:
      'Use Booking inbox for day-to-day REQUESTED queues sorted by created time. Use this list to review upcoming and historical rentals by start date.',
    helpTitle: 'Bookings list — how to use',
    helpSteps: [
      'Open Facility Rentals → tab Bookings list.',
      'Future bookings shows startAt ≥ now (soonest first). Past bookings shows startAt < now (most recent past first).',
      'Search by name, email, organization, purpose, or status — same filters as the inbox.',
      'Approve or Deny REQUESTED rows here the same way as in the inbox.',
      'Use View on calendar to open that space’s month grid.',
    ],
  },
  {
    id: 'calendar',
    label: 'Calendar',
    summary:
      'Month calendar for one space: closed (blackout) days, booked intervals, and available gaps — same layout as the public page, with booking labels visible for staff.',
    footer:
      'Use this tab to plan blackouts and review conflicts before approving requests. Switch spaces with the dropdown; Booking inbox → View on calendar jumps here for that room.',
    helpTitle: 'Calendar — how to use',
    helpSteps: [
      'Open Facility Rentals → tab Calendar.',
      'Choose a space. The month grid highlights Closed (blackout) days; other days stay Open even if some hours are booked.',
      'Click a day to see Closed / Booked / Available intervals in the space timezone.',
      'Use Export this calendar (start/end dates) to download Excel for the selected space, or open the full export page in a new tab.',
      'From Booking inbox, click View on calendar on a row to open this tab with that space selected.',
      'Add or edit blackouts on the Blackouts tab after checking the calendar.',
    ],
  },
  {
    id: 'rates',
    label: 'Rate plans',
    summary:
      'For each space, add at least one plan (Hourly / Half day / Full day / Custom), amount, and optional deposit. Currency defaults to USD.',
    footer:
      'Public booking uses the selected plan for quote and deposit. Add plans after Spaces exist; without a plan, requesters cannot get a priced quote.',
    helpTitle: 'Rate plans — how to use',
    helpSteps: [
      'Open Facility Rentals → tab Rate plans.',
      'Select a space, choose Hourly / Half day / Full day / Custom, enter amount and optional deposit and label → Save rate plan.',
      'Create at least one plan per space you want rentable on /facilities.',
      'The list below shows every plan for this tenant (space, type, amount, deposit).',
    ],
  },
  {
    id: 'blackouts',
    label: 'Blackouts',
    summary:
      'Block holidays or maintenance windows. Apply to one space or all spaces so overlapping public requests are rejected.',
    footer:
      'Blackouts prevent booking overlaps with closed times. Use the availability calendar to see closed vs booked days, then add blackouts as a list. Use All spaces for campus-wide closures; pick one space for room-specific maintenance.',
    helpTitle: 'Blackouts — how to use',
    helpSteps: [
      'Open Facility Rentals → tab Blackouts.',
      'Use Availability calendar: pick a space to see closed (blackout) and booked days for the month.',
      'Choose one space or All spaces, set start and end, optional reason → Save blackout.',
      'The server rejects rental requests that overlap a blackout or a conflicting booking; the public form shows a clear blackout/booked message.',
      'The list below shows every blackout for this tenant.',
    ],
  },
];

type SpacesSearch = { q: string; name: string; slug: string; description: string };
type RatesSearch = { q: string; label: string; rateType: string; facilitySpaceId: string };
type BlackoutsSearch = { q: string; reason: string; facilitySpaceId: string };
type BookingsSearch = {
  q: string;
  requesterName: string;
  requesterEmail: string;
  organizationName: string;
  purpose: string;
  status: string;
};

const EMPTY_SPACES_SEARCH: SpacesSearch = { q: '', name: '', slug: '', description: '' };
const EMPTY_RATES_SEARCH: RatesSearch = { q: '', label: '', rateType: '', facilitySpaceId: '' };
const EMPTY_BLACKOUTS_SEARCH: BlackoutsSearch = { q: '', reason: '', facilitySpaceId: '' };
const EMPTY_BOOKINGS_SEARCH: BookingsSearch = {
  q: '',
  requesterName: '',
  requesterEmail: '',
  organizationName: '',
  purpose: '',
  status: '',
};

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

/** Server actions return { ok, error } (thrown messages are hidden in production → React #441). */
function unwrapFacilityResult<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

/** Blackout helpers: times are entered and shown in the space's timezone, not the browser's. */
function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** 'YYYY-MM-DDTHH:mm' (or 'YYYY-MM-DD' + time) in `tz` → ISO instant. '' when invalid. */
function zonedInputToIso(local: string, tz: string): string {
  if (!local) return '';
  try {
    const value = local.length === 16 ? `${local}:00` : local;
    const d = fromZonedTime(value, tz);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  } catch {
    return '';
  }
}

function isoToZonedInput(iso: string | null | undefined, tz: string, pattern: string): string {
  if (!iso) return '';
  try {
    return formatInTimeZone(new Date(iso), tz, pattern);
  } catch {
    return '';
  }
}

type BlackoutFormState = {
  facilitySpaceId: string;
  allDay: boolean;
  /** datetime-local value, or YYYY-MM-DD when allDay */
  startAt: string;
  /** datetime-local value, or inclusive last day YYYY-MM-DD when allDay */
  endAt: string;
  reason: string;
};

const EMPTY_BLACKOUT_FORM: BlackoutFormState = {
  facilitySpaceId: '',
  allDay: true,
  startAt: '',
  endAt: '',
  reason: '',
};

/** Resolve the blackout's start/end instants + a validation error (null when OK). */
function blackoutRangeFromForm(
  form: BlackoutFormState,
  tz: string
): { startIso: string; endIso: string; error: string | null } {
  if (!form.startAt || !form.endAt) {
    return { startIso: '', endIso: '', error: form.allDay ? 'Pick the first and last closed day.' : 'Enter a start and an end.' };
  }
  if (form.allDay) {
    const first = form.startAt.slice(0, 10);
    const last = form.endAt.slice(0, 10);
    if (last < first) return { startIso: '', endIso: '', error: 'The last closed day must be on or after the first day.' };
    const startIso = zonedInputToIso(`${first}T00:00`, tz);
    const endIso = zonedInputToIso(`${addDaysYmd(last, 1)}T00:00`, tz);
    return { startIso, endIso, error: startIso && endIso ? null : 'Enter valid dates.' };
  }
  const startIso = zonedInputToIso(form.startAt, tz);
  const endIso = zonedInputToIso(form.endAt, tz);
  if (!startIso || !endIso) return { startIso, endIso, error: 'Enter a valid start and end.' };
  if (Date.parse(endIso) <= Date.parse(startIso)) {
    return { startIso, endIso, error: 'The end must be after the start.' };
  }
  return { startIso, endIso, error: null };
}

function formatMoney(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDetailValue(value: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function formatDetailDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString();
}

const thClass =
  'px-4 sm:px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-r border-gray-300 last:border-r-0 whitespace-nowrap';
const tdClass =
  'px-4 sm:px-6 py-4 text-sm text-gray-900 border-r border-gray-200 last:border-r-0 align-middle';

function AdminListTable({
  headers,
  children,
  mobileCards,
}: {
  headers: string[];
  children: ReactNode;
  mobileCards?: ReactNode;
}) {
  return (
    <>
      {mobileCards ? <AdminMobileCardList>{mobileCards}</AdminMobileCardList> : null}
      <div className="w-full bg-white shadow-md rounded-lg overflow-hidden border border-gray-300 hidden md:block">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-full table-auto divide-y divide-gray-300">
            <thead className="bg-gray-50">
              <tr>
                {headers.map((h) => (
                  <th key={h} className={thClass}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-300">{children}</tbody>
          </table>
        </div>
      </div>
    </>
  );
}

type DetailRow = { label: string; value: string };

function FacilityDetailModal({
  title,
  rows,
  onClose,
  bookingEdit,
  tenantId,
}: {
  title: string;
  rows: DetailRow[];
  onClose: () => void;
  tenantId?: string | null;
  bookingEdit?: {
    bookingId: number;
    status: FacilityBookingStatus;
    onSaved: (updated: FacilityBookingDTO) => void;
  };
}) {
  const [statusDraft, setStatusDraft] = useState<FacilityBookingStatus>(
    bookingEdit?.status || 'REQUESTED'
  );
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    if (bookingEdit?.status) setStatusDraft(bookingEdit.status);
  }, [bookingEdit?.status, bookingEdit?.bookingId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const saveStatus = async () => {
    if (!bookingEdit) return;
    setSavingStatus(true);
    setStatusError(null);
    try {
      const updated = await patchFacilityBookingServer(
        bookingEdit.bookingId,
        { status: statusDraft },
        tenantId
      );
      bookingEdit.onSaved(updated);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingStatus(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="facility-detail-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Close details"
        onClick={onClose}
      />
      <div className="relative z-10 w-[96vw] max-w-7xl max-h-[95vh] overflow-hidden rounded-2xl bg-white shadow-2xl border-2 border-gray-300 flex flex-col">
        <div className="flex items-center justify-between gap-4 px-6 sm:px-10 py-6 border-b border-gray-200 bg-gradient-to-r from-cyan-600 to-cyan-700">
          <h2 id="facility-detail-title" className="text-2xl sm:text-3xl font-bold text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex-shrink-0 w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 text-white text-3xl leading-none flex items-center justify-center transition-all"
            title="Close"
            aria-label="Close"
          >
            &times;
          </button>
        </div>
        <div className="overflow-y-auto px-6 sm:px-10 py-8 space-y-6">
          {bookingEdit ? (
            <div className="rounded-xl border-2 border-blue-200 bg-blue-50 p-5 space-y-3">
              <h3 className="text-lg font-bold text-blue-900">Edit booking status</h3>
              <p className="text-sm text-blue-800">
                Use this to move a booking manually (e.g. DEPOSIT_PENDING → CONFIRMED when deposit was
                received outside Stripe, or mark COMPLETED / CANCELLED).
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[14rem]">
                  <label htmlFor="facility-booking-status" className="block text-sm font-semibold text-blue-900 mb-1">
                    Status
                  </label>
                  <select
                    id="facility-booking-status"
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value as FacilityBookingStatus)}
                    className="block w-full border border-blue-300 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base bg-white"
                  >
                    {BOOKING_STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {BOOKING_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void saveStatus()}
                  disabled={savingStatus || statusDraft === bookingEdit.status}
                  className="h-14 px-6 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-800 font-semibold transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
                >
                  {savingStatus ? 'Saving…' : 'Save status'}
                </button>
              </div>
              {statusError ? <p className="text-sm text-red-600">{statusError}</p> : null}
            </div>
          ) : null}
          <table className="w-full border border-gray-300 rounded-lg overflow-hidden">
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.label} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <th className="w-[30%] px-6 py-5 text-left text-base sm:text-lg font-semibold text-gray-700 border-b border-r border-gray-200 align-top">
                    {row.label}
                  </th>
                  <td className="px-6 py-5 text-base sm:text-lg text-gray-900 border-b border-gray-200 break-words whitespace-pre-wrap">
                    {row.value || (
                      <span className="italic text-gray-400">(empty)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-6 sm:px-10 py-5 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-14 px-10 rounded-xl bg-cyan-100 hover:bg-cyan-200 text-cyan-800 font-semibold text-lg transition-all hover:scale-105"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function TabHelpContent({ steps }: { steps: string[] }) {
  return (
    <div className="space-y-3 text-sm text-gray-700">
      <p className="font-medium text-gray-900">What to do on this tab</p>
      <ol className="list-decimal pl-5 space-y-2">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="text-xs text-gray-500 pt-2 border-t border-gray-200">
        Full operator guide:{' '}
        <a
          className="text-cyan-700 underline font-semibold"
          href="/documentation/facilities_management/FACILITIES_OPERATOR_CONSOLE_GUIDE.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          Facility Rentals console guide
        </a>
      </p>
    </div>
  );
}

/** Fields every space needs before it can be saved (shown on the public tile and in emails). */
function validateSpaceRequiredFields(form: {
  addressText: string;
  contactEmail: string;
  capacity: string;
}): Partial<Record<'addressText' | 'contactEmail' | 'capacity', string>> {
  const errs: Partial<Record<'addressText' | 'contactEmail' | 'capacity', string>> = {};
  if (!form.addressText.trim()) errs.addressText = 'Address / location is required.';
  const email = form.contactEmail.trim();
  if (!email) errs.contactEmail = 'Contact email is required.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.contactEmail = 'Enter a valid email address.';
  const cap = form.capacity.trim();
  if (!cap) errs.capacity = 'Capacity is required.';
  else if (!/^\d+$/.test(cap) || Number(cap) < 1) errs.capacity = 'Capacity must be a whole number of 1 or more.';
  return errs;
}

function SearchIcon() {
  return (
    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );
}

function FacilitiesPaginationFooter({
  page,
  pageSize,
  totalCount,
  loading,
  itemLabel,
  onPrev,
  onNext,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  loading: boolean;
  itemLabel: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const isPrevDisabled = page === 0 || loading;
  const isNextDisabled = page >= totalPages - 1 || loading;
  const startItem = totalCount > 0 ? page * pageSize + 1 : 0;
  const endItem =
    totalCount > 0 ? page * pageSize + Math.min(pageSize, totalCount - page * pageSize) : 0;

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
        <button
          onClick={onPrev}
          disabled={isPrevDisabled}
          className="w-full sm:w-auto justify-center h-14 sm:h-16 px-6 sm:px-8 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-base sm:text-lg rounded-xl shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-3 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
          title="Previous Page"
          aria-label="Previous Page"
          type="button"
        >
          <div className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-blue-200 flex items-center justify-center">
            <svg className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
          </div>
          <span>Previous</span>
        </button>

        <div className="px-5 py-3 bg-blue-50 border-2 border-blue-300 rounded-xl shadow-sm text-center">
          <span className="text-base font-bold text-blue-700">
            Page <span className="text-blue-600">{page + 1}</span> of{' '}
            <span className="text-blue-600">{totalPages}</span>
          </span>
        </div>

        <button
          onClick={onNext}
          disabled={isNextDisabled}
          className="w-full sm:w-auto justify-center h-14 sm:h-16 px-6 sm:px-8 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold text-base sm:text-lg rounded-xl shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-3 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
          title="Next Page"
          aria-label="Next Page"
          type="button"
        >
          <span>Next</span>
          <div className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-blue-200 flex items-center justify-center">
            <svg className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </button>
      </div>

      <div className="text-center mt-3">
        {totalCount > 0 ? (
          <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
            <span className="text-sm text-gray-700">
              Showing <span className="font-bold text-blue-600">{startItem}</span> to{' '}
              <span className="font-bold text-blue-600">{endItem}</span> of{' '}
              <span className="font-bold text-blue-600">{totalCount}</span> {itemLabel}
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
            <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span className="text-sm font-medium text-orange-700">No {itemLabel} found</span>
            <span className="text-sm text-orange-600">[No {itemLabel} match your criteria]</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** Label with sample values in brackets, e.g. Name (Parish Hall, Banquet Hall) */
function FieldLabel({
  htmlFor,
  label,
  samples,
}: {
  htmlFor?: string;
  label: string;
  samples: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1">
      {label} <span className="font-normal text-gray-500">({samples})</span>
    </label>
  );
}

function SearchTextField({
  id,
  label,
  samples,
  value,
  onChange,
  onClear,
  placeholder,
  clearLabel,
}: {
  id: string;
  label: string;
  samples: string;
  value: string;
  onChange: (v: string) => void;
  onClear: () => void;
  placeholder: string;
  clearLabel: string;
}) {
  return (
    <div className="flex-1 min-w-[160px]">
      <FieldLabel htmlFor={id} label={label} samples={samples} />
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <SearchIcon />
        </div>
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 pl-10 pr-20 py-3 text-base"
        />
        {value ? <SearchFieldClearButton label={clearLabel} onClear={onClear} showLabel /> : null}
      </div>
    </div>
  );
}

function SearchSelectField({
  id,
  label,
  samples,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  samples: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex-1 min-w-[160px]">
      <FieldLabel htmlFor={id} label={label} samples={samples} />
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full border border-gray-400 rounded-xl focus:ring-blue-500 focus:border-blue-500 px-4 py-3 text-base"
      >
        {children}
      </select>
    </div>
  );
}

type DetailViewState = {
  title: string;
  rows: DetailRow[];
  booking?: FacilityBookingDTO;
};

export default function FacilitiesAdminClient() {
  const pathname = usePathname() || '/admin/facilities';
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams?.toString() || '';
  const adminTenantId = useAdminTenantId();
  const [hubCatalogUrl, setHubCatalogUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setHubCatalogUrl(null);
    if (!adminTenantId || adminTenantId === '__all__') return;
    getHubFacilityBookingLinkAction(adminTenantId)
      .then((res) => {
        if (!cancelled) setHubCatalogUrl(res.url);
      })
      .catch(() => {
        if (!cancelled) setHubCatalogUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [adminTenantId]);

  const hubSpaceUrl = (space: FacilitySpaceDTO): string | null => {
    if (!hubCatalogUrl || !space.slug?.trim()) return null;
    if (space.isPublic === false || space.isActive === false) return null;
    return `${hubCatalogUrl.replace(/\/$/, '')}/${encodeURIComponent(space.slug.trim())}`;
  };
  /** Tenant from ?tenant= for new rows ('' lets the server resolve it when "All tenants"). */
  const scopedTenantForCreate = adminTenantId && adminTenantId !== '__all__' ? adminTenantId : '';
  const { isPlatformSuperAdmin } = useAdminAccess();
  const facilityBannerNeedsTenant =
    isPlatformSuperAdmin && (!adminTenantId || adminTenantId === '__all__');

  const tab = parseTabParam(searchParams?.get('tab') ?? null);
  const spaceIdFromUrl = (() => {
    const raw = searchParams?.get('spaceId') ?? null;
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  })();

  const [calendarSpaceId, setCalendarSpaceId] = useState<number | null>(spaceIdFromUrl);
  const [spaceOptions, setSpaceOptions] = useState<FacilitySpaceDTO[]>([]);
  const [spaces, setSpaces] = useState<FacilitySpaceDTO[]>([]);
  const [rates, setRates] = useState<FacilityRatePlanDTO[]>([]);
  const [blackouts, setBlackouts] = useState<FacilityBlackoutDTO[]>([]);
  const [bookings, setBookings] = useState<FacilityBookingDTO[]>([]);
  const [bookingsList, setBookingsList] = useState<FacilityBookingDTO[]>([]);

  const [spacesPage, setSpacesPage] = useState(0);
  const [ratesPage, setRatesPage] = useState(0);
  const [blackoutsPage, setBlackoutsPage] = useState(0);
  const [bookingsPage, setBookingsPage] = useState(0);
  const [bookingsListPage, setBookingsListPage] = useState(0);

  const [spacesTotal, setSpacesTotal] = useState(0);
  const [ratesTotal, setRatesTotal] = useState(0);
  const [blackoutsTotal, setBlackoutsTotal] = useState(0);
  const [bookingsTotal, setBookingsTotal] = useState(0);
  const [bookingsListTotal, setBookingsListTotal] = useState(0);

  const [spacesDraft, setSpacesDraft] = useState<SpacesSearch>(EMPTY_SPACES_SEARCH);
  const [spacesSearch, setSpacesSearch] = useState<SpacesSearch>(EMPTY_SPACES_SEARCH);
  const [ratesDraft, setRatesDraft] = useState<RatesSearch>(EMPTY_RATES_SEARCH);
  const [ratesSearch, setRatesSearch] = useState<RatesSearch>(EMPTY_RATES_SEARCH);
  const [blackoutsDraft, setBlackoutsDraft] = useState<BlackoutsSearch>(EMPTY_BLACKOUTS_SEARCH);
  const [blackoutsSearch, setBlackoutsSearch] = useState<BlackoutsSearch>(EMPTY_BLACKOUTS_SEARCH);
  const [bookingsDraft, setBookingsDraft] = useState<BookingsSearch>(EMPTY_BOOKINGS_SEARCH);
  const [bookingsSearch, setBookingsSearch] = useState<BookingsSearch>(EMPTY_BOOKINGS_SEARCH);
  const [bookingsListDraft, setBookingsListDraft] = useState<BookingsSearch>(EMPTY_BOOKINGS_SEARCH);
  const [bookingsListSearch, setBookingsListSearch] =
    useState<BookingsSearch>(EMPTY_BOOKINGS_SEARCH);
  /** false = Future (default), true = Past — manage-events style */
  const [showPastBookings, setShowPastBookings] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successDialog, setSuccessDialog] = useState<{ title: string; message: string } | null>(
    null
  );
  const [deletePending, setDeletePending] = useState<{
    resource: string;
    id: number;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** Confirm before clearing uploaded images (facility banner or space cover). */
  const [imageDeletePending, setImageDeletePending] = useState<
    'facility-hero' | 'space-header' | null
  >(null);
  const [clearingImage, setClearingImage] = useState(false);

  const [spaceForm, setSpaceForm] = useState({
    name: '',
    slug: '',
    capacity: '',
    description: '',
    addressText: '',
    timezone: DEFAULT_FACILITY_TIMEZONE,
    paymentFlowMode: 'OFF' as FacilityPaymentFlowMode,
    emailHeaderImageUrl: '',
    contactPhone: '',
    contactEmail: '',
    galleryAlbumId: '' as string,
    amenityCodes: [] as string[],
  });
  /** When true, name changes do not overwrite slug (user edited slug, or editing existing space). */
  const [spaceSlugManual, setSpaceSlugManual] = useState(false);
  const [galleryAlbums, setGalleryAlbums] = useState<GalleryAlbumDTO[]>([]);
  const [amenityCatalog, setAmenityCatalog] = useState<FacilityAmenityCatalogDTO[]>([]);
  const [editingSpace, setEditingSpace] = useState<FacilitySpaceDTO | null>(null);
  /** Inline error for #space-name uniqueness / required. */
  const [spaceNameError, setSpaceNameError] = useState<string | null>(null);
  /** Shows the saving dialog the moment Save/Update space is clicked. */
  const [spaceFieldErrors, setSpaceFieldErrors] = useState<
    Partial<Record<'addressText' | 'contactEmail' | 'capacity', string>>
  >({});
  const [spaceSaving, setSpaceSaving] = useState<null | 'create' | 'update'>(null);
  /** Manual payment methods status for edit form callout (MANUAL_ONLY / HYBRID). */
  const [spacePaymentMethodsStatus, setSpacePaymentMethodsStatus] = useState<{
    loading: boolean;
    enabledCount: number;
  } | null>(null);
  const [uploadingSpaceHeader, setUploadingSpaceHeader] = useState(false);
  const [spaceHeaderUploadError, setSpaceHeaderUploadError] = useState<string | null>(null);
  const spaceHeaderFileInputRef = useRef<HTMLInputElement>(null);
  const spacesFormRef = useRef<HTMLFormElement>(null);
  const [facilityHeroUrl, setFacilityHeroUrl] = useState('');
  const [facilitySettingsId, setFacilitySettingsId] = useState<number | null>(null);
  const [uploadingFacilityHero, setUploadingFacilityHero] = useState(false);
  const facilityHeroFileInputRef = useRef<HTMLInputElement>(null);
  const [rateForm, setRateForm] = useState({
    facilitySpaceId: '',
    rateType: 'HOURLY',
    amount: '',
    depositAmount: '',
    label: '',
  });
  const [editingRate, setEditingRate] = useState<FacilityRatePlanDTO | null>(null);
  const [blackoutForm, setBlackoutForm] = useState<BlackoutFormState>(EMPTY_BLACKOUT_FORM);
  const [blackoutFormError, setBlackoutFormError] = useState<string | null>(null);
  const [editingBlackout, setEditingBlackout] = useState<FacilityBlackoutDTO | null>(null);
  const [detailView, setDetailView] = useState<DetailViewState | null>(null);
  const [showCreateBooking, setShowCreateBooking] = useState(false);
  const [createBookingSubmitting, setCreateBookingSubmitting] = useState(false);
  const [createBookingRates, setCreateBookingRates] = useState<FacilityRatePlanDTO[]>([]);
  const [createBookingMethods, setCreateBookingMethods] = useState<FacilityManualPaymentMethodDTO[]>(
    []
  );
  const [createBookingAvailability, setCreateBookingAvailability] = useState<
    SfFacilityAvailabilityInterval[]
  >([]);
  const [createBookingForm, setCreateBookingForm] = useState({
    facilitySpaceId: '',
    ratePlanId: '',
    requesterName: '',
    requesterEmail: '',
    requesterPhone: '',
    organizationName: '',
    purpose: '',
    startAt: '',
    endAt: '',
    manualPaymentMethodType: '',
  });

  const closeDetailView = useCallback(() => setDetailView(null), []);

  useEffect(() => {
    if (spaceIdFromUrl != null) setCalendarSpaceId(spaceIdFromUrl);
  }, [spaceIdFromUrl]);

  const buildFacilitiesHref = useCallback(
    (nextTab: Tab, spaceId?: number | null): string => {
      const params = new URLSearchParams(queryString);
      params.set('tab', nextTab);
      const sid = spaceId !== undefined ? spaceId : calendarSpaceId;
      if (nextTab === 'calendar' && sid != null) {
        params.set('spaceId', String(sid));
      } else if (nextTab !== 'calendar') {
        params.delete('spaceId');
      }
      const qs = params.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, queryString, calendarSpaceId]
  );

  const loadSpaceOptions = useCallback(async () => {
    const result = await fetchFacilityListServer<FacilitySpaceDTO>(
      'facility-spaces',
      0,
      200,
      'sortOrder,asc',
      undefined,
      adminTenantId
    );
    setSpaceOptions(result.rows);
  }, [adminTenantId]);

  const loadSpaces = useCallback(async () => {
    const fieldFilters: Record<string, string> = {};
    if (spacesSearch.name.trim()) fieldFilters['name.contains'] = spacesSearch.name.trim();
    if (spacesSearch.slug.trim()) fieldFilters['slug.contains'] = spacesSearch.slug.trim();
    if (spacesSearch.description.trim()) {
      fieldFilters['description.contains'] = spacesSearch.description.trim();
    }
    const result = await fetchFacilityListWithSearchServer<FacilitySpaceDTO>(
      'facility-spaces',
      spacesPage,
      PAGE_SIZE,
      'sortOrder,asc',
      {
        allFieldsQuery: spacesSearch.q,
        fieldFilters,
        tenantId: adminTenantId,
      }
    );
    setSpaces(result.rows);
    setSpacesTotal(result.totalCount);
  }, [spacesPage, spacesSearch, adminTenantId]);

  const loadRates = useCallback(async () => {
    const fieldFilters: Record<string, string> = {};
    if (ratesSearch.label.trim()) fieldFilters['label.contains'] = ratesSearch.label.trim();
    if (ratesSearch.rateType.trim()) fieldFilters['rateType.equals'] = ratesSearch.rateType.trim();
    if (ratesSearch.facilitySpaceId.trim()) {
      fieldFilters['facilitySpaceId.equals'] = ratesSearch.facilitySpaceId.trim();
    }
    const result = await fetchFacilityListWithSearchServer<FacilityRatePlanDTO>(
      'facility-rate-plans',
      ratesPage,
      PAGE_SIZE,
      'id,desc',
      {
        allFieldsQuery: ratesSearch.q,
        fieldFilters,
        tenantId: adminTenantId,
      }
    );
    setRates(result.rows);
    setRatesTotal(result.totalCount);
  }, [ratesPage, ratesSearch, adminTenantId]);

  const loadBlackouts = useCallback(async () => {
    const fieldFilters: Record<string, string> = {};
    if (blackoutsSearch.reason.trim()) {
      fieldFilters['reason.contains'] = blackoutsSearch.reason.trim();
    }
    if (blackoutsSearch.facilitySpaceId.trim()) {
      fieldFilters['facilitySpaceId.equals'] = blackoutsSearch.facilitySpaceId.trim();
    }
    const result = await fetchFacilityListWithSearchServer<FacilityBlackoutDTO>(
      'facility-blackouts',
      blackoutsPage,
      PAGE_SIZE,
      'startAt,asc',
      {
        allFieldsQuery: blackoutsSearch.q,
        fieldFilters,
        tenantId: adminTenantId,
      }
    );
    setBlackouts(result.rows);
    setBlackoutsTotal(result.totalCount);
  }, [blackoutsPage, blackoutsSearch, adminTenantId]);

  const loadBookings = useCallback(async () => {
    const fieldFilters: Record<string, string> = {};
    if (bookingsSearch.requesterName.trim()) {
      fieldFilters['requesterName.contains'] = bookingsSearch.requesterName.trim();
    }
    if (bookingsSearch.requesterEmail.trim()) {
      fieldFilters['requesterEmail.contains'] = bookingsSearch.requesterEmail.trim();
    }
    if (bookingsSearch.organizationName.trim()) {
      fieldFilters['organizationName.contains'] = bookingsSearch.organizationName.trim();
    }
    if (bookingsSearch.purpose.trim()) {
      fieldFilters['purpose.contains'] = bookingsSearch.purpose.trim();
    }
    if (bookingsSearch.status.trim()) {
      fieldFilters['status.equals'] = bookingsSearch.status.trim();
    }
    const result = await fetchFacilityListWithSearchServer<FacilityBookingDTO>(
      'facility-bookings',
      bookingsPage,
      PAGE_SIZE,
      'createdAt,desc',
      {
        allFieldsQuery: bookingsSearch.q,
        fieldFilters,
        tenantId: adminTenantId,
      }
    );
    setBookings(result.rows);
    setBookingsTotal(result.totalCount);
  }, [bookingsPage, bookingsSearch, adminTenantId]);

  const loadBookingsList = useCallback(async () => {
    const nowIso = new Date().toISOString();
    const fieldFilters: Record<string, string> = {};
    if (showPastBookings) {
      fieldFilters['startAt.lessThan'] = nowIso;
    } else {
      fieldFilters['startAt.greaterThanOrEqual'] = nowIso;
    }
    if (bookingsListSearch.requesterName.trim()) {
      fieldFilters['requesterName.contains'] = bookingsListSearch.requesterName.trim();
    }
    if (bookingsListSearch.requesterEmail.trim()) {
      fieldFilters['requesterEmail.contains'] = bookingsListSearch.requesterEmail.trim();
    }
    if (bookingsListSearch.organizationName.trim()) {
      fieldFilters['organizationName.contains'] = bookingsListSearch.organizationName.trim();
    }
    if (bookingsListSearch.purpose.trim()) {
      fieldFilters['purpose.contains'] = bookingsListSearch.purpose.trim();
    }
    if (bookingsListSearch.status.trim()) {
      fieldFilters['status.equals'] = bookingsListSearch.status.trim();
    }
    const result = await fetchFacilityListWithSearchServer<FacilityBookingDTO>(
      'facility-bookings',
      bookingsListPage,
      PAGE_SIZE,
      showPastBookings ? 'startAt,desc' : 'startAt,asc',
      {
        allFieldsQuery: bookingsListSearch.q,
        fieldFilters,
        tenantId: adminTenantId,
      }
    );
    setBookingsList(result.rows);
    setBookingsListTotal(result.totalCount);
  }, [bookingsListPage, bookingsListSearch, showPastBookings, adminTenantId]);

  const reloadActiveTab = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await loadSpaceOptions();
      if (tab === 'spaces') await loadSpaces();
      else if (tab === 'rates') await loadRates();
      else if (tab === 'blackouts') await loadBlackouts();
      else if (tab === 'bookings') await loadBookings();
      else if (tab === 'bookings-list') await loadBookingsList();
      // calendar tab only needs space options (availability loads inside the panel)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [tab, loadSpaceOptions, loadSpaces, loadRates, loadBlackouts, loadBookings, loadBookingsList]);

  useEffect(() => {
    void reloadActiveTab();
  }, [reloadActiveTab]);

  // Banner image must stay loaded on every tab (not only Spaces) so the sticky
  // Facility page banner card always shows the current upload when one exists.
  useEffect(() => {
    if (!adminTenantId || adminTenantId === '__all__') {
      setFacilityHeroUrl('');
      setFacilitySettingsId(null);
      return;
    }
    let cancelled = false;
    void fetchFacilityRentalsHeroServer(adminTenantId)
      .then((row) => {
        if (cancelled) return;
        setFacilityHeroUrl(row.url || '');
        setFacilitySettingsId(row.settingsId);
      })
      .catch(() => {
        if (!cancelled) {
          setFacilityHeroUrl('');
          setFacilitySettingsId(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [adminTenantId]);

  useEffect(() => {
    if (tab !== 'spaces') return;
    let cancelled = false;
    const tid = adminTenantId && adminTenantId !== '__all__' ? adminTenantId : null;
    void Promise.all([
      fetchFacilityGalleryAlbumsServer(tid),
      fetchFacilityAmenityCatalogServer(tid),
    ])
      .then(([albums, amenities]) => {
        if (cancelled) return;
        setGalleryAlbums(albums);
        setAmenityCatalog(amenities);
      })
      .catch(() => {
        if (!cancelled) {
          setGalleryAlbums([]);
          setAmenityCatalog([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab, adminTenantId]);

  // Load manual payment methods status when editing a space with MANUAL_ONLY / HYBRID.
  useEffect(() => {
    const spaceId = editingSpace?.id != null ? Number(editingSpace.id) : NaN;
    const mode = spaceForm.paymentFlowMode;
    const needsManual = mode === 'MANUAL_ONLY' || mode === 'HYBRID';
    if (!Number.isFinite(spaceId) || spaceId <= 0 || !needsManual) {
      setSpacePaymentMethodsStatus(null);
      return;
    }
    let cancelled = false;
    setSpacePaymentMethodsStatus({ loading: true, enabledCount: 0 });
    const tenantHint = editingSpace?.tenantId || adminTenantId;
    void fetchFacilityManualPaymentMethodsServer(spaceId, tenantHint)
      .then((methods) => {
        if (cancelled) return;
        const enabledCount = (methods || []).filter((m) => m.isEnabled !== false).length;
        setSpacePaymentMethodsStatus({ loading: false, enabledCount });
      })
      .catch(() => {
        if (!cancelled) {
          setSpacePaymentMethodsStatus({ loading: false, enabledCount: 0 });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [editingSpace?.id, editingSpace?.tenantId, spaceForm.paymentFlowMode, adminTenantId]);

  function applySpaceToForm(s: FacilitySpaceDTO) {
    setEditingSpace(s);
    setSpaceNameError(null);
    setSpaceHeaderUploadError(null);
    setSpaceSlugManual(true);
    setSpaceForm({
      name: s.name || '',
      slug: s.slug || '',
      capacity: s.capacity != null ? String(s.capacity) : '',
      description: s.description || '',
      addressText: s.addressText || '',
      timezone: normalizeFacilityTimezone(s.timezone),
      paymentFlowMode: (s.paymentFlowMode as FacilityPaymentFlowMode) || 'OFF',
      emailHeaderImageUrl: s.emailHeaderImageUrl?.trim() || '',
      contactPhone: s.contactPhone || '',
      contactEmail: s.contactEmail || '',
      galleryAlbumId: s.galleryAlbumId != null ? String(s.galleryAlbumId) : '',
      amenityCodes: Array.isArray(s.amenityCodes) ? [...s.amenityCodes] : [],
    });
  }

  function startEditSpace(s: FacilitySpaceDTO) {
    setSpaceFieldErrors({});
    applySpaceToForm(s);
    // Scroll to the Spaces add/edit form (not page top / facility banner).
    // scroll-mt on #spaces-form clears the sticky Header (~110px).
    requestAnimationFrame(() => {
      window.setTimeout(() => {
        spacesFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    });
    // List rows can omit emailHeaderImageUrl — refresh by id so the cover thumbnail shows.
    if (s.id != null && Number.isFinite(Number(s.id))) {
      const spaceId = Number(s.id);
      const tenantHint = s.tenantId || adminTenantId;
      void fetchFacilitySpaceByIdServer(spaceId, tenantHint)
        .then((fresh) => {
          if (!fresh) return;
          setEditingSpace((prev) => (prev?.id === spaceId ? { ...prev, ...fresh } : prev));
          const url = fresh.emailHeaderImageUrl?.trim() || '';
          if (url) {
            setSpaceForm((p) =>
              p.emailHeaderImageUrl === url ? p : { ...p, emailHeaderImageUrl: url }
            );
          }
        })
        .catch((err) => {
          console.warn('[facilities] startEditSpace refresh failed:', err);
        });
    }
  }

  function isSpaceNameTaken(name: string): boolean {
    const normalized = name.trim().toLowerCase();
    if (!normalized) return false;
    const editingId = editingSpace?.id != null ? Number(editingSpace.id) : null;
    // Unchanged name on edit is always allowed: older tenants can already have two spaces with
    // the same name, and editing one (e.g. to attach an album) must not be blocked by its twin.
    if (editingSpace && (editingSpace.name || '').trim().toLowerCase() === normalized) return false;
    return spaceOptions.some((s) => {
      if (editingId != null && Number(s.id) === editingId) return false;
      return (s.name || '').trim().toLowerCase() === normalized;
    });
  }

  function validateSpaceName(name: string): string | null {
    const trimmed = name.trim();
    if (!trimmed) return 'Name is required.';
    if (isSpaceNameTaken(trimmed)) {
      return `A space named "${trimmed}" already exists for this tenant. Choose a unique name.`;
    }
    return null;
  }

  function cancelEditSpace() {
    setSpaceFieldErrors({});
    setEditingSpace(null);
    setSpaceNameError(null);
    setSpacePaymentMethodsStatus(null);
    setSpaceHeaderUploadError(null);
    setSpaceSlugManual(false);
    setSpaceForm({
      name: '',
      slug: '',
      capacity: '',
      description: '',
      addressText: '',
      timezone: DEFAULT_FACILITY_TIMEZONE,
      paymentFlowMode: 'OFF',
      emailHeaderImageUrl: '',
      contactPhone: '',
      contactEmail: '',
      galleryAlbumId: '',
      amenityCodes: [],
    });
    if (spaceHeaderFileInputRef.current) spaceHeaderFileInputRef.current.value = '';
  }

  function toggleSpaceAmenity(code: string) {
    setSpaceForm((prev) => {
      const has = prev.amenityCodes.includes(code);
      return {
        ...prev,
        amenityCodes: has
          ? prev.amenityCodes.filter((c) => c !== code)
          : [...prev.amenityCodes, code],
      };
    });
  }

  function startEditRate(r: FacilityRatePlanDTO) {
    setEditingRate(r);
    setRateForm({
      facilitySpaceId: String(r.facilitySpaceId ?? ''),
      rateType: r.rateType || 'HOURLY',
      amount: String(r.amount ?? ''),
      depositAmount: String(r.depositAmount ?? ''),
      label: r.label || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEditRate() {
    setEditingRate(null);
    setRateForm({ facilitySpaceId: '', rateType: 'HOURLY', amount: '', depositAmount: '', label: '' });
  }

  function startEditBlackout(b: FacilityBlackoutDTO) {
    const tz = blackoutTimezone(b.facilitySpaceId != null ? String(b.facilitySpaceId) : '');
    const allDay = b.allDay === true;
    setEditingBlackout(b);
    setBlackoutFormError(null);
    setBlackoutForm({
      facilitySpaceId: b.facilitySpaceId != null ? String(b.facilitySpaceId) : '',
      allDay,
      startAt: allDay
        ? isoToZonedInput(b.startAt, tz, 'yyyy-MM-dd')
        : isoToZonedInput(b.startAt, tz, "yyyy-MM-dd'T'HH:mm"),
      endAt: allDay
        ? isoToZonedInput(new Date(Date.parse(b.endAt) - 1).toISOString(), tz, 'yyyy-MM-dd')
        : isoToZonedInput(b.endAt, tz, "yyyy-MM-dd'T'HH:mm"),
      reason: b.reason || '',
    });
    document.getElementById('blackout-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cancelEditBlackout() {
    setEditingBlackout(null);
    setBlackoutFormError(null);
    setBlackoutForm(EMPTY_BLACKOUT_FORM);
  }

  /** Space timezone for blackout entry; "All spaces" uses the first space's zone. */
  function blackoutTimezone(spaceId: string): string {
    const space = spaceId
      ? spaceOptions.find((s) => String(s.id) === spaceId)
      : spaceOptions[0];
    return normalizeFacilityTimezone(space?.timezone || DEFAULT_FACILITY_TIMEZONE);
  }

  function formatBlackoutRange(b: FacilityBlackoutDTO): { start: string; end: string } {
    const tz = blackoutTimezone(b.facilitySpaceId != null ? String(b.facilitySpaceId) : '');
    if (b.allDay) {
      const lastDay = new Date(Date.parse(b.endAt) - 1).toISOString();
      return {
        start: `${isoToZonedInput(b.startAt, tz, 'EEE, MMM d, yyyy')} (all day)`,
        end: `${isoToZonedInput(lastDay, tz, 'EEE, MMM d, yyyy')} (all day)`,
      };
    }
    return {
      start: isoToZonedInput(b.startAt, tz, 'EEE, MMM d, yyyy h:mm a zzz'),
      end: isoToZonedInput(b.endAt, tz, 'EEE, MMM d, yyyy h:mm a zzz'),
    };
  }

  function blackoutStatus(b: FacilityBlackoutDTO): { label: string; className: string } {
    const now = Date.now();
    if (Date.parse(b.endAt) <= now) return { label: 'Past', className: 'bg-gray-100 text-gray-600 border-gray-300' };
    if (Date.parse(b.startAt) <= now) return { label: 'Closed now', className: 'bg-rose-100 text-rose-700 border-rose-300' };
    return { label: 'Upcoming', className: 'bg-amber-100 text-amber-800 border-amber-300' };
  }

  function showSuccess(title: string, message: string) {
    setSuccessDialog({ title, message });
  }

  const EMPTY_CREATE_BOOKING_FORM = {
    facilitySpaceId: '',
    ratePlanId: '',
    requesterName: '',
    requesterEmail: '',
    requesterPhone: '',
    organizationName: '',
    purpose: '',
    startAt: '',
    endAt: '',
    manualPaymentMethodType: '',
  };

  async function openCreateBooking() {
    setError(null);
    setCreateBookingForm(EMPTY_CREATE_BOOKING_FORM);
    setCreateBookingMethods([]);
    setCreateBookingAvailability([]);
    setShowCreateBooking(true);
    try {
      const [spacesResult, ratesResult] = await Promise.all([
        spaceOptions.length
          ? Promise.resolve({ rows: spaceOptions })
          : fetchFacilityListServer<FacilitySpaceDTO>(
              'facility-spaces',
              0,
              200,
              'sortOrder,asc',
              undefined,
              adminTenantId
            ),
        fetchFacilityListServer<FacilityRatePlanDTO>(
          'facility-rate-plans',
          0,
          200,
          'id,asc',
          undefined,
          adminTenantId
        ),
      ]);
      if (!spaceOptions.length) setSpaceOptions(spacesResult.rows);
      setCreateBookingRates(ratesResult.rows.filter((r) => r.isActive !== false));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function closeCreateBooking() {
    setShowCreateBooking(false);
    setCreateBookingForm(EMPTY_CREATE_BOOKING_FORM);
    setCreateBookingMethods([]);
    setCreateBookingAvailability([]);
  }

  async function onCreateBookingSpaceChange(spaceIdStr: string) {
    setCreateBookingForm((p) => ({
      ...p,
      facilitySpaceId: spaceIdStr,
      ratePlanId: '',
      manualPaymentMethodType: '',
    }));
    setCreateBookingMethods([]);
    setCreateBookingAvailability([]);
    const spaceId = Number(spaceIdStr);
    if (!Number.isFinite(spaceId) || spaceId <= 0) return;
    const space = spaceOptions.find((s) => Number(s.id) === spaceId);
    const mode = space?.paymentFlowMode || 'OFF';
    const manualAllowed =
      mode === 'MANUAL_ONLY' || mode === 'HYBRID' || space?.manualPaymentEnabled === true;
    if (!manualAllowed) return;
    try {
      const methods = await fetchFacilityManualPaymentMethodsCheckoutServer(
        spaceId,
        space?.tenantId
      );
      setCreateBookingMethods((methods || []).filter((m) => m.isEnabled !== false));
    } catch {
      setCreateBookingMethods([]);
    }
  }

  async function handleCreateBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const spaceId = Number(createBookingForm.facilitySpaceId);
    if (!Number.isFinite(spaceId) || spaceId <= 0) {
      setError('Select a space');
      return;
    }
    if (!createBookingForm.startAt || !createBookingForm.endAt) {
      setError('Start and end times are required');
      return;
    }
    const startIso = new Date(createBookingForm.startAt).toISOString();
    const endIso = new Date(createBookingForm.endAt).toISOString();
    const conflictMsg = facilityConflictMessage(
      findFacilityTimeConflict(createBookingAvailability, startIso, endIso)
    );
    if (conflictMsg) {
      setError(conflictMsg);
      return;
    }
    setCreateBookingSubmitting(true);
    try {
      const space = spaceOptions.find((s) => Number(s.id) === spaceId);
      const result = await createFacilityBookingAsAdminServer({
        facilitySpaceId: spaceId,
        ratePlanId: createBookingForm.ratePlanId
          ? Number(createBookingForm.ratePlanId)
          : null,
        requesterName: createBookingForm.requesterName.trim(),
        requesterEmail: createBookingForm.requesterEmail.trim(),
        requesterPhone: createBookingForm.requesterPhone.trim() || null,
        organizationName: createBookingForm.organizationName.trim() || null,
        purpose: createBookingForm.purpose.trim() || null,
        startAt: startIso,
        endAt: endIso,
        manualPaymentMethodType: createBookingForm.manualPaymentMethodType || null,
        tenantId: space?.tenantId || null,
      });
      closeCreateBooking();
      showSuccess(
        'Booking created',
        result.manualPaymentCreated
          ? `Booking #${result.booking.id} was created and a deposit payment request was started for the customer.`
          : `Booking #${result.booking.id} was created on behalf of the customer.`
      );
      setBookingsPage(0);
      await reloadActiveTab();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreateBookingSubmitting(false);
    }
  }

  const createBookingSpaceRates = createBookingRates.filter(
    (r) => Number(r.facilitySpaceId) === Number(createBookingForm.facilitySpaceId)
  );
  const createBookingSelectedSpace = spaceOptions.find(
    (s) => Number(s.id) === Number(createBookingForm.facilitySpaceId)
  );
  const createBookingManualAllowed =
    !!createBookingSelectedSpace &&
    (createBookingSelectedSpace.paymentFlowMode === 'MANUAL_ONLY' ||
      createBookingSelectedSpace.paymentFlowMode === 'HYBRID' ||
      createBookingSelectedSpace.manualPaymentEnabled === true);

  async function handleCreateSpace(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const nameErr = validateSpaceName(spaceForm.name);
    if (nameErr) {
      setSpaceNameError(nameErr);
      return;
    }
    setSpaceNameError(null);
    const fieldErrors = validateSpaceRequiredFields(spaceForm);
    setSpaceFieldErrors(fieldErrors);
    const firstBad = (['addressText', 'contactEmail', 'capacity'] as const).find((k) => fieldErrors[k]);
    if (firstBad) {
      const id = { addressText: 'space-address', contactEmail: 'space-contact-email', capacity: 'space-capacity' }[firstBad];
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (el as HTMLInputElement | null)?.focus({ preventScroll: true });
      return;
    }
    const wasEdit = !!editingSpace;
    if (spaceSaving) return;
    setSpaceSaving(wasEdit ? 'update' : 'create');
    try {
      const paymentFlowMode = spaceForm.paymentFlowMode || 'OFF';
      const slugFromForm =
        spaceForm.slug.trim() || slugify(spaceForm.name) || 'space';
      unwrapFacilityResult(await saveFacilitySpaceServer({
        ...(editingSpace || {}),
        id: editingSpace?.id ?? null,
        tenantId: editingSpace?.tenantId || scopedTenantForCreate,
        name: spaceForm.name.trim(),
        slug: slugFromForm,
        description: spaceForm.description || null,
        addressText: spaceForm.addressText.trim() || null,
        contactPhone: spaceForm.contactPhone.trim() || null,
        contactEmail: spaceForm.contactEmail.trim() || null,
        capacity: spaceForm.capacity ? Number(spaceForm.capacity) : null,
        timezone: normalizeFacilityTimezone(spaceForm.timezone),
        paymentFlowMode,
        manualPaymentEnabled:
          paymentFlowMode === 'MANUAL_ONLY' || paymentFlowMode === 'HYBRID',
        // Empty string clears the column — MapStruct IGNORE skips null on PATCH.
        emailHeaderImageUrl: spaceForm.emailHeaderImageUrl.trim() || '',
        galleryAlbumId: spaceForm.galleryAlbumId
          ? Number(spaceForm.galleryAlbumId)
          : null,
        amenityCodes: spaceForm.amenityCodes,
        isActive: editingSpace?.isActive ?? true,
        isPublic: editingSpace?.isPublic ?? true,
        sortOrder: editingSpace?.sortOrder ?? spaceOptions.length,
      }));
      setSpaceSaving(null);
      cancelEditSpace();
      showSuccess(
        wasEdit ? 'Space updated' : 'Space saved',
        wasEdit
          ? 'The space was updated successfully.'
          : 'The new space was saved successfully.'
      );
      if (!wasEdit) setSpacesPage(0);
      // Refresh the list in the background so the success dialog is not held up.
      void reloadActiveTab();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/already exists for this tenant/i.test(msg)) {
        setSpaceNameError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setSpaceSaving(null);
    }
  }

  async function handleCreateRate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const wasEdit = !!editingRate;
    try {
      unwrapFacilityResult(await saveFacilityRatePlanServer({
        ...(editingRate || {}),
        id: editingRate?.id ?? null,
        tenantId: editingRate?.tenantId || scopedTenantForCreate,
        facilitySpaceId: Number(rateForm.facilitySpaceId),
        rateType: rateForm.rateType as FacilityRatePlanDTO['rateType'],
        amount: Number(rateForm.amount) || 0,
        depositAmount: Number(rateForm.depositAmount) || 0,
        currency: editingRate?.currency || 'USD',
        label: rateForm.label || null,
        isActive: editingRate?.isActive ?? true,
      }));
      cancelEditRate();
      showSuccess(
        wasEdit ? 'Rate plan updated' : 'Rate plan saved',
        wasEdit
          ? 'The rate plan was updated successfully.'
          : 'The new rate plan was saved successfully.'
      );
      if (!wasEdit) setRatesPage(0);
      await reloadActiveTab();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleCreateBlackout(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const wasEdit = !!editingBlackout;
    const range = blackoutRangeFromForm(blackoutForm, blackoutTimezone(blackoutForm.facilitySpaceId));
    if (range.error) {
      setBlackoutFormError(range.error);
      return;
    }
    setBlackoutFormError(null);
    try {
      unwrapFacilityResult(await saveFacilityBlackoutServer({
        ...(editingBlackout || {}),
        id: editingBlackout?.id ?? null,
        tenantId: editingBlackout?.tenantId || scopedTenantForCreate,
        facilitySpaceId: blackoutForm.facilitySpaceId
          ? Number(blackoutForm.facilitySpaceId)
          : null,
        startAt: range.startIso,
        endAt: range.endIso,
        reason: blackoutForm.reason.trim() || null,
        allDay: blackoutForm.allDay,
      }));
      cancelEditBlackout();
      showSuccess(
        wasEdit ? 'Blackout updated' : 'Blackout saved',
        wasEdit
          ? 'The blackout was updated successfully.'
          : 'The new blackout was saved successfully.'
      );
      if (!wasEdit) setBlackoutsPage(0);
      await reloadActiveTab();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function requestDelete(resource: string, id: number, label: string) {
    setDeletePending({ resource, id, label });
  }

  async function executeDelete() {
    if (!deletePending) return;
    const { resource, id, label } = deletePending;
    setDeleting(true);
    setError(null);
    try {
      unwrapFacilityResult(await deleteFacilityRecordServer(resource, id));
      setDeletePending(null);
      showSuccess(
        `${label.charAt(0).toUpperCase()}${label.slice(1)} deleted`,
        `The ${label} was deleted successfully.`
      );
      await reloadActiveTab();
    } catch (err) {
      setDeletePending(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDeleting(false);
    }
  }

  const activeGuide = useMemo(
    () => TAB_GUIDES.find((g) => g.id === tab) ?? TAB_GUIDES[0],
    [tab]
  );

  const spaceNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of spaceOptions) {
      if (s.id != null) map.set(s.id, s.name);
    }
    return map;
  }, [spaceOptions]);

  function spaceLabel(id: number | null | undefined): string {
    if (id == null) return 'All spaces';
    return spaceNameById.get(id) ?? `Space #${id}`;
  }

  function openSpaceDetails(s: FacilitySpaceDTO) {
    setDetailView({
      title: `Space — ${s.name}`,
      rows: [
        { label: 'ID', value: formatDetailValue(s.id) },
        { label: 'Name', value: s.name },
        { label: 'Slug', value: s.slug },
        { label: 'Capacity', value: formatDetailValue(s.capacity) },
        { label: 'Timezone', value: normalizeFacilityTimezone(s.timezone) },
        { label: 'Payment flow', value: formatDetailValue(s.paymentFlowMode || 'OFF') },
        { label: 'Manual payment enabled', value: formatDetailValue(s.manualPaymentEnabled) },
        { label: 'Description', value: formatDetailValue(s.description) },
        { label: 'Address', value: formatDetailValue(s.addressText) },
        { label: 'Contact phone', value: formatDetailValue(s.contactPhone) },
        { label: 'Contact email', value: formatDetailValue(s.contactEmail) },
        { label: 'Active', value: formatDetailValue(s.isActive) },
        { label: 'Public', value: formatDetailValue(s.isPublic) },
        { label: 'Sort order', value: formatDetailValue(s.sortOrder) },
        { label: 'School facility ID', value: formatDetailValue(s.schoolFacilityId) },
        { label: 'Image URLs JSON', value: formatDetailValue(s.imageUrlsJson) },
        { label: 'Email header image', value: formatDetailValue(s.emailHeaderImageUrl) },
        { label: 'Gallery album ID', value: formatDetailValue(s.galleryAlbumId) },
        {
          label: 'Amenities',
          value:
            Array.isArray(s.amenityCodes) && s.amenityCodes.length > 0
              ? s.amenityCodes.join(', ')
              : '—',
        },
        { label: 'Tenant ID', value: s.tenantId },
        { label: 'Created', value: formatDetailDate(s.createdAt) },
        { label: 'Updated', value: formatDetailDate(s.updatedAt) },
      ],
    });
  }

  async function handleFacilityHeroUpload(file: File | null) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (PNG, JPG, JPEG, GIF, or WEBP).');
      if (facilityHeroFileInputRef.current) facilityHeroFileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_FACILITY_HERO_BYTES) {
      setError(`${IMAGE_TOO_LARGE_MESSAGE}.`);
      if (facilityHeroFileInputRef.current) facilityHeroFileInputRef.current.value = '';
      return;
    }
    setUploadingFacilityHero(true);
    try {
      const tenantIdForUpload =
        adminTenantId && adminTenantId !== '__all__' ? adminTenantId : undefined;
      if (!tenantIdForUpload) {
        throw new Error('Select a tenant on Admin Home before uploading the facility page banner.');
      }
      const staged = await stageFileIfLarge(file, tenantIdForUpload);
      const result = await uploadFacilityRentalsHeroImageServer(staged, tenantIdForUpload);
      setFacilityHeroUrl(result.url);
      if (result.settingsId != null) setFacilitySettingsId(result.settingsId);
      setUploadingFacilityHero(false);
      showSuccess(
        'Facility banner uploaded',
        'This image is the public page banner for every space. Space photos stay on the directory cards.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploadingFacilityHero(false);
      if (facilityHeroFileInputRef.current) facilityHeroFileInputRef.current.value = '';
    }
  }

  async function executeRemoveFacilityHero() {
    if (facilitySettingsId == null) {
      setFacilityHeroUrl('');
      return;
    }
    setError(null);
    setClearingImage(true);
    try {
      const tenantIdForClear =
        adminTenantId && adminTenantId !== '__all__' ? adminTenantId : undefined;
      await clearFacilityRentalsHeroImageServer(facilitySettingsId, tenantIdForClear);
      setFacilityHeroUrl('');
      showSuccess('Facility banner removed', 'Shared facility rentals banner was cleared.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setClearingImage(false);
      setImageDeletePending(null);
    }
  }

  async function handleSpaceHeaderUpload(file: File | null) {
    if (!file || editingSpace?.id == null) return;
    setError(null);
    setSpaceHeaderUploadError(null);
    if (!file.type.startsWith('image/')) {
      const msg = 'Please select an image file (PNG, JPG, JPEG, GIF, or WEBP).';
      setSpaceHeaderUploadError(msg);
      setError(msg);
      if (spaceHeaderFileInputRef.current) spaceHeaderFileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_SPACE_HEADER_BYTES) {
      const msg = `${IMAGE_TOO_LARGE_MESSAGE}.`;
      setSpaceHeaderUploadError(msg);
      setError(msg);
      if (spaceHeaderFileInputRef.current) spaceHeaderFileInputRef.current.value = '';
      return;
    }
    setUploadingSpaceHeader(true);
    try {
      const tenantIdForUpload =
        adminTenantId && adminTenantId !== '__all__' ? adminTenantId : undefined;
      if (!tenantIdForUpload) {
        throw new Error('Select a tenant on Admin Home before uploading a space header image.');
      }
      // Stage files over ~4MB so they skip the Next/Amplify request-body cap (same as facility banner).
      const staged = await stageFileIfLarge(file, tenantIdForUpload);
      const updated = await uploadFacilitySpaceEmailHeaderImageServer(
        editingSpace.id,
        staged,
        tenantIdForUpload
      );
      const url = updated.emailHeaderImageUrl?.trim() || '';
      if (!url) {
        throw new Error('Upload succeeded but no space header image URL was returned.');
      }
      setSpaceForm((p) => ({ ...p, emailHeaderImageUrl: url }));
      setEditingSpace((prev) => (prev ? { ...prev, ...updated, emailHeaderImageUrl: url } : prev));
      setSpaceHeaderUploadError(null);
      setUploadingSpaceHeader(false);
      showSuccess('Space image uploaded', 'The space image was uploaded and saved.');
      await reloadActiveTab();
      // Keep form thumbnail after list reload (list may omit the URL field).
      setSpaceForm((p) => ({ ...p, emailHeaderImageUrl: url }));
      setEditingSpace((prev) => (prev ? { ...prev, emailHeaderImageUrl: url } : prev));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSpaceHeaderUploadError(msg);
      setError(msg);
    } finally {
      setUploadingSpaceHeader(false);
      if (spaceHeaderFileInputRef.current) spaceHeaderFileInputRef.current.value = '';
    }
  }

  async function executeRemoveSpaceHeaderImage() {
    if (editingSpace?.id == null) {
      setSpaceForm((p) => ({ ...p, emailHeaderImageUrl: '' }));
      setSpaceHeaderUploadError(null);
      setImageDeletePending(null);
      return;
    }
    setError(null);
    setSpaceHeaderUploadError(null);
    setClearingImage(true);
    try {
      const updated = await clearFacilitySpaceEmailHeaderImageServer(
        editingSpace.id,
        editingSpace.tenantId
      );
      setSpaceForm((p) => ({ ...p, emailHeaderImageUrl: '' }));
      setEditingSpace((prev) =>
        prev ? { ...prev, ...updated, emailHeaderImageUrl: '' } : prev
      );
      showSuccess('Cover image removed', 'Space cover / email header image was cleared.');
      await reloadActiveTab();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setClearingImage(false);
      setImageDeletePending(null);
    }
  }

  function openRateDetails(r: FacilityRatePlanDTO) {
    setDetailView({
      title: `Rate plan — ${r.label || r.rateType}`,
      rows: [
        { label: 'ID', value: formatDetailValue(r.id) },
        { label: 'Space', value: spaceLabel(r.facilitySpaceId) },
        { label: 'Space ID', value: formatDetailValue(r.facilitySpaceId) },
        { label: 'Rate type', value: r.rateType },
        { label: 'Label', value: formatDetailValue(r.label) },
        { label: 'Amount', value: formatMoney(Number(r.amount), r.currency || 'USD') },
        { label: 'Deposit', value: formatMoney(Number(r.depositAmount), r.currency || 'USD') },
        { label: 'Currency', value: r.currency || 'USD' },
        { label: 'Min hours', value: formatDetailValue(r.minHours) },
        { label: 'Active', value: formatDetailValue(r.isActive !== false) },
        { label: 'Tenant ID', value: r.tenantId },
        { label: 'Created', value: formatDetailDate(r.createdAt) },
        { label: 'Updated', value: formatDetailDate(r.updatedAt) },
      ],
    });
  }

  function openBlackoutDetails(b: FacilityBlackoutDTO) {
    setDetailView({
      title: `Blackout #${b.id ?? ''}`,
      rows: [
        { label: 'ID', value: formatDetailValue(b.id) },
        { label: 'Space', value: spaceLabel(b.facilitySpaceId) },
        { label: 'Space ID', value: formatDetailValue(b.facilitySpaceId) },
        { label: 'Start', value: formatDetailDate(b.startAt) },
        { label: 'End', value: formatDetailDate(b.endAt) },
        { label: 'All day', value: formatDetailValue(b.allDay) },
        { label: 'Reason', value: formatDetailValue(b.reason) },
        { label: 'Tenant ID', value: b.tenantId },
        { label: 'Created', value: formatDetailDate(b.createdAt) },
        { label: 'Updated', value: formatDetailDate(b.updatedAt) },
      ],
    });
  }

  function bookingDetailRows(b: FacilityBookingDTO): DetailRow[] {
    return [
      { label: 'ID', value: formatDetailValue(b.id) },
      { label: 'Status', value: b.status },
      { label: 'Space', value: spaceLabel(b.facilitySpaceId) },
      { label: 'Space ID', value: formatDetailValue(b.facilitySpaceId) },
      { label: 'Rate plan ID', value: formatDetailValue(b.ratePlanId) },
      { label: 'Requester name', value: b.requesterName },
      { label: 'Requester email', value: b.requesterEmail },
      { label: 'Requester phone', value: formatDetailValue(b.requesterPhone) },
      { label: 'Organization', value: formatDetailValue(b.organizationName) },
      { label: 'Purpose', value: formatDetailValue(b.purpose) },
      { label: 'Start', value: formatDetailDate(b.startAt) },
      { label: 'End', value: formatDetailDate(b.endAt) },
      { label: 'Quoted amount', value: formatMoney(Number(b.quotedAmount), b.currency || 'USD') },
      { label: 'Deposit amount', value: formatMoney(Number(b.depositAmount), b.currency || 'USD') },
      { label: 'Currency', value: b.currency || 'USD' },
      { label: 'Deposit due', value: formatDetailDate(b.depositDueAt) },
      { label: 'Stripe payment intent', value: formatDetailValue(b.stripePaymentIntentId) },
      { label: 'Stripe charge', value: formatDetailValue(b.stripeChargeId) },
      { label: 'Admin notes', value: formatDetailValue(b.adminNotes) },
      { label: 'User profile ID', value: formatDetailValue(b.userProfileId) },
      { label: 'Answers JSON', value: formatDetailValue(b.answersJson) },
      { label: 'Tenant ID', value: b.tenantId },
      { label: 'Created', value: formatDetailDate(b.createdAt) },
      { label: 'Updated', value: formatDetailDate(b.updatedAt) },
    ];
  }

  function openBookingDetails(b: FacilityBookingDTO) {
    setDetailView({
      title: `Booking #${b.id ?? ''} — ${b.requesterName}`,
      rows: bookingDetailRows(b),
      booking: b,
    });
  }

  function switchTab(next: Tab, spaceId?: number | null) {
    setError(null);
    if (spaceId != null) setCalendarSpaceId(Number(spaceId));
    router.push(buildFacilitiesHref(next, spaceId !== undefined ? spaceId : calendarSpaceId), {
      scroll: false,
    });
  }

  const exportPageHref = useMemo(() => {
    const params = new URLSearchParams(queryString);
    params.delete('tab');
    params.delete('spaceId');
    const qs = params.toString();
    return qs ? `/admin/facilities/export?${qs}` : '/admin/facilities/export';
  }, [queryString]);

  const manualPaymentsHref = useMemo(() => {
    const params = new URLSearchParams(queryString);
    params.delete('tab');
    params.delete('spaceId');
    const qs = params.toString();
    return qs ? `/admin/facility-manual-payments?${qs}` : '/admin/facility-manual-payments';
  }, [queryString]);

  const searchActions = (
    <FacilityActionButton type="submit" color="teal" title="Search" iconPath={ICONS.search}>
      Search
    </FacilityActionButton>
  );

  const facilityBannerCard = (
    <div className="sticky top-[4.5rem] z-20 bg-white rounded-xl shadow p-6 space-y-3 mb-6 border border-sky-100">
      <h2 className="font-semibold text-lg">Facility page banner</h2>
      <p className="text-sm text-gray-600">
        Page banner for every space on the public facility rentals page. Upload once for this
        tenant. This image is not a space photo. Per-space images stay on directory cards and emails.
      </p>
      <p className="text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
        <span className="font-semibold">Recommended size:</span> 1500×250 px (6:1 wide, short
        strip). Keep important text and buildings in the middle band — the public page shows this
        strip edge-to-edge under the site header and trims the top and bottom on narrow screens.
      </p>
      {facilityBannerNeedsTenant ? (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Select a specific tenant on Admin Home to upload or clear the facility banner.
        </p>
      ) : facilityHeroUrl ? (
        <div className="space-y-3">
          <div className="p-4 bg-gray-50 border border-gray-300 rounded-lg inline-block max-w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={facilityHeroUrl}
              alt="Facility rentals banner"
              className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300 object-contain"
            />
            <a
              href={facilityHeroUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-blue-600 hover:text-blue-800 underline text-xs mt-2 break-all"
            >
              {facilityHeroUrl}
            </a>
          </div>
          <button
            type="button"
            onClick={() => setImageDeletePending('facility-hero')}
            className="flex-shrink-0 h-14 px-5 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105"
            title="Remove facility banner"
            aria-label="Remove facility banner"
          >
            <svg className="w-7 h-7 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
            <span className="font-semibold text-red-700">Remove banner</span>
          </button>
        </div>
      ) : (
        <div>
          <input
            ref={facilityHeroFileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/gif,image/webp"
            className="hidden"
            disabled={uploadingFacilityHero}
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              void handleFacilityHeroUpload(file);
            }}
          />
          <button
            type="button"
            disabled={uploadingFacilityHero}
            onClick={() => facilityHeroFileInputRef.current?.click()}
            className="w-full aspect-[6/1] min-h-[7rem] border-2 border-dashed border-gray-300 hover:border-blue-500 rounded-lg p-3 flex flex-col items-center justify-center text-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Upload facility page banner"
          >
            <div className="flex-shrink-0 w-14 h-14 rounded-xl mx-auto mb-2 bg-gray-100 flex items-center justify-center">
              <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                />
              </svg>
            </div>
            <p className="text-sm text-gray-600">
              {uploadingFacilityHero
                ? 'Uploading…'
                : `Click to upload the facility page banner (PNG, JPG, GIF, WEBP · max ${IMAGE_MAX_LABEL})`}
            </p>
            {!uploadingFacilityHero ? (
              <p className="text-xs text-gray-500 mt-1">
                Ideal: 1500×250 px · 6:1 (this box has the same shape as the banner)
              </p>
            ) : null}
          </button>
        </div>
      )}
    </div>
  );

  const renderBookingListActions = (b: FacilityBookingDTO, compact = false) => (
    <div className="flex flex-col gap-2">
      {b.status === 'REQUESTED' && (
        <div className="flex flex-wrap gap-3">
          <FacilityActionButton
            color="green"
            title="Approve booking"
            iconPath={ICONS.check}
            onClick={async () => {
              if (!b.id) return;
              try {
                await approveFacilityBookingServer(b.id);
                showSuccess('Booking approved', `Booking #${b.id} was approved successfully.`);
                await reloadActiveTab();
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
              }
            }}
          >
            Approve
          </FacilityActionButton>
          <FacilityActionButton
            color="orange"
            title="Deny booking"
            iconPath={ICONS.x}
            onClick={async () => {
              if (!b.id) return;
              try {
                await denyFacilityBookingServer(b.id);
                showSuccess('Booking denied', `Booking #${b.id} was denied.`);
                await reloadActiveTab();
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
              }
            }}
          >
            Deny
          </FacilityActionButton>
        </div>
      )}
      {b.status === 'DEPOSIT_PENDING' &&
        (() => {
          const space = spaces.find((s) => Number(s.id) === Number(b.facilitySpaceId));
          const mode = space?.paymentFlowMode || 'OFF';
          const manualLike =
            mode === 'MANUAL_ONLY' ||
            mode === 'HYBRID' ||
            !!space?.manualPaymentEnabled ||
            !space;
          return manualLike ? (
            <FacilityActionButton
              color="emerald"
              title="Mark deposit received"
              iconPath={ICONS.check}
              onClick={async () => {
                if (!b.id) return;
                try {
                  const result = await markFacilityDepositReceivedServer(b.id, adminTenantId);
                  showSuccess(
                    'Deposit marked received',
                    result.paymentsUpdated > 0
                      ? `Updated ${result.paymentsUpdated} manual payment(s); booking #${b.id} confirmed.`
                      : `Booking #${b.id} confirmed (no open manual payment rows).`
                  );
                  await reloadActiveTab();
                } catch (err) {
                  setError(err instanceof Error ? err.message : String(err));
                }
              }}
            >
              Mark deposit received
            </FacilityActionButton>
          ) : null;
        })()}
      <FacilityActionButton
        color="teal"
        title="View on calendar"
        iconPath={ICONS.calendar}
        href={buildFacilitiesHref('calendar', b.facilitySpaceId)}
        onClick={() => {
          if (b.facilitySpaceId != null) setCalendarSpaceId(Number(b.facilitySpaceId));
        }}
      >
        View on calendar
      </FacilityActionButton>
      <AdminTableActionButtons
        showLabels
        size={compact ? 'compact' : 'large'}
        onView={() => openBookingDetails(b)}
        onEdit={() => openBookingDetails(b)}
        onDelete={() => b.id && requestDelete('facility-bookings', b.id, 'booking')}
        viewTitle="View booking details"
        editTitle="Edit booking status"
        deleteTitle="Delete booking"
      />
    </div>
  );

  const renderBookingMobileCard = (b: FacilityBookingDTO) => (
    <article
      key={b.id}
      className="rounded-xl border-2 border-cyan-200 bg-white shadow-sm p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="min-w-0 flex-1">
          <h4 className="text-base font-bold text-gray-900 break-words">{b.requesterName}</h4>
          <p className="text-sm text-gray-500 break-all">{b.requesterEmail}</p>
        </div>
        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-cyan-50 text-cyan-800 shrink-0">
          {b.status}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
        <div className="col-span-2">
          <dt className="text-xs font-semibold text-cyan-800 uppercase">Space</dt>
          <dd>{spaceLabel(b.facilitySpaceId)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs font-semibold text-cyan-800 uppercase">Organization</dt>
          <dd>{b.organizationName || '—'}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs font-semibold text-cyan-800 uppercase">Schedule</dt>
          <dd>
            {new Date(b.startAt).toLocaleString()}
            <span className="block text-xs text-gray-500">→ {new Date(b.endAt).toLocaleString()}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-cyan-800 uppercase">Quote</dt>
          <dd>{formatMoney(Number(b.quotedAmount), b.currency || 'USD')}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-cyan-800 uppercase">Deposit</dt>
          <dd>{formatMoney(Number(b.depositAmount), b.currency || 'USD')}</dd>
        </div>
        {b.purpose ? (
          <div className="col-span-2">
            <dt className="text-xs font-semibold text-cyan-800 uppercase">Purpose</dt>
            <dd className="line-clamp-2">{b.purpose}</dd>
          </div>
        ) : null}
      </dl>
      {renderBookingListActions(b, true)}
    </article>
  );

  return (
    <div>
      {facilityBannerCard}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4 mb-6">
        {TAB_GUIDES.map((t) => {
          const active = tab === t.id;
          const tc = ACTION_COLOR[TAB_COLOR[t.id]];
          return (
            <Link
              key={t.id}
              href={buildFacilitiesHref(t.id)}
              className={`relative flex-shrink-0 h-20 sm:h-24 px-5 sm:px-8 rounded-2xl font-semibold text-base sm:text-xl flex items-center justify-center gap-3 sm:gap-4 transition-all duration-300 hover:scale-105 shadow-md cursor-pointer ${
                active
                  ? `${tc.activeBtn} ring-4 ${tc.ring} shadow-xl scale-[1.03] outline outline-2 outline-offset-2 outline-white`
                  : `${tc.btn} ${tc.text} opacity-90`
              }`}
              aria-current={active ? 'page' : undefined}
              title={
                active
                  ? `${t.label} — currently selected`
                  : `${t.label} (right-click to open in new tab)`
              }
              aria-label={active ? `${t.label} (selected)` : t.label}
              onClick={() => setError(null)}
            >
              {active ? (
                <span
                  className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md ring-2 ring-emerald-400"
                  title="Selected"
                  aria-hidden="true"
                >
                  <IconSvg path={ICONS.check} className="w-5 h-5 text-emerald-600" />
                </span>
              ) : null}
              <div
                className={`flex-shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center ${
                  active ? 'bg-white/30 ring-2 ring-white/60' : tc.iconBg
                }`}
              >
                <IconSvg
                  path={TAB_ICON_PATH[t.id]}
                  className={`w-9 h-9 sm:w-10 sm:h-10 ${active ? 'text-white' : tc.icon}`}
                />
              </div>
              <span className="flex flex-col items-start leading-tight">
                <span>{t.label}</span>
                {active ? (
                  <span className="text-xs sm:text-sm font-medium text-white/90 mt-0.5">
                    Working on this
                  </span>
                ) : null}
              </span>
            </Link>
          );
        })}
        <FacilityActionButton
          color="indigo"
          title="Refresh"
          iconPath={ICONS.refresh}
          onClick={() => void reloadActiveTab()}
          className="ml-auto"
        >
          Refresh
        </FacilityActionButton>
      </div>

      <div className="mb-6 rounded-2xl border-2 border-cyan-300 bg-gradient-to-r from-cyan-50 via-sky-50 to-teal-50 px-5 py-5 sm:px-6 sm:py-6 flex gap-4 items-start shadow-sm">
        <div className="flex-shrink-0 mt-0.5">
          <AdminHelpDialog
            title={activeGuide.helpTitle}
            ariaLabel={`${activeGuide.label} usage help`}
            label="Help"
            accent="teal"
            customContent={<TabHelpContent steps={activeGuide.helpSteps} />}
          />
        </div>
        <div className="min-w-0">
          <p
            className={`font-bold text-cyan-950 mb-1.5 flex flex-wrap items-center gap-2 ${
              tab === 'spaces' ? 'text-2xl sm:text-3xl tracking-tight' : 'text-lg sm:text-xl'
            }`}
          >
            {activeGuide.label}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-1 border border-emerald-300">
              <IconSvg path={ICONS.check} className="w-3.5 h-3.5" />
              Selected
            </span>
          </p>
          <p className="text-sm sm:text-base text-cyan-900/90 leading-relaxed">{activeGuide.summary}</p>
          {tab === 'spaces' ? (
            <p className="mt-2 text-sm sm:text-base text-cyan-950 leading-relaxed" data-testid="spaces-list-hint">
              Your saved spaces are listed in a table at the bottom of this page (Spaces list), with View,
              Edit and Delete for each one.{' '}
              <a
                href="#spaces-list"
                className="font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('spaces-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                Jump to the spaces list ↓
              </a>
            </p>
          ) : null}
        </div>
      </div>

      {loading && <p className="text-gray-500 mb-4">Loading…</p>}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      {tab === 'spaces' && (
        <div id="spaces-section" className="space-y-6">
          <div className={SPACES_PANEL_SHELL}>
            <div className={SPACES_PANEL_ACCENT} aria-hidden />
            <form
              ref={spacesFormRef}
              id="spaces-form"
              onSubmit={handleCreateSpace}
              className={`relative scroll-mt-[130px] rounded-xl p-6 sm:p-8 space-y-4 border-2 transition-all duration-300 ${SPACES_FORM_BEVEL} ${
                editingSpace
                  ? 'bg-gradient-to-br from-indigo-50 via-white to-sky-50 border-indigo-400 ring-2 ring-indigo-200/80'
                  : 'bg-gradient-to-br from-teal-50/90 via-white to-cyan-50 border-teal-400 ring-2 ring-teal-100/70'
              }`}
            >
            <div
              className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${
                editingSpace ? 'border-indigo-200/80' : 'border-teal-200/80'
              }`}
            >
              <div className="min-w-0">
                <h2
                  className={`font-bold tracking-tight ${
                    editingSpace
                      ? 'text-2xl sm:text-3xl text-indigo-950'
                      : 'text-2xl sm:text-3xl text-teal-950'
                  }`}
                >
                  {editingSpace ? `Edit space #${editingSpace.id}` : 'Add space'}
                </h2>
                {editingSpace ? (
                  <p className="mt-1 text-sm font-medium text-indigo-700">
                    You are editing this space — changes save when you click Update space.
                  </p>
                ) : (
                  <p className="mt-1 text-sm font-medium text-teal-700">
                    Create a new bookable space for this facility campus.
                  </p>
                )}
              </div>
              {editingSpace ? (
                <FacilityActionButton
                  color="rose"
                  title="Cancel edit"
                  iconPath={ICONS.cancel}
                  onClick={cancelEditSpace}
                >
                  Cancel edit
                </FacilityActionButton>
              ) : null}
            </div>
            <p className="text-sm text-gray-600">
              Name, address, capacity, timezone, payment mode, and description. New spaces default to{' '}
              <strong>active</strong> and <strong>public</strong>. The timezone drives the public
              availability calendar. Stripe modes are reserved for later.
            </p>
            <div>
              <FieldLabel
                htmlFor="space-name"
                label="Name"
                samples="Parish Hall, Banquet Hall, Conference Room"
              />
              <input
                id="space-name"
                className={`w-full border rounded-xl px-4 py-3 ${
                  spaceNameError
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-400 focus:border-blue-500'
                }`}
                placeholder="e.g. Parish Hall"
                value={spaceForm.name}
                onChange={(e) => {
                  const name = e.target.value;
                  if (spaceNameError) {
                    setSpaceNameError(validateSpaceName(name));
                  }
                  setSpaceForm((p) => ({
                    ...p,
                    name,
                    ...(!editingSpace && !spaceSlugManual
                      ? { slug: slugify(name) }
                      : {}),
                  }));
                }}
                onBlur={() => setSpaceNameError(validateSpaceName(spaceForm.name))}
              />
              <p className="mt-1 text-xs text-gray-600">
                Must be unique within this tenant (case-insensitive).
              </p>
              {spaceNameError ? (
                <div className="text-red-500 text-sm mt-1" data-testid="space-name-error">
                  {spaceNameError}
                </div>
              ) : null}
            </div>
            <div>
              <FieldLabel
                htmlFor="space-slug"
                label="Slug"
                samples="parish-hall, banquet-hall"
              />
              <input
                id="space-slug"
                className="w-full border border-gray-400 rounded-xl px-4 py-3 font-mono text-sm"
                placeholder="e.g. parish-hall"
                value={spaceForm.slug}
                onChange={(e) => {
                  setSpaceSlugManual(true);
                  setSpaceForm((p) => ({ ...p, slug: e.target.value }));
                }}
                onBlur={() => {
                  setSpaceForm((p) => ({
                    ...p,
                    slug: slugify(p.slug || p.name) || 'space',
                  }));
                }}
              />
              <p className="mt-1 text-xs text-gray-500">
                URL-safe id for this space (unique per tenant). On create, a suffix like{' '}
                <span className="font-mono">-2</span> is added automatically if the slug
                is already taken.
              </p>
            </div>
            <div>
              <FieldLabel
                htmlFor="space-address"
                label="Address / location *"
                samples="Kerala Center of New Jersey (KCNJ), Parsippany, NJ"
              />
              <input
                id="space-address"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. Kerala Center of New Jersey (KCNJ), Parsippany, NJ"
                value={spaceForm.addressText}
                onChange={(e) => {
                  setSpaceFieldErrors((p) => ({ ...p, addressText: undefined }));
                  setSpaceForm((p) => ({ ...p, addressText: e.target.value }));
                }}
              />
              {spaceFieldErrors.addressText ? (
                <p className="text-red-600 text-sm mt-1" data-testid="space-address-error">{spaceFieldErrors.addressText}</p>
              ) : null}
              <p className="mt-1 text-xs text-gray-500">
                Shown on the public booking form and in booking / payment confirmation emails.
              </p>
            </div>
            <div>
              <FieldLabel htmlFor="space-contact-phone" label="Contact phone" samples="(973) 555-0123" />
              <input
                id="space-contact-phone"
                type="tel"
                maxLength={50}
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. (973) 555-0123"
                value={spaceForm.contactPhone}
                onChange={(e) => setSpaceForm((p) => ({ ...p, contactPhone: e.target.value }))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="space-contact-email" label="Contact email *" samples="facilities@example.org" />
              <input
                id="space-contact-email"
                type="email"
                maxLength={255}
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. facilities@example.org"
                value={spaceForm.contactEmail}
                onChange={(e) => {
                  setSpaceFieldErrors((p) => ({ ...p, contactEmail: undefined }));
                  setSpaceForm((p) => ({ ...p, contactEmail: e.target.value }));
                }}
              />
              {spaceFieldErrors.contactEmail ? (
                <p className="text-red-600 text-sm mt-1" data-testid="space-contact-email-error">{spaceFieldErrors.contactEmail}</p>
              ) : null}
            </div>
            <div>
              <FieldLabel htmlFor="space-capacity" label="Capacity *" samples="50, 100, 200" />
              <input
                id="space-capacity"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. 150"
                value={spaceForm.capacity}
                onChange={(e) => {
                  setSpaceFieldErrors((p) => ({ ...p, capacity: undefined }));
                  setSpaceForm((p) => ({ ...p, capacity: e.target.value }));
                }}
              />
              {spaceFieldErrors.capacity ? (
                <p className="text-red-600 text-sm mt-1" data-testid="space-capacity-error">{spaceFieldErrors.capacity}</p>
              ) : null}
            </div>
            <div>
              <FieldLabel
                htmlFor="space-timezone"
                label="Timezone"
                samples="America/New_York, America/Chicago, America/Los_Angeles"
              />
              <select
                id="space-timezone"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                value={spaceForm.timezone}
                onChange={(e) => setSpaceForm((p) => ({ ...p, timezone: e.target.value }))}
                required
              >
                {FACILITY_TIMEZONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel
                htmlFor="space-payment-flow"
                label="Payment flow"
                samples="Off, Manual only, Stripe only, Hybrid"
              />
              <select
                id="space-payment-flow"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                value={spaceForm.paymentFlowMode}
                onChange={(e) =>
                  setSpaceForm((p) => ({
                    ...p,
                    paymentFlowMode: e.target.value as FacilityPaymentFlowMode,
                  }))
                }
              >
                <option value="OFF">Off (no deposit collection UI)</option>
                <option value="MANUAL_ONLY">Manual only (Zelle / Venmo / cash / check)</option>
                <option value="STRIPE_ONLY">Stripe only (card deposit intent)</option>
                <option value="HYBRID">Hybrid (manual + Stripe)</option>
              </select>
              <p className="mt-2 text-xs text-gray-600">
                Manual only / Hybrid enable Configure Payment Methods. Stripe only / Hybrid (Stripe side) use
                create-deposit-intent. Off blocks both until you choose a mode.
              </p>
            </div>
            <div>
              <FieldLabel
                htmlFor="space-description"
                label="Description"
                samples="Seats 200 with stage and AV, Classroom with projector"
              />
              <textarea
                id="space-description"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. Seats 200 with stage and AV"
                value={spaceForm.description}
                onChange={(e) => setSpaceForm((p) => ({ ...p, description: e.target.value }))}
                rows={3}
              />
            </div>
            <div className="border-t border-gray-200 pt-4 space-y-3">
              <h3 className="text-sm font-semibold text-gray-900">Photo gallery album</h3>
              <p className="text-xs text-gray-600">
                Link a tenant gallery album so renters can see walkthrough photos. Manage album
                photos under Admin → Gallery → Albums.
              </p>
              <select
                id="space-gallery-album"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                value={spaceForm.galleryAlbumId}
                onChange={(e) =>
                  setSpaceForm((p) => ({ ...p, galleryAlbumId: e.target.value }))
                }
              >
                <option value="">No album</option>
                {galleryAlbums.map((album) => (
                  <option key={album.id!} value={String(album.id)}>
                    {album.title || `Album #${album.id}`}
                    {album.isPublic === false ? ' (private)' : ''}
                  </option>
                ))}
              </select>
              {spaceForm.galleryAlbumId ? (
                <Link
                  href={`/admin/gallery/albums/${spaceForm.galleryAlbumId}/media`}
                  className="inline-flex text-sm text-blue-700 hover:text-blue-900 underline"
                >
                  Manage album media
                </Link>
              ) : null}
            </div>
            <div className="border-t border-gray-200 pt-4 space-y-3">
              <h3 className="text-sm font-semibold text-gray-900">Amenities</h3>
              <p className="text-xs text-gray-600">
                Select facilities available in this space (shown as chips on the public directory).
              </p>
              {amenityCatalog.length === 0 ? (
                <p className="text-sm text-gray-500">No amenity catalog loaded.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {amenityCatalog.map((item) => {
                    const checked = spaceForm.amenityCodes.includes(item.code);
                    return (
                      <label
                        key={item.code}
                        className="flex items-start gap-2 rounded-lg border border-gray-300 px-3 py-2 cursor-pointer hover:bg-gray-50"
                      >
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={checked}
                          onChange={() => toggleSpaceAmenity(item.code)}
                        />
                        <span>
                          <span className="text-sm font-medium text-gray-900">{item.label}</span>
                          {item.hint ? (
                            <span className="block text-xs text-gray-500">{item.hint}</span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="border-t border-gray-200 pt-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">Space email / hero image</h3>
              <p className="text-xs text-gray-600 mb-3">
                Per-space image for directory cards and booking emails. The public page banner uses
                the facility branding image above, not this file. Emails fall back to that banner,
                then the tenant email header. Save the space first, then upload while editing.
              </p>
              <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mb-3">
                <span className="font-semibold">Recommended size:</span> 800×500 px (16:10), at least
                600×375 px. JPG or WebP under about 300 KB. It is shown on the public space card
                (cropped to 16:10, keep the subject centered) and as the booking email header.
              </p>
              <input
                ref={spaceHeaderFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/gif,image/webp"
                className="hidden"
                disabled={uploadingSpaceHeader || editingSpace?.id == null}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  void handleSpaceHeaderUpload(file);
                }}
              />
              {(spaceForm.emailHeaderImageUrl.trim() ||
                editingSpace?.emailHeaderImageUrl?.trim()) ? (
                <div className="space-y-3">
                  <div className="relative w-full h-auto rounded-lg overflow-hidden bg-gray-50 border border-gray-300 p-4 max-w-full inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        spaceForm.emailHeaderImageUrl.trim() ||
                        editingSpace?.emailHeaderImageUrl?.trim() ||
                        ''
                      }
                      alt="Space cover / email header"
                      referrerPolicy="no-referrer"
                      className="w-full h-auto max-h-56 object-contain rounded-lg border border-gray-300"
                      style={{ backgroundColor: 'transparent' }}
                    />
                    <a
                      href={
                        spaceForm.emailHeaderImageUrl.trim() ||
                        editingSpace?.emailHeaderImageUrl?.trim() ||
                        '#'
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-blue-600 hover:text-blue-800 underline text-xs mt-2 break-all"
                    >
                      {spaceForm.emailHeaderImageUrl.trim() ||
                        editingSpace?.emailHeaderImageUrl?.trim()}
                    </a>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={uploadingSpaceHeader || editingSpace?.id == null}
                      onClick={() => {
                        setSpaceHeaderUploadError(null);
                        spaceHeaderFileInputRef.current?.click();
                      }}
                      className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 px-6 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Replace image"
                      aria-label="Replace image"
                    >
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                        <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                          />
                        </svg>
                      </div>
                      <span className="font-semibold text-blue-700">
                        {uploadingSpaceHeader ? 'Uploading…' : 'Replace image'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageDeletePending('space-header')}
                      className="flex-shrink-0 h-14 px-5 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-2 transition-all duration-300 hover:scale-105"
                      title="Remove cover image"
                      aria-label="Remove cover image"
                    >
                      <svg className="w-7 h-7 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
            <span className="font-semibold text-red-700">Remove image</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    disabled={uploadingSpaceHeader || editingSpace?.id == null}
                    onClick={() => {
                      setSpaceHeaderUploadError(null);
                      spaceHeaderFileInputRef.current?.click();
                    }}
                    className="w-full max-w-sm aspect-[16/10] border-2 border-dashed border-gray-300 hover:border-blue-500 rounded-lg p-4 flex flex-col items-center justify-center text-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title={
                      editingSpace?.id == null
                        ? 'Save the space first, then edit to upload a header image'
                        : 'Upload email header image'
                    }
                  >
                    <div className="flex-shrink-0 w-14 h-14 rounded-xl mx-auto mb-2 bg-gray-100 flex items-center justify-center">
                      <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                        />
                      </svg>
                    </div>
                    <p className="text-sm text-gray-600">
                      {uploadingSpaceHeader
                        ? 'Uploading…'
                        : editingSpace?.id == null
                          ? 'Save space first, then edit to upload'
                          : `Click to upload header image (PNG, JPG, GIF, WEBP · max ${IMAGE_MAX_LABEL})`}
                    </p>
                    {!uploadingSpaceHeader && editingSpace?.id != null ? (
                      <p className="text-xs text-gray-500 mt-2">
                        Ideal: 800×500 px · 16:10 (same shape as the public space card)
                      </p>
                    ) : null}
                  </button>
                </div>
              )}
              {spaceHeaderUploadError ? (
                <div className="mt-3 p-3 bg-red-50 border border-red-300 rounded-lg">
                  <p className="text-sm font-medium text-red-700">{spaceHeaderUploadError}</p>
                </div>
              ) : null}
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-3">
                <FacilityActionButton
                  type="submit"
                  color={editingSpace ? 'blue' : 'emerald'}
                  title={editingSpace ? 'Update space' : 'Save space'}
                  iconPath={editingSpace ? ICONS.update : ICONS.save}
                  disabled={spaceSaving !== null}
                >
                  {spaceSaving === 'update'
                    ? 'Updating…'
                    : spaceSaving === 'create'
                      ? 'Saving…'
                      : editingSpace
                        ? 'Update space'
                        : 'Save space'}
                </FacilityActionButton>
              </div>
              {editingSpace?.id != null &&
              spaceForm.paymentFlowMode !== 'OFF' &&
              spaceForm.paymentFlowMode !== 'STRIPE_ONLY' ? (
                <div className="flex flex-col gap-2 w-full">
                  {spacePaymentMethodsStatus?.loading ? (
                    <p className="text-sm text-gray-600 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                      Checking payment methods…
                    </p>
                  ) : spacePaymentMethodsStatus && spacePaymentMethodsStatus.enabledCount > 0 ? (
                    <p className="text-sm text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
                      Payment methods are configured ({spacePaymentMethodsStatus.enabledCount}{' '}
                      enabled). Open Configure Payment Methods to review or update Zelle, Venmo,
                      cash, or check.
                    </p>
                  ) : (
                    <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      Payment methods are not configured yet. Configure at least one method so
                      renters can pay deposits when Payment flow is Manual only or Hybrid.
                    </p>
                  )}
                  <FacilityActionButton
                    color="teal"
                    title="Configure Payment Methods"
                    iconPath={ICONS.currency}
                    href={`/admin/facilities/spaces/${editingSpace.id}/manual-payment-methods${queryString ? `?${queryString}` : ''}`}
                  >
                    Configure Payment Methods
                  </FacilityActionButton>
                </div>
              ) : null}
            </div>
          </form>
          </div>

          <div className="rounded-xl border-2 border-amber-300/80 bg-gradient-to-br from-amber-50 via-orange-50/80 to-violet-50 p-4 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_4px_14px_-4px_rgba(180,83,9,0.2)]">
            <p className="text-sm font-semibold text-amber-900 mb-3">Search spaces</p>
            <form
              className="flex flex-col sm:flex-row flex-wrap gap-4 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setSpacesPage(0);
                setSpacesSearch({ ...spacesDraft });
              }}
            >
              <SearchTextField
                id="spaces-q"
                label="All fields"
                samples="Parish Hall, parish-hall, main auditorium"
                value={spacesDraft.q}
                onChange={(v) => setSpacesDraft((p) => ({ ...p, q: v }))}
                onClear={() => setSpacesDraft((p) => ({ ...p, q: '' }))}
                placeholder="Search name, slug, description, address…"
                clearLabel="Clear all-fields search"
              />
              <SearchTextField
                id="spaces-name"
                label="Name"
                samples="Parish Hall, Banquet Hall, Conference Room"
                value={spacesDraft.name}
                onChange={(v) => setSpacesDraft((p) => ({ ...p, name: v }))}
                onClear={() => setSpacesDraft((p) => ({ ...p, name: '' }))}
                placeholder="Search by name"
                clearLabel="Clear name search"
              />
              <SearchTextField
                id="spaces-slug"
                label="Slug"
                samples="parish-hall, banquet-hall, conference-room"
                value={spacesDraft.slug}
                onChange={(v) => setSpacesDraft((p) => ({ ...p, slug: v }))}
                onClear={() => setSpacesDraft((p) => ({ ...p, slug: '' }))}
                placeholder="Search by slug"
                clearLabel="Clear slug search"
              />
              <SearchTextField
                id="spaces-description"
                label="Description"
                samples="seats 200, stage and AV, classroom with projector"
                value={spacesDraft.description}
                onChange={(v) => setSpacesDraft((p) => ({ ...p, description: v }))}
                onClear={() => setSpacesDraft((p) => ({ ...p, description: '' }))}
                placeholder="Search by description"
                clearLabel="Clear description search"
              />
              <div className="flex flex-wrap gap-3">
                {searchActions}
                <FacilityActionButton
                  color="fuchsia"
                  title="Clear search"
                  iconPath={ICONS.clear}
                  onClick={() => {
                    setSpacesDraft(EMPTY_SPACES_SEARCH);
                    setSpacesSearch(EMPTY_SPACES_SEARCH);
                    setSpacesPage(0);
                  }}
                >
                  Clear
                </FacilityActionButton>
              </div>
            </form>
          </div>

          <div className={SPACES_PANEL_SHELL}>
            <div className={SPACES_PANEL_ACCENT} aria-hidden />
            <div className="relative">
            <h3 id="spaces-list" className="scroll-mt-[130px] text-xl sm:text-2xl font-bold text-teal-950 mb-3 tracking-tight">
              Spaces list
            </h3>
            {spaces.length > 0 && (
              <AdminListTable
                headers={['Name', 'Slug', 'Capacity', 'Timezone', 'Status', 'Description', 'Actions']}
                mobileCards={spaces.map((s) => (
                  <article
                    key={s.id}
                    className="rounded-xl border-2 border-teal-200 bg-white shadow-sm p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-base font-bold text-gray-900 break-words">{s.name}</h4>
                        <p className="text-sm text-gray-500 font-mono break-all">{s.slug}</p>
                        {hubSpaceUrl(s) ? <SpaceHubPublicLink url={hubSpaceUrl(s)!} /> : null}
                      </div>
                      <div className="flex flex-wrap gap-1 shrink-0">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            s.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {s.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            s.isPublic ? 'bg-cyan-100 text-cyan-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {s.isPublic ? 'Public' : 'Private'}
                        </span>
                      </div>
                    </div>
                    <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
                      <div>
                        <dt className="text-xs font-semibold text-teal-800 uppercase">Capacity</dt>
                        <dd>{s.capacity ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-teal-800 uppercase">Timezone</dt>
                        <dd>{normalizeFacilityTimezone(s.timezone)}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-xs font-semibold text-teal-800 uppercase">Description</dt>
                        <dd className="line-clamp-3">{s.description || '—'}</dd>
                      </div>
                    </dl>
                    <div className="flex flex-col gap-2">
                      <AdminTableActionButtons
                        showLabels
                        size="compact"
                        onView={() => openSpaceDetails(s)}
                        onEdit={() => startEditSpace(s)}
                        onDelete={() => s.id && requestDelete('facility-spaces', s.id, 'space')}
                        viewTitle="View space details"
                        editTitle="Edit space"
                        deleteTitle="Delete space"
                      />
                      {s.id != null &&
                        (s.paymentFlowMode === 'MANUAL_ONLY' ||
                          s.paymentFlowMode === 'HYBRID' ||
                          s.manualPaymentEnabled) && (
                          <FacilityActionButton
                            color="teal"
                            title="Configure Payment Methods"
                            iconPath={ICONS.currency}
                            href={`/admin/facilities/spaces/${s.id}/manual-payment-methods${queryString ? `?${queryString}` : ''}`}
                          >
                            Configure Payment Methods
                          </FacilityActionButton>
                        )}
                    </div>
                  </article>
                ))}
              >
                {spaces.map((s, index) => (
                  <tr
                    key={s.id}
                    className={`${index % 2 === 0 ? 'bg-white' : 'bg-teal-50/60'} hover:bg-amber-50 transition-colors duration-200`}
                  >
                    <td className={`${tdClass} font-semibold`}>{s.name}</td>
                    <td className={tdClass}>
                      <span className="font-mono">{s.slug}</span>
                      {hubSpaceUrl(s) ? <SpaceHubPublicLink url={hubSpaceUrl(s)!} /> : null}
                    </td>
                    <td className={tdClass}>{s.capacity ?? '—'}</td>
                    <td className={`${tdClass} whitespace-nowrap`}>
                      {normalizeFacilityTimezone(s.timezone)}
                    </td>
                    <td className={tdClass}>
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          s.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {s.isActive ? 'Active' : 'Inactive'}
                      </span>
                      <span
                        className={`ml-1 inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          s.isPublic ? 'bg-cyan-100 text-cyan-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.isPublic ? 'Public' : 'Private'}
                      </span>
                    </td>
                    <td className={`${tdClass} max-w-xs`}>
                      <span className="line-clamp-2">{s.description || '—'}</span>
                    </td>
                    <td className={`${tdClass} min-w-[16rem]`}>
                      <div className="flex flex-col gap-2">
                        <AdminTableActionButtons
                          showLabels
                          size="large"
                          onView={() => openSpaceDetails(s)}
                          onEdit={() => startEditSpace(s)}
                          onDelete={() => s.id && requestDelete('facility-spaces', s.id, 'space')}
                          viewTitle="View space details"
                          editTitle="Edit space"
                          deleteTitle="Delete space"
                        />
                        {s.id != null &&
                          (s.paymentFlowMode === 'MANUAL_ONLY' ||
                            s.paymentFlowMode === 'HYBRID' ||
                            s.manualPaymentEnabled) && (
                            <FacilityActionButton
                              color="teal"
                              title="Configure Payment Methods"
                              iconPath={ICONS.currency}
                              href={`/admin/facilities/spaces/${s.id}/manual-payment-methods${queryString ? `?${queryString}` : ''}`}
                            >
                              Configure Payment Methods
                            </FacilityActionButton>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </AdminListTable>
            )}
            <FacilitiesPaginationFooter
              page={spacesPage}
              pageSize={PAGE_SIZE}
              totalCount={spacesTotal}
              loading={loading}
              itemLabel="spaces"
              onPrev={() => setSpacesPage((p) => Math.max(0, p - 1))}
              onNext={() =>
                setSpacesPage((p) => Math.min(Math.max(0, Math.ceil(spacesTotal / PAGE_SIZE) - 1), p + 1))
              }
            />
            </div>
          </div>
        </div>
      )}

      {tab === 'rates' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateRate} className="bg-white rounded-xl shadow p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-lg">
                {editingRate ? `Edit rate plan #${editingRate.id}` : 'Add rate plan'}
              </h2>
              {editingRate ? (
                <FacilityActionButton
                  color="rose"
                  title="Cancel edit"
                  iconPath={ICONS.cancel}
                  onClick={cancelEditRate}
                >
                  Cancel edit
                </FacilityActionButton>
              ) : null}
            </div>
            <p className="text-sm text-gray-600">
              For each space, add at least one plan (Hourly / Half day / Full day / Custom), amount, and
              optional deposit.
            </p>
            <div>
              <FieldLabel
                htmlFor="rate-space"
                label="Space"
                samples="Parish Hall, Banquet Hall, Conference Room"
              />
              <select
                id="rate-space"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                value={rateForm.facilitySpaceId}
                onChange={(e) => setRateForm((p) => ({ ...p, facilitySpaceId: e.target.value }))}
                required
              >
                <option value="">Select space</option>
                {spaceOptions.map((s) => (
                  <option key={s.id} value={s.id ?? ''}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {spaceOptions.length === 0 && (
              <p className="text-amber-700 text-sm">Create a space on the Spaces tab first.</p>
            )}
            <div>
              <FieldLabel
                htmlFor="rate-type"
                label="Rate type"
                samples="Hourly, Half day, Full day, Custom"
              />
              <select
                id="rate-type"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                value={rateForm.rateType}
                onChange={(e) => setRateForm((p) => ({ ...p, rateType: e.target.value }))}
              >
                <option value="HOURLY">Hourly</option>
                <option value="HALF_DAY">Half day</option>
                <option value="FULL_DAY">Full day</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="rate-amount" label="Amount" samples="75.00, 150.00, 400.00" />
              <input
                id="rate-amount"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. 150.00"
                value={rateForm.amount}
                onChange={(e) => setRateForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
            </div>
            <div>
              <FieldLabel
                htmlFor="rate-deposit"
                label="Deposit amount"
                samples="0, 50.00, 100.00"
              />
              <input
                id="rate-deposit"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. 50.00 (optional)"
                value={rateForm.depositAmount}
                onChange={(e) => setRateForm((p) => ({ ...p, depositAmount: e.target.value }))}
              />
            </div>
            <div>
              <FieldLabel
                htmlFor="rate-label"
                label="Label"
                samples="Weekend hourly, Weekday half day, Member rate"
              />
              <input
                id="rate-label"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. Weekend hourly (optional)"
                value={rateForm.label}
                onChange={(e) => setRateForm((p) => ({ ...p, label: e.target.value }))}
              />
            </div>
            <FacilityActionButton
              type="submit"
              color={editingRate ? 'blue' : 'emerald'}
              title={editingRate ? 'Update rate plan' : 'Save rate plan'}
              iconPath={editingRate ? ICONS.update : ICONS.save}
            >
              {editingRate ? 'Update rate plan' : 'Save rate plan'}
            </FacilityActionButton>
          </form>

          <div className="bg-gray-50 border border-gray-200 shadow-sm rounded-lg p-4 sm:p-6">
            <form
              className="flex flex-col sm:flex-row flex-wrap gap-4 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setRatesPage(0);
                setRatesSearch({ ...ratesDraft });
              }}
            >
              <SearchTextField
                id="rates-q"
                label="All fields"
                samples="Weekend rate, HOURLY, half day"
                value={ratesDraft.q}
                onChange={(v) => setRatesDraft((p) => ({ ...p, q: v }))}
                onClear={() => setRatesDraft((p) => ({ ...p, q: '' }))}
                placeholder="Search label, rate type…"
                clearLabel="Clear all-fields search"
              />
              <SearchTextField
                id="rates-label"
                label="Label"
                samples="Weekend hourly, Weekday half day, Member rate"
                value={ratesDraft.label}
                onChange={(v) => setRatesDraft((p) => ({ ...p, label: v }))}
                onClear={() => setRatesDraft((p) => ({ ...p, label: '' }))}
                placeholder="Search by label"
                clearLabel="Clear label search"
              />
              <SearchSelectField
                id="rates-type"
                label="Rate type"
                samples="Hourly, Half day, Full day, Custom"
                value={ratesDraft.rateType}
                onChange={(v) => setRatesDraft((p) => ({ ...p, rateType: v }))}
              >
                <option value="">Any type</option>
                <option value="HOURLY">Hourly</option>
                <option value="HALF_DAY">Half day</option>
                <option value="FULL_DAY">Full day</option>
                <option value="CUSTOM">Custom</option>
              </SearchSelectField>
              <SearchSelectField
                id="rates-space"
                label="Space"
                samples="Parish Hall, Banquet Hall, Conference Room"
                value={ratesDraft.facilitySpaceId}
                onChange={(v) => setRatesDraft((p) => ({ ...p, facilitySpaceId: v }))}
              >
                <option value="">Any space</option>
                {spaceOptions.map((s) => (
                  <option key={s.id} value={s.id ?? ''}>
                    {s.name}
                  </option>
                ))}
              </SearchSelectField>
              <div className="flex flex-wrap gap-3">
                {searchActions}
                <FacilityActionButton
                  color="fuchsia"
                  title="Clear search"
                  iconPath={ICONS.clear}
                  onClick={() => {
                    setRatesDraft(EMPTY_RATES_SEARCH);
                    setRatesSearch(EMPTY_RATES_SEARCH);
                    setRatesPage(0);
                  }}
                >
                  Clear
                </FacilityActionButton>
              </div>
            </form>
          </div>

          <div>
            <h3 className="font-semibold text-gray-800 mb-3">Rate plans list</h3>
            {rates.length > 0 && (
              <AdminListTable
                headers={['Space', 'Type', 'Amount', 'Deposit', 'Label', 'Status', 'Actions']}
                mobileCards={rates.map((r) => (
                  <article
                    key={r.id}
                    className="rounded-xl border-2 border-blue-200 bg-white shadow-sm p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                      <div className="min-w-0 flex-1">
                        <h4 className="text-base font-bold text-gray-900 break-words">
                          {spaceLabel(r.facilitySpaceId)}
                        </h4>
                        <p className="text-sm text-gray-500">{r.label || r.rateType}</p>
                      </div>
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full shrink-0 ${
                          r.isActive === false
                            ? 'bg-gray-100 text-gray-700'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {r.isActive === false ? 'Inactive' : 'Active'}
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
                      <div>
                        <dt className="text-xs font-semibold text-blue-800 uppercase">Type</dt>
                        <dd>{r.rateType}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-blue-800 uppercase">Amount</dt>
                        <dd>{formatMoney(Number(r.amount), r.currency || 'USD')}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-blue-800 uppercase">Deposit</dt>
                        <dd>{formatMoney(Number(r.depositAmount), r.currency || 'USD')}</dd>
                      </div>
                    </dl>
                    <AdminTableActionButtons
                      showLabels
                      size="compact"
                      onView={() => openRateDetails(r)}
                      onEdit={() => startEditRate(r)}
                      onDelete={() =>
                        r.id && requestDelete('facility-rate-plans', r.id, 'rate plan')
                      }
                      viewTitle="View rate plan details"
                      editTitle="Edit rate plan"
                      deleteTitle="Delete rate plan"
                    />
                  </article>
                ))}
              >
                {rates.map((r, index) => (
                  <tr
                    key={r.id}
                    className={`${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-yellow-100 transition-colors`}
                  >
                    <td className={`${tdClass} font-semibold`}>{spaceLabel(r.facilitySpaceId)}</td>
                    <td className={tdClass}>{r.rateType}</td>
                    <td className={tdClass}>{formatMoney(Number(r.amount), r.currency || 'USD')}</td>
                    <td className={tdClass}>
                      {formatMoney(Number(r.depositAmount), r.currency || 'USD')}
                    </td>
                    <td className={tdClass}>{r.label || '—'}</td>
                    <td className={tdClass}>
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          r.isActive === false
                            ? 'bg-gray-100 text-gray-700'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {r.isActive === false ? 'Inactive' : 'Active'}
                      </span>
                    </td>
                    <td className={`${tdClass} min-w-[16rem]`}>
                      <AdminTableActionButtons
                          showLabels
                        size="large"
                        onView={() => openRateDetails(r)}
                        onEdit={() => startEditRate(r)}
                        onDelete={() =>
                          r.id && requestDelete('facility-rate-plans', r.id, 'rate plan')
                        }
                        viewTitle="View rate plan details"
                        editTitle="Edit rate plan"
                        deleteTitle="Delete rate plan"
                      />
                    </td>
                  </tr>
                ))}
              </AdminListTable>
            )}
            <FacilitiesPaginationFooter
              page={ratesPage}
              pageSize={PAGE_SIZE}
              totalCount={ratesTotal}
              loading={loading}
              itemLabel="rate plans"
              onPrev={() => setRatesPage((p) => Math.max(0, p - 1))}
              onNext={() =>
                setRatesPage((p) => Math.min(Math.max(0, Math.ceil(ratesTotal / PAGE_SIZE) - 1), p + 1))
              }
            />
          </div>
        </div>
      )}

      {tab === 'blackouts' && (
        <div className="space-y-6">
          <AdminFacilityAvailabilityPanel spaces={spaceOptions} />
          <form id="blackout-form" onSubmit={handleCreateBlackout} className="bg-white rounded-xl shadow p-6 space-y-3" noValidate>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-lg">
                {editingBlackout ? `Edit blackout #${editingBlackout.id}` : 'Add blackout'}
              </h2>
              {editingBlackout ? (
                <FacilityActionButton
                  color="rose"
                  title="Cancel edit"
                  iconPath={ICONS.cancel}
                  onClick={cancelEditBlackout}
                >
                  Cancel edit
                </FacilityActionButton>
              ) : null}
            </div>
            <p className="text-sm text-gray-600">
              Block holidays or maintenance (one space or all spaces). Overlapping public requests are
              rejected.
            </p>
            <div>
              <FieldLabel
                htmlFor="blackout-space"
                label="Space"
                samples="All spaces, Parish Hall, Conference Room"
              />
              <select
                id="blackout-space"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                value={blackoutForm.facilitySpaceId}
                onChange={(e) => setBlackoutForm((p) => ({ ...p, facilitySpaceId: e.target.value }))}
              >
                <option value="">All spaces</option>
                {spaceOptions.map((s) => (
                  <option key={s.id} value={s.id ?? ''}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
              <legend className="px-1 text-sm font-semibold text-amber-800">When is it closed?</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Blackout length">
                {[
                  { v: true, label: 'Whole days', hint: 'Holidays, closures' },
                  { v: false, label: 'Specific hours', hint: 'Maintenance window' },
                ].map((o) => {
                  const active = blackoutForm.allDay === o.v;
                  return (
                    <button
                      key={String(o.v)}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={o.v ? 'blackout-mode-days' : 'blackout-mode-hours'}
                      onClick={() =>
                        setBlackoutForm((p) =>
                          p.allDay === o.v
                            ? p
                            : {
                                ...p,
                                allDay: o.v,
                                startAt: o.v ? p.startAt.slice(0, 10) : p.startAt ? `${p.startAt.slice(0, 10)}T09:00` : '',
                                endAt: o.v ? p.endAt.slice(0, 10) : p.endAt ? `${p.endAt.slice(0, 10)}T17:00` : '',
                              }
                        )
                      }
                      className={`flex flex-col items-start rounded-xl border-2 px-4 py-2 text-left transition-colors ${
                        active
                          ? 'border-amber-500 bg-white text-amber-900 shadow-sm'
                          : 'border-transparent bg-amber-100/70 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <span className="font-semibold">{o.label}</span>
                      <span className="text-xs opacity-80">{o.hint}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel
                    htmlFor="blackout-start"
                    label={blackoutForm.allDay ? 'First closed day' : 'Start'}
                    samples={blackoutForm.allDay ? '2026-12-25' : '2026-12-25 08:00'}
                  />
                  <input
                    id="blackout-start"
                    type={blackoutForm.allDay ? 'date' : 'datetime-local'}
                    className="w-full border border-gray-400 rounded-xl px-4 py-3 bg-white"
                    value={blackoutForm.startAt}
                    onChange={(e) => {
                      const v = e.target.value;
                      setBlackoutFormError(null);
                      setBlackoutForm((p) => ({
                        ...p,
                        startAt: v,
                        // Default a one-day closure; keep a later end the admin already picked.
                        endAt: p.allDay && (!p.endAt || p.endAt < v) ? v : p.endAt,
                      }));
                    }}
                    required
                  />
                </div>
                <div>
                  <FieldLabel
                    htmlFor="blackout-end"
                    label={blackoutForm.allDay ? 'Last closed day' : 'End'}
                    samples={blackoutForm.allDay ? '2026-12-26' : '2026-12-25 22:00'}
                  />
                  <input
                    id="blackout-end"
                    type={blackoutForm.allDay ? 'date' : 'datetime-local'}
                    className="w-full border border-gray-400 rounded-xl px-4 py-3 bg-white"
                    value={blackoutForm.endAt}
                    min={blackoutForm.startAt || undefined}
                    onChange={(e) => {
                      setBlackoutFormError(null);
                      setBlackoutForm((p) => ({ ...p, endAt: e.target.value }));
                    }}
                    required
                  />
                </div>
              </div>
              <p className="text-xs text-amber-900" data-testid="blackout-timezone-hint">
                {blackoutForm.allDay
                  ? 'Closed from 12:00 AM on the first day through 11:59 PM on the last day'
                  : 'Times are'}{' '}
                in the space timezone: <strong>{blackoutTimezone(blackoutForm.facilitySpaceId)}</strong>.
                {(() => {
                  const r = blackoutRangeFromForm(blackoutForm, blackoutTimezone(blackoutForm.facilitySpaceId));
                  if (r.error || !r.startIso) return null;
                  const days = Math.round((Date.parse(r.endIso) - Date.parse(r.startIso)) / 86400000);
                  return blackoutForm.allDay ? ` ${days} day${days === 1 ? '' : 's'} closed.` : null;
                })()}
              </p>
              {blackoutFormError ? (
                <p className="text-sm font-medium text-rose-700" role="alert" data-testid="blackout-form-error">
                  {blackoutFormError}
                </p>
              ) : null}
            </fieldset>
            <div>
              <FieldLabel
                htmlFor="blackout-reason"
                label="Reason"
                samples="Holiday, HVAC maintenance, Floor refinishing"
              />
              <input
                id="blackout-reason"
                className="w-full border border-gray-400 rounded-xl px-4 py-3"
                placeholder="e.g. Holiday, Maintenance"
                value={blackoutForm.reason}
                onChange={(e) => setBlackoutForm((p) => ({ ...p, reason: e.target.value }))}
              />
            </div>
            <FacilityActionButton
              type="submit"
              color={editingBlackout ? 'blue' : 'emerald'}
              title={editingBlackout ? 'Update blackout' : 'Save blackout'}
              iconPath={editingBlackout ? ICONS.update : ICONS.save}
            >
              {editingBlackout ? 'Update blackout' : 'Save blackout'}
            </FacilityActionButton>
          </form>

          <div className="bg-gray-50 border border-gray-200 shadow-sm rounded-lg p-4 sm:p-6">
            <form
              className="flex flex-col sm:flex-row flex-wrap gap-4 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setBlackoutsPage(0);
                setBlackoutsSearch({ ...blackoutsDraft });
              }}
            >
              <SearchTextField
                id="blackouts-q"
                label="All fields"
                samples="Holiday, HVAC maintenance, Floor refinishing"
                value={blackoutsDraft.q}
                onChange={(v) => setBlackoutsDraft((p) => ({ ...p, q: v }))}
                onClear={() => setBlackoutsDraft((p) => ({ ...p, q: '' }))}
                placeholder="Search reason…"
                clearLabel="Clear all-fields search"
              />
              <SearchTextField
                id="blackouts-reason"
                label="Reason"
                samples="Christmas closure, HVAC maintenance, Floor refinishing"
                value={blackoutsDraft.reason}
                onChange={(v) => setBlackoutsDraft((p) => ({ ...p, reason: v }))}
                onClear={() => setBlackoutsDraft((p) => ({ ...p, reason: '' }))}
                placeholder="Search by reason"
                clearLabel="Clear reason search"
              />
              <SearchSelectField
                id="blackouts-space"
                label="Space"
                samples="All spaces, Parish Hall, Conference Room"
                value={blackoutsDraft.facilitySpaceId}
                onChange={(v) => setBlackoutsDraft((p) => ({ ...p, facilitySpaceId: v }))}
              >
                <option value="">Any / all spaces</option>
                {spaceOptions.map((s) => (
                  <option key={s.id} value={s.id ?? ''}>
                    {s.name}
                  </option>
                ))}
              </SearchSelectField>
              <div className="flex flex-wrap gap-3">
                {searchActions}
                <FacilityActionButton
                  color="fuchsia"
                  title="Clear search"
                  iconPath={ICONS.clear}
                  onClick={() => {
                    setBlackoutsDraft(EMPTY_BLACKOUTS_SEARCH);
                    setBlackoutsSearch(EMPTY_BLACKOUTS_SEARCH);
                    setBlackoutsPage(0);
                  }}
                >
                  Clear
                </FacilityActionButton>
              </div>
            </form>
          </div>

          <div>
            <h3 className="font-semibold text-gray-800 mb-3">Blackouts list</h3>
            {blackouts.length > 0 && (
              <AdminListTable
                headers={['Space', 'Status', 'Start', 'End', 'Reason', 'Actions']}
                mobileCards={blackouts.map((b) => {
                  const range = formatBlackoutRange(b);
                  const status = blackoutStatus(b);
                  return (
                    <article
                      key={b.id}
                      data-testid="blackout-card"
                      className="rounded-xl border-2 border-amber-200 bg-white shadow-sm p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                        <h4 className="text-base font-bold text-gray-900 break-words min-w-0 flex-1">
                          {spaceLabel(b.facilitySpaceId)}
                        </h4>
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold shrink-0 ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </div>
                      <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
                        <div>
                          <dt className="text-xs font-semibold text-amber-800 uppercase">Start</dt>
                          <dd>{range.start}</dd>
                        </div>
                        <div>
                          <dt className="text-xs font-semibold text-amber-800 uppercase">End</dt>
                          <dd>{range.end}</dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-xs font-semibold text-amber-800 uppercase">Reason</dt>
                          <dd>{b.reason || '—'}</dd>
                        </div>
                      </dl>
                      <AdminTableActionButtons
                        showLabels
                        size="compact"
                        onView={() => openBlackoutDetails(b)}
                        onEdit={() => startEditBlackout(b)}
                        onDelete={() =>
                          b.id && requestDelete('facility-blackouts', b.id, 'blackout')
                        }
                        viewTitle="View blackout details"
                        editTitle="Edit blackout"
                        deleteTitle="Delete blackout"
                      />
                    </article>
                  );
                })}
              >
                {blackouts.map((b, index) => {
                  const range = formatBlackoutRange(b);
                  const status = blackoutStatus(b);
                  return (
                  <tr
                    key={b.id}
                    data-testid="blackout-row"
                    className={`${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-yellow-100 transition-colors`}
                  >
                    <td className={`${tdClass} font-semibold`}>{spaceLabel(b.facilitySpaceId)}</td>
                    <td className={tdClass}>
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className={tdClass}>{range.start}</td>
                    <td className={tdClass}>{range.end}</td>
                    <td className={tdClass}>{b.reason || '—'}</td>
                    <td className={`${tdClass} min-w-[16rem]`}>
                      <AdminTableActionButtons
                          showLabels
                        size="large"
                        onView={() => openBlackoutDetails(b)}
                        onEdit={() => startEditBlackout(b)}
                        onDelete={() =>
                          b.id && requestDelete('facility-blackouts', b.id, 'blackout')
                        }
                        viewTitle="View blackout details"
                        editTitle="Edit blackout"
                        deleteTitle="Delete blackout"
                      />
                    </td>
                  </tr>
                  );
                })}
              </AdminListTable>
            )}
            <FacilitiesPaginationFooter
              page={blackoutsPage}
              pageSize={PAGE_SIZE}
              totalCount={blackoutsTotal}
              loading={loading}
              itemLabel="blackouts"
              onPrev={() => setBlackoutsPage((p) => Math.max(0, p - 1))}
              onNext={() =>
                setBlackoutsPage((p) =>
                  Math.min(Math.max(0, Math.ceil(blackoutsTotal / PAGE_SIZE) - 1), p + 1)
                )
              }
            />
          </div>
        </div>
      )}

      {tab === 'calendar' && (
        <div className="space-y-4">
          <AdminFacilityAvailabilityPanel
            spaces={spaceOptions}
            spaceId={calendarSpaceId}
            onSpaceChange={(next) => {
              setCalendarSpaceId(next);
              router.replace(buildFacilitiesHref('calendar', next), { scroll: false });
            }}
          />
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-emerald-900">
              Create a booking on behalf of a customer when they cannot submit the public form
              themselves. The request starts as <strong>REQUESTED</strong> like a public booking.
            </p>
            <FacilityActionButton
              color="emerald"
              title="Create booking"
              iconPath={ICONS.plus}
              onClick={() => void openCreateBooking()}
            >
              Create booking
            </FacilityActionButton>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-teal-900">
              Need the full month view with booked vs available hours? Open the{' '}
              <strong>Calendar</strong> tab (or use <strong>View on calendar</strong> on a booking row).
            </p>
            <FacilityActionButton
              color="teal"
              title="Open Calendar tab"
              iconPath={ICONS.calendar}
              href={buildFacilitiesHref('calendar')}
            >
              Open calendar
            </FacilityActionButton>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-amber-900">
              Download bookings to Excel for a month, year, FY Apr–Mar, or custom dates (max 365 days).
              Right-click <strong>Export Excel</strong> to open the export page in a new tab.
            </p>
            <div className="flex flex-wrap gap-3">
              <FacilityActionButton
                color="amber"
                title="Export Excel"
                iconPath={ICONS.save}
                href={exportPageHref}
              >
                Export Excel
              </FacilityActionButton>
              <FacilityActionButton
                color="teal"
                title="Facility manual payments"
                iconPath={ICONS.currency}
                href={manualPaymentsHref}
              >
                Manual payments
              </FacilityActionButton>
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 shadow-sm rounded-lg p-4 sm:p-6">
            <form
              className="flex flex-col sm:flex-row flex-wrap gap-4 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setBookingsPage(0);
                setBookingsSearch({ ...bookingsDraft });
              }}
            >
              <SearchTextField
                id="bookings-q"
                label="All fields"
                samples="Jane Doe, jane@email.com, REQUESTED"
                value={bookingsDraft.q}
                onChange={(v) => setBookingsDraft((p) => ({ ...p, q: v }))}
                onClear={() => setBookingsDraft((p) => ({ ...p, q: '' }))}
                placeholder="Search name, email, org, purpose, status…"
                clearLabel="Clear all-fields search"
              />
              <SearchTextField
                id="bookings-name"
                label="Requester name"
                samples="Jane Doe, John Smith"
                value={bookingsDraft.requesterName}
                onChange={(v) => setBookingsDraft((p) => ({ ...p, requesterName: v }))}
                onClear={() => setBookingsDraft((p) => ({ ...p, requesterName: '' }))}
                placeholder="Search by name"
                clearLabel="Clear name search"
              />
              <SearchTextField
                id="bookings-email"
                label="Email"
                samples="jane@example.com, contact@org.org"
                value={bookingsDraft.requesterEmail}
                onChange={(v) => setBookingsDraft((p) => ({ ...p, requesterEmail: v }))}
                onClear={() => setBookingsDraft((p) => ({ ...p, requesterEmail: '' }))}
                placeholder="Search by email"
                clearLabel="Clear email search"
              />
              <SearchTextField
                id="bookings-org"
                label="Organization"
                samples="St. Mary Youth Group, Rotary Club"
                value={bookingsDraft.organizationName}
                onChange={(v) => setBookingsDraft((p) => ({ ...p, organizationName: v }))}
                onClear={() => setBookingsDraft((p) => ({ ...p, organizationName: '' }))}
                placeholder="Search by organization"
                clearLabel="Clear organization search"
              />
              <SearchTextField
                id="bookings-purpose"
                label="Purpose"
                samples="Wedding reception, Birthday party, Meeting"
                value={bookingsDraft.purpose}
                onChange={(v) => setBookingsDraft((p) => ({ ...p, purpose: v }))}
                onClear={() => setBookingsDraft((p) => ({ ...p, purpose: '' }))}
                placeholder="Search by purpose"
                clearLabel="Clear purpose search"
              />
              <SearchSelectField
                id="bookings-status"
                label="Status"
                samples="REQUESTED, CONFIRMED, DENIED"
                value={bookingsDraft.status}
                onChange={(v) => setBookingsDraft((p) => ({ ...p, status: v }))}
              >
                <option value="">Any status</option>
                {BOOKING_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {BOOKING_STATUS_LABELS[s]}
                  </option>
                ))}
              </SearchSelectField>
              <div className="flex flex-wrap gap-3">
                {searchActions}
                <FacilityActionButton
                  color="fuchsia"
                  title="Clear search"
                  iconPath={ICONS.clear}
                  onClick={() => {
                    setBookingsDraft(EMPTY_BOOKINGS_SEARCH);
                    setBookingsSearch(EMPTY_BOOKINGS_SEARCH);
                    setBookingsPage(0);
                  }}
                >
                  Clear
                </FacilityActionButton>
              </div>
            </form>
          </div>

          <h3 className="font-semibold text-gray-800 mb-3">Booking inbox</h3>
          {bookings.length > 0 && (
            <AdminListTable
              headers={[
                'Requester',
                'Organization',
                'Space',
                'Schedule',
                'Quote / Deposit',
                'Status',
                'Actions',
              ]}
              mobileCards={bookings.map((b) => renderBookingMobileCard(b))}
            >
              {bookings.map((b, index) => (
                <tr
                  key={b.id}
                  className={`${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-yellow-100 transition-colors`}
                >
                  <td className={tdClass}>
                    <div className="font-semibold">{b.requesterName}</div>
                    <div className="text-xs text-gray-500">{b.requesterEmail}</div>
                    {b.purpose ? (
                      <div className="text-xs text-gray-600 mt-1 line-clamp-2">Purpose: {b.purpose}</div>
                    ) : null}
                  </td>
                  <td className={tdClass}>{b.organizationName || '—'}</td>
                  <td className={`${tdClass} font-semibold`}>{spaceLabel(b.facilitySpaceId)}</td>
                  <td className={tdClass}>
                    <div>{new Date(b.startAt).toLocaleString()}</div>
                    <div className="text-xs text-gray-500">→ {new Date(b.endAt).toLocaleString()}</div>
                  </td>
                  <td className={tdClass}>
                    {formatMoney(Number(b.quotedAmount), b.currency || 'USD')}
                    <div className="text-xs text-gray-500">
                      Deposit {formatMoney(Number(b.depositAmount), b.currency || 'USD')}
                    </div>
                  </td>
                  <td className={tdClass}>
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-cyan-50 text-cyan-800">
                      {b.status}
                    </span>
                  </td>
                  <td className={`${tdClass} min-w-[16rem]`}>
                    {renderBookingListActions(b)}
                  </td>
                </tr>
              ))}
            </AdminListTable>
          )}
          <FacilitiesPaginationFooter
            page={bookingsPage}
            pageSize={PAGE_SIZE}
            totalCount={bookingsTotal}
            loading={loading}
            itemLabel="bookings"
            onPrev={() => setBookingsPage((p) => Math.max(0, p - 1))}
            onNext={() =>
              setBookingsPage((p) =>
                Math.min(Math.max(0, Math.ceil(bookingsTotal / PAGE_SIZE) - 1), p + 1)
              )
            }
          />
        </div>
      )}

      {tab === 'bookings-list' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-emerald-900">
              Create a booking on behalf of a customer when they cannot submit the public form
              themselves. The request starts as <strong>REQUESTED</strong> like a public booking.
            </p>
            <FacilityActionButton
              color="emerald"
              title="Create booking"
              iconPath={ICONS.plus}
              onClick={() => void openCreateBooking()}
            >
              Create booking
            </FacilityActionButton>
          </div>

          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-teal-900">
              Need the full month view with booked vs available hours? Open the{' '}
              <strong>Calendar</strong> tab (or use <strong>View on calendar</strong> on a booking
              row).
            </p>
            <FacilityActionButton
              color="teal"
              title="Open Calendar tab"
              iconPath={ICONS.calendar}
              href={buildFacilitiesHref('calendar')}
            >
              Open calendar
            </FacilityActionButton>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-amber-900">
              Download bookings to Excel for a month, year, FY Apr–Mar, or custom dates (max 365
              days). Right-click <strong>Export Excel</strong> to open the export page in a new tab.
            </p>
            <div className="flex flex-wrap gap-3">
              <FacilityActionButton
                color="amber"
                title="Export Excel"
                iconPath={ICONS.save}
                href={exportPageHref}
              >
                Export Excel
              </FacilityActionButton>
              <FacilityActionButton
                color="teal"
                title="Facility manual payments"
                iconPath={ICONS.currency}
                href={manualPaymentsHref}
              >
                Manual payments
              </FacilityActionButton>
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 shadow-sm rounded-lg p-4 sm:p-6">
            <form
              className="flex flex-col sm:flex-row flex-wrap gap-4 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                setBookingsListPage(0);
                setBookingsListSearch({ ...bookingsListDraft });
              }}
            >
              <SearchTextField
                id="bookings-list-q"
                label="All fields"
                samples="Jane Doe, jane@email.com, REQUESTED"
                value={bookingsListDraft.q}
                onChange={(v) => setBookingsListDraft((p) => ({ ...p, q: v }))}
                onClear={() => setBookingsListDraft((p) => ({ ...p, q: '' }))}
                placeholder="Search name, email, org, purpose, status…"
                clearLabel="Clear all-fields search"
              />
              <SearchTextField
                id="bookings-list-name"
                label="Requester name"
                samples="Jane Doe, John Smith"
                value={bookingsListDraft.requesterName}
                onChange={(v) => setBookingsListDraft((p) => ({ ...p, requesterName: v }))}
                onClear={() => setBookingsListDraft((p) => ({ ...p, requesterName: '' }))}
                placeholder="Search by name"
                clearLabel="Clear name search"
              />
              <SearchTextField
                id="bookings-list-email"
                label="Email"
                samples="jane@example.com, contact@org.org"
                value={bookingsListDraft.requesterEmail}
                onChange={(v) => setBookingsListDraft((p) => ({ ...p, requesterEmail: v }))}
                onClear={() => setBookingsListDraft((p) => ({ ...p, requesterEmail: '' }))}
                placeholder="Search by email"
                clearLabel="Clear email search"
              />
              <SearchTextField
                id="bookings-list-org"
                label="Organization"
                samples="St. Mary Youth Group, Rotary Club"
                value={bookingsListDraft.organizationName}
                onChange={(v) => setBookingsListDraft((p) => ({ ...p, organizationName: v }))}
                onClear={() => setBookingsListDraft((p) => ({ ...p, organizationName: '' }))}
                placeholder="Search by organization"
                clearLabel="Clear organization search"
              />
              <SearchTextField
                id="bookings-list-purpose"
                label="Purpose"
                samples="Wedding reception, Birthday party, Meeting"
                value={bookingsListDraft.purpose}
                onChange={(v) => setBookingsListDraft((p) => ({ ...p, purpose: v }))}
                onClear={() => setBookingsListDraft((p) => ({ ...p, purpose: '' }))}
                placeholder="Search by purpose"
                clearLabel="Clear purpose search"
              />
              <SearchSelectField
                id="bookings-list-status"
                label="Status"
                samples="REQUESTED, CONFIRMED, DENIED"
                value={bookingsListDraft.status}
                onChange={(v) => setBookingsListDraft((p) => ({ ...p, status: v }))}
              >
                <option value="">Any status</option>
                {BOOKING_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {BOOKING_STATUS_LABELS[s]}
                  </option>
                ))}
              </SearchSelectField>
              <div className="flex flex-wrap gap-3">
                {searchActions}
                <FacilityActionButton
                  color="fuchsia"
                  title="Clear search"
                  iconPath={ICONS.clear}
                  onClick={() => {
                    setBookingsListDraft(EMPTY_BOOKINGS_SEARCH);
                    setBookingsListSearch(EMPTY_BOOKINGS_SEARCH);
                    setBookingsListPage(0);
                  }}
                >
                  Clear
                </FacilityActionButton>
              </div>
            </form>
          </div>

          {/* Future / Past toggle — same pattern as manage-events */}
          <div className="flex justify-center items-center gap-4 mt-2">
            <span
              className={`text-lg font-semibold transition-colors duration-300 ${
                !showPastBookings ? 'text-purple-600' : 'text-purple-300'
              }`}
            >
              Future bookings
            </span>
            <button
              type="button"
              onClick={() => {
                setShowPastBookings((prev) => !prev);
                setBookingsListPage(0);
              }}
              className={`relative inline-flex h-10 w-16 items-center rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 hover:scale-105 ${
                showPastBookings
                  ? 'bg-blue-500 focus:ring-blue-500'
                  : 'bg-purple-500 focus:ring-purple-500'
              }`}
              title={showPastBookings ? 'Show Future bookings' : 'Show Past bookings'}
              aria-label={showPastBookings ? 'Show Future bookings' : 'Show Past bookings'}
            >
              <span
                className={`inline-flex items-center justify-center h-8 w-8 transform rounded-full bg-white transition-transform duration-300 shadow-md ${
                  showPastBookings ? 'translate-x-7' : 'translate-x-1'
                }`}
              >
                {showPastBookings ? (
                  <svg
                    className="w-5 h-5 text-blue-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                ) : (
                  <svg
                    className="w-5 h-5 text-purple-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                )}
              </span>
            </button>
            <span
              className={`text-lg font-semibold transition-colors duration-300 ${
                showPastBookings ? 'text-blue-600' : 'text-blue-300'
              }`}
            >
              Past bookings
            </span>
          </div>

          <h3 className="font-semibold text-gray-800 mb-3">
            {showPastBookings ? 'Past bookings' : 'Future bookings'}
          </h3>
          {bookingsList.length > 0 && (
            <AdminListTable
              headers={[
                'Requester',
                'Organization',
                'Space',
                'Schedule',
                'Quote / Deposit',
                'Status',
                'Actions',
              ]}
              mobileCards={bookingsList.map((b) => renderBookingMobileCard(b))}
            >
              {bookingsList.map((b, index) => (
                <tr
                  key={b.id}
                  className={`${index % 2 === 0 ? 'bg-white' : 'bg-blue-50'} hover:bg-yellow-100 transition-colors`}
                >
                  <td className={tdClass}>
                    <div className="font-semibold">{b.requesterName}</div>
                    <div className="text-xs text-gray-500">{b.requesterEmail}</div>
                    {b.purpose ? (
                      <div className="text-xs text-gray-600 mt-1 line-clamp-2">
                        Purpose: {b.purpose}
                      </div>
                    ) : null}
                  </td>
                  <td className={tdClass}>{b.organizationName || '—'}</td>
                  <td className={`${tdClass} font-semibold`}>{spaceLabel(b.facilitySpaceId)}</td>
                  <td className={tdClass}>
                    <div>{new Date(b.startAt).toLocaleString()}</div>
                    <div className="text-xs text-gray-500">
                      → {new Date(b.endAt).toLocaleString()}
                    </div>
                  </td>
                  <td className={tdClass}>
                    {formatMoney(Number(b.quotedAmount), b.currency || 'USD')}
                    <div className="text-xs text-gray-500">
                      Deposit {formatMoney(Number(b.depositAmount), b.currency || 'USD')}
                    </div>
                  </td>
                  <td className={tdClass}>
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-cyan-50 text-cyan-800">
                      {b.status}
                    </span>
                  </td>
                  <td className={`${tdClass} min-w-[16rem]`}>
                    {renderBookingListActions(b)}
                  </td>
                </tr>
              ))}
            </AdminListTable>
          )}
          <FacilitiesPaginationFooter
            page={bookingsListPage}
            pageSize={PAGE_SIZE}
            totalCount={bookingsListTotal}
            loading={loading}
            itemLabel={showPastBookings ? 'past bookings' : 'future bookings'}
            onPrev={() => setBookingsListPage((p) => Math.max(0, p - 1))}
            onNext={() =>
              setBookingsListPage((p) =>
                Math.min(Math.max(0, Math.ceil(bookingsListTotal / PAGE_SIZE) - 1), p + 1)
              )
            }
          />
        </div>
      )}

      <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 mb-1">
          What to finish on {activeGuide.label}
        </p>
        <p className="text-sm text-amber-900/90 leading-relaxed">{activeGuide.footer}</p>
      </div>

      {detailView ? (
        <FacilityDetailModal
          title={detailView.title}
          rows={detailView.rows}
          tenantId={adminTenantId}
          onClose={closeDetailView}
          bookingEdit={
            detailView.booking?.id != null
              ? {
                  bookingId: Number(detailView.booking.id),
                  status: detailView.booking.status,
                  onSaved: (updated) => {
                    setBookings((prev) =>
                      prev.map((row) => (row.id === updated.id ? updated : row))
                    );
                    setBookingsList((prev) =>
                      prev.map((row) => (row.id === updated.id ? updated : row))
                    );
                    setDetailView({
                      title: `Booking #${updated.id ?? ''} — ${updated.requesterName}`,
                      rows: bookingDetailRows(updated),
                      booking: updated,
                    });
                    showSuccess('Status updated', `Booking #${updated.id} is now ${updated.status}.`);
                  },
                }
              : undefined
          }
        />
      ) : null}

      <AlertDialog
        open={!!deletePending}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeletePending(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deletePending?.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this {deletePending?.label}. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              disabled={deleting}
              onClick={() => setDeletePending(null)}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Cancel</span>
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                void executeDelete();
              }}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                {deleting ? (
                  <svg className="animate-spin w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-red-700">{deleting ? 'Deleting…' : 'Delete'}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!imageDeletePending}
        onOpenChange={(open) => {
          if (!open && !clearingImage) setImageDeletePending(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {imageDeletePending === 'facility-hero'
                ? 'Remove facility page banner?'
                : 'Remove space cover image?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {imageDeletePending === 'facility-hero'
                ? 'This clears the shared facility rentals banner for this tenant. The public page will no longer show this image until you upload another.'
                : 'This clears the space cover / email header image from the database. It will no longer appear on cards or emails after refresh.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:gap-4">
            <AlertDialogCancel
              disabled={clearingImage}
              onClick={() => setImageDeletePending(null)}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Keep image</span>
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={clearingImage}
              onClick={(e) => {
                e.preventDefault();
                if (imageDeletePending === 'facility-hero') void executeRemoveFacilityHero();
                else if (imageDeletePending === 'space-header') void executeRemoveSpaceHeaderImage();
              }}
              className="flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                {clearingImage ? (
                  <svg className="animate-spin w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                )}
              </div>
              <span className="font-semibold text-red-700">
                {clearingImage ? 'Removing…' : 'Remove image'}
              </span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SaveStatusDialog
        isOpen={uploadingFacilityHero || uploadingSpaceHeader}
        status="saving"
        title={uploadingFacilityHero ? 'Uploading facility banner…' : 'Uploading space image…'}
        message="Uploading the image and saving it. Large files can take a little longer."
      />

      <SaveStatusDialog
        isOpen={spaceSaving !== null}
        status="saving"
        title={spaceSaving === 'update' ? 'Updating space…' : 'Saving space…'}
        message="Checking the name and slug, then saving. This usually takes a few seconds."
      />

      <SuccessDialog
        isOpen={!!successDialog}
        onClose={() => setSuccessDialog(null)}
        title={successDialog?.title || 'Success'}
        message={successDialog?.message || ''}
        buttonText="OK"
      />

      {showCreateBooking &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-booking-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !createBookingSubmitting) closeCreateBooking();
            }}
          >
            <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-gray-200 my-4">
              <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
                <h2 id="create-booking-title" className="text-lg font-semibold text-gray-900">
                  Create booking on behalf of customer
                </h2>
                <button
                  type="button"
                  className="flex-shrink-0 w-10 h-10 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center"
                  title="Close"
                  aria-label="Close"
                  disabled={createBookingSubmitting}
                  onClick={closeCreateBooking}
                >
                  <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <form onSubmit={(e) => void handleCreateBookingSubmit(e)} className="px-5 py-4 space-y-4">
                <p className="text-sm text-gray-600">
                  Enter the customer&apos;s details and schedule. Status starts as REQUESTED. Optional
                  deposit payment method creates a facility manual payment (email is sent by the
                  service).
                </p>
                <div>
                  <label htmlFor="admin-cb-space" className="block text-sm font-medium text-gray-700 mb-1">
                    Space *
                  </label>
                  <select
                    id="admin-cb-space"
                    className="w-full border border-gray-400 rounded-xl px-4 py-3"
                    value={createBookingForm.facilitySpaceId}
                    onChange={(e) => void onCreateBookingSpaceChange(e.target.value)}
                    required
                  >
                    <option value="">Select space</option>
                    {spaceOptions
                      .filter((s) => s.isActive !== false)
                      .map((s) => (
                        <option key={s.id} value={s.id ?? ''}>
                          {s.name}
                          {s.isPublic === false ? ' (private)' : ''}
                        </option>
                      ))}
                  </select>
                </div>
                {createBookingSelectedSpace?.addressText?.trim() ? (
                  <div className="rounded-xl border-2 border-violet-300 bg-violet-50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-violet-800">Location</p>
                    <p className="text-sm text-violet-950 mt-1">
                      {createBookingSelectedSpace.addressText.trim()}
                    </p>
                  </div>
                ) : null}
                {createBookingSpaceRates.length > 0 ? (
                  <div>
                    <label htmlFor="admin-cb-rate" className="block text-sm font-medium text-gray-700 mb-1">
                      Rate plan *
                    </label>
                    <select
                      id="admin-cb-rate"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.ratePlanId}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({ ...p, ratePlanId: e.target.value }))
                      }
                      required
                    >
                      <option value="">Select rate plan</option>
                      {createBookingSpaceRates.map((r) => (
                        <option key={r.id} value={r.id ?? ''}>
                          {r.label || r.rateType} — ${Number(r.amount).toFixed(2)} (deposit $
                          {Number(r.depositAmount).toFixed(2)})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                {createBookingForm.facilitySpaceId ? (
                  <FacilityAvailabilityCalendar
                    spaceId={Number(createBookingForm.facilitySpaceId)}
                    spaceName={createBookingSelectedSpace?.name}
                    timeZone={createBookingSelectedSpace?.timezone}
                    loadAvailability={async (id, from, to) => {
                      const rows = await fetchFacilityAvailabilityServer(id, from, to, adminTenantId);
                      return rows as SfFacilityAvailabilityInterval[];
                    }}
                    privacyMode={false}
                    onSelectDay={(ymd) => {
                      setCreateBookingForm((f) => {
                        const startH = f.startAt.includes('T') ? f.startAt.slice(11, 16) : '09:00';
                        let endH = f.endAt.includes('T') ? f.endAt.slice(11, 16) : '10:00';
                        const nextStart = `${ymd}T${startH}`;
                        let nextEnd = `${ymd}T${endH}`;
                        if (nextEnd <= nextStart) {
                          const [hh, mm] = startH.split(':').map((n) => Number(n) || 0);
                          const bumped = new Date(2000, 0, 1, hh + 1, mm);
                          endH = `${String(bumped.getHours()).padStart(2, '0')}:${String(bumped.getMinutes()).padStart(2, '0')}`;
                          nextEnd = `${ymd}T${endH}`;
                        }
                        return { ...f, startAt: nextStart, endAt: nextEnd };
                      });
                    }}
                    onApplyRange={(startIso, endIso) => {
                      setCreateBookingForm((f) => ({
                        ...f,
                        startAt: isoToDatetimeLocalValue(startIso),
                        endAt: isoToDatetimeLocalValue(endIso),
                      }));
                    }}
                    onIntervalsChange={setCreateBookingAvailability}
                    suggestionDurationHours={1}
                    bufferHours={1}
                  />
                ) : null}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-cb-start" className="block text-sm font-medium text-gray-700 mb-1">
                      Start *
                    </label>
                    <input
                      id="admin-cb-start"
                      type="datetime-local"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.startAt}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({ ...p, startAt: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-cb-end" className="block text-sm font-medium text-gray-700 mb-1">
                      End *
                    </label>
                    <input
                      id="admin-cb-end"
                      type="datetime-local"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.endAt}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({ ...p, endAt: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-cb-name" className="block text-sm font-medium text-gray-700 mb-1">
                      Customer name *
                    </label>
                    <input
                      id="admin-cb-name"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.requesterName}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({ ...p, requesterName: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-cb-email" className="block text-sm font-medium text-gray-700 mb-1">
                      Customer email *
                    </label>
                    <input
                      id="admin-cb-email"
                      type="email"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.requesterEmail}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({ ...p, requesterEmail: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-cb-phone" className="block text-sm font-medium text-gray-700 mb-1">
                      Phone
                    </label>
                    <input
                      id="admin-cb-phone"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.requesterPhone}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({ ...p, requesterPhone: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-cb-org" className="block text-sm font-medium text-gray-700 mb-1">
                      Organization
                    </label>
                    <input
                      id="admin-cb-org"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.organizationName}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({ ...p, organizationName: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="admin-cb-purpose" className="block text-sm font-medium text-gray-700 mb-1">
                    Purpose
                  </label>
                  <textarea
                    id="admin-cb-purpose"
                    className="w-full border border-gray-400 rounded-xl px-4 py-3"
                    rows={2}
                    value={createBookingForm.purpose}
                    onChange={(e) =>
                      setCreateBookingForm((p) => ({ ...p, purpose: e.target.value }))
                    }
                  />
                </div>
                {createBookingManualAllowed && createBookingMethods.length > 0 ? (
                  <div>
                    <label htmlFor="admin-cb-method" className="block text-sm font-medium text-gray-700 mb-1">
                      Deposit payment method (optional)
                    </label>
                    <select
                      id="admin-cb-method"
                      className="w-full border border-gray-400 rounded-xl px-4 py-3"
                      value={createBookingForm.manualPaymentMethodType}
                      onChange={(e) =>
                        setCreateBookingForm((p) => ({
                          ...p,
                          manualPaymentMethodType: e.target.value,
                        }))
                      }
                    >
                      <option value="">None — create booking only</option>
                      {createBookingMethods.map((m) => (
                        <option key={m.paymentMethodType} value={m.paymentMethodType}>
                          {m.paymentMethodType === 'ZELLE_MANUAL'
                            ? 'Zelle'
                            : m.paymentMethodType === 'VENMO_MANUAL'
                              ? 'Venmo'
                              : m.paymentMethodType === 'CASH_APP_MANUAL'
                                ? 'Cash App'
                                : m.paymentMethodType === 'CASH'
                                  ? 'Cash'
                                  : m.paymentMethodType === 'CHECK'
                                    ? 'Check'
                                    : m.paymentMethodType === 'OTHER_MANUAL'
                                      ? 'Other'
                                      : m.paymentMethodType}
                          {m.paymentHandle ? ` — ${m.paymentHandle}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-3 pt-2 border-t border-gray-200">
                  <FacilityActionButton
                    type="submit"
                    color="emerald"
                    title="Create booking"
                    iconPath={ICONS.plus}
                    disabled={createBookingSubmitting}
                  >
                    {createBookingSubmitting ? 'Creating…' : 'Create booking'}
                  </FacilityActionButton>
                  <FacilityActionButton
                    color="rose"
                    title="Cancel"
                    iconPath={ICONS.cancel}
                    disabled={createBookingSubmitting}
                    onClick={closeCreateBooking}
                  >
                    Cancel
                  </FacilityActionButton>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
