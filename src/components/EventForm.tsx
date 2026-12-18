import React, { useState, useEffect, useRef } from 'react';
import { slugifyEventTitle, EVENT_SLUG_MAX_LENGTH } from '@/lib/eventSlug';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import type { EventDetailsDTO, EventTypeDetailsDTO, TenantEmailAddressDTO } from '@/types';
import timezones from '@/lib/timezones'; // (We'll create this file for the IANA timezone list)
import { FaCalendarAlt } from 'react-icons/fa';
import { parseEventMetadata, serializeEventMetadata, createFundraiserMetadata, createRecurrenceMetadata, getRecurrenceConfig, createDonationMetadata, removeNullUndefined } from '@/lib/eventUtils';
import EmailHeaderImageUpload from '@/components/EmailHeaderImageUpload';
import RecurrenceConfigSection from '@/components/RecurrenceConfigSection';
import RecurrencePreview from '@/components/RecurrencePreview';
import type { RecurrencePattern, RecurrenceEndType } from '@/lib/recurrenceUtils';
import { validateRecurrenceEndDate, generateOccurrenceDates } from '@/lib/recurrenceUtils';
import { useRouter } from 'next/navigation';
import FromEmailSelect from '@/components/FromEmailSelect';
import { fetchTenantEmailAddressesServer } from '@/app/admin/tenant-email-addresses/ApiServerActions';
import EventFormHelpTooltip from '@/components/EventFormHelpTooltip';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import { fetchTenantPaymentReadinessServer } from '@/app/admin/payments/TenantPaymentReadinessActions';
import TenantPaymentReadinessBanner from '@/components/admin/TenantPaymentReadinessBanner';
import type { TenantPaymentReadiness } from '@/lib/payments/tenantPaymentReadiness';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';

interface EventFormProps {
  event?: EventDetailsDTO;
  eventTypes: EventTypeDetailsDTO[];
  onSubmit: (event: EventDetailsDTO) => void;
  loading?: boolean;
  onCancel?: () => void;
  /** Preloaded tenant emails — skips mount server-action fetch when provided */
  initialEmailAddresses?: TenantEmailAddressDTO[];
}

export const defaultEvent: EventDetailsDTO = {
  title: '',
  caption: '',
  description: '',
  eventType: undefined,
  startDate: '',
  endDate: '',
  promotionStartDate: '',
  startTime: '',
  endTime: '',
  timezone: '',
  location: '',
  directionsToVenue: '',
  capacity: undefined,
  admissionType: '',
  isActive: true,
  allowGuests: false,
  requireGuestApproval: false,
  enableGuestPricing: false,
  isRegistrationRequired: false,
  isSportsEvent: false,
  isCompetitionEvent: false,
  isLive: false,
  isFeaturedEvent: false,
  featuredEventPriorityRanking: 0,
  liveEventPriorityRanking: 0,
  fromEmail: '',
  paymentFlowMode: 'STRIPE_ONLY',
  manualPaymentEnabled: false,
  manualPaymentPhoneRequired: false,
  createdBy: undefined,
  createdAt: '',
  updatedAt: '',
};

/** Convert stored / display times to HH:mm for Date parsing and <input type="time">. */
function convertTo24Hour(timeStr: string): string {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  // Already 24-hour from backend (HH:mm or HH:mm:ss) — no AM/PM suffix
  if (!/\b(AM|PM)\b/i.test(trimmed)) {
    const [hours, minutes] = trimmed.split(':');
    return `${String(hours ?? '00').padStart(2, '0')}:${String(minutes ?? '00').padStart(2, '0')}`;
  }
  // 12-hour with AM/PM
  const [time, ampm] = trimmed.split(/\s+/);
  let [hour, minute] = time.split(':');
  let h = parseInt(hour, 10);
  if (Number.isNaN(h)) return '';
  if (ampm.toUpperCase() === 'PM' && h !== 12) h += 12;
  if (ampm.toUpperCase() === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(minute ?? '00').padStart(2, '0')}`;
}

/** Convert 'HH:mm' / 'HH:mm:ss' (backend or time input) to 'hh:mm AM/PM'. */
function to12HourFormat(time24: string): string {
  if (!time24) return '';
  if (/\b(AM|PM)\b/i.test(time24)) return time24.trim();
  const [hour, minute] = time24.split(':');
  let h = parseInt(hour, 10);
  if (Number.isNaN(h)) return '';
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, '0')}:${String(minute ?? '00').padStart(2, '0')} ${ampm}`;
}

function to24HourFormat(time12: string): string {
  if (!time12) return '';
  return convertTo24Hour(time12);
}

/** Local calendar day as YYYY-MM-DD (no UTC off-by-one). */
function toLocalYmdFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Normalize backend/form dates to YYYY-MM-DD.
 * Accepts YYYY-MM-DD, MM/DD/YYYY, and ISO datetimes without shifting the day.
 */
function toDateOnlyYmd(dateStr: string | undefined | null): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (!trimmed) return '';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    const [month, day, year] = trimmed.split('/');
    return `${year}-${month}-${day}`;
  }
  const ymd = trimmed.split('T')[0].split(' ')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
  return '';
}

export function EventForm({
  event,
  eventTypes,
  onSubmit,
  loading,
  onCancel,
  initialEmailAddresses,
}: EventFormProps) {
  const router = useRouter();
  const adminTenantId = useAdminTenantId();
  const readinessTenantId = event?.tenantId || adminTenantId;
  const [paymentReadiness, setPaymentReadiness] = useState<TenantPaymentReadiness | null>(null);
  const [form, setForm] = useState<EventDetailsDTO>(() => ({
    ...defaultEvent,
    ...event,
    startTime: event?.startTime ? to12HourFormat(event.startTime) : (event?.startTime ?? ''),
    endTime: event?.endTime ? to12HourFormat(event.endTime) : (event?.endTime ?? ''),
    startDate: event?.startDate ? (toDateOnlyYmd(event.startDate) || event.startDate) : (event?.startDate ?? ''),
    endDate: event?.endDate ? (toDateOnlyYmd(event.endDate) || event.endDate) : (event?.endDate ?? ''),
    promotionStartDate: event?.promotionStartDate ? (toDateOnlyYmd(event.promotionStartDate) || event.promotionStartDate) : (event?.promotionStartDate ?? ''),
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [isEmailListEmpty, setIsEmailListEmpty] = useState(false);

  useEffect(() => {
    if (!readinessTenantId) {
      setPaymentReadiness(null);
      return;
    }
    let cancelled = false;
    fetchTenantPaymentReadinessServer(readinessTenantId)
      .then((result) => {
        if (!cancelled) setPaymentReadiness(result);
      })
      .catch((err) => {
        console.warn('[EventForm] payment readiness check failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [readinessTenantId]);

  const showPaymentReadinessWarn =
    Boolean(paymentReadiness && !paymentReadiness.ready) &&
    form.paymentFlowMode !== 'MANUAL_ONLY' &&
    (form.admissionType === 'ticketed' ||
      form.paymentFlowMode === 'STRIPE_ONLY' ||
      form.paymentFlowMode === 'HYBRID');

  // Fundraiser/Charity/Givebutter configuration state
  const [isFundraiserEvent, setIsFundraiserEvent] = useState(false);
  const [isCharityEvent, setIsCharityEvent] = useState(false);
  const [useZeroFeeProvider, setUseZeroFeeProvider] = useState(false);
  const [zeroFeeProvider, setZeroFeeProvider] = useState<string>('');
  const [givebutterCampaignId, setGivebutterCampaignId] = useState<string>('');

  // External vendor ticket URL (Zeffy, etc.)
  const [useExternalTicketUrl, setUseExternalTicketUrl] = useState(false);
  const [externalTicketUrl, setExternalTicketUrl] = useState<string>('');

  // Recurrence configuration state
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrencePattern, setRecurrencePattern] = useState<RecurrencePattern | ''>('');
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(1);
  const [recurrenceEndType, setRecurrenceEndType] = useState<RecurrenceEndType>('END_DATE');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<string>('');
  const [recurrenceOccurrences, setRecurrenceOccurrences] = useState<number>(1);
  const [recurrenceWeeklyDays, setRecurrenceWeeklyDays] = useState<number[]>([]);
  const [recurrenceMonthlyDay, setRecurrenceMonthlyDay] = useState<number | 'LAST' | null>(null);
  const [recurrenceMonthlyDayType, setRecurrenceMonthlyDayType] = useState<'DAY_NUMBER' | 'LAST_DAY'>('DAY_NUMBER');

  // Refs for form fields to enable scroll-to-error functionality
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>>({});

  useEffect(() => {
    if (event) {
      // CRITICAL: Validate fromEmail against the email addresses list
      // If the database value doesn't exist in the list, clear it so validation will catch it
      const validateAndSetFromEmail = async () => {
        let validFromEmail = event.fromEmail || '';

        // Only validate if fromEmail has a value
        if (validFromEmail && validFromEmail.trim() !== '') {
          try {
            const emailAddresses = Array.isArray(initialEmailAddresses)
              ? initialEmailAddresses
              : await fetchTenantEmailAddressesServer(0, 1000);

            // Check if the fromEmail exists in the list
            const emailExists = emailAddresses.some(
              email => email.emailAddress === validFromEmail && email.isActive === true
            );

            if (!emailExists) {
              // Email doesn't exist in the list - clear it so validation will catch it
              console.warn('[EventForm] fromEmail from database does not exist in email addresses list:', {
                fromEmail: validFromEmail,
                availableEmails: emailAddresses.map(e => e.emailAddress),
              });
              validFromEmail = '';
            }
          } catch (error) {
            // If fetching email addresses fails, log error but still clear the field
            // This ensures validation will catch it
            console.error('[EventForm] Failed to validate fromEmail against email addresses list:', error);
            validFromEmail = '';
          }
        }

        // Set form with validated fromEmail
        // Normalize backend HH:mm:ss times to 12h so validation/display stay consistent
        const formData = {
          ...defaultEvent,
          ...event,
          fromEmail: validFromEmail,
          startTime: event.startTime ? to12HourFormat(event.startTime) : '',
          endTime: event.endTime ? to12HourFormat(event.endTime) : '',
          startDate: toDateOnlyYmd(event.startDate) || event.startDate || '',
          endDate: toDateOnlyYmd(event.endDate) || event.endDate || '',
          promotionStartDate: toDateOnlyYmd(event.promotionStartDate) || event.promotionStartDate || '',
        };
        setForm(formData);

        // Load donation metadata (NEW - preferred)
        if (event.donationMetadata) {
          try {
            const donationMetadata = JSON.parse(event.donationMetadata);
            setIsFundraiserEvent(Boolean(donationMetadata.isFundraiserEvent));
            setIsCharityEvent(Boolean(donationMetadata.isCharityEvent));
            setZeroFeeProvider(donationMetadata.zeroFeeProvider || '');
            setGivebutterCampaignId(donationMetadata.givebutterCampaignId || '');
            setUseZeroFeeProvider(Boolean(donationMetadata.zeroFeeProvider));
          } catch (e) {
            console.error('Failed to parse donation metadata', e);
          }
        }
        if (event.externalTicketUrl?.trim()) {
          setUseExternalTicketUrl(true);
          setExternalTicketUrl(event.externalTicketUrl.trim());
        }
        // Fallback: Load from old metadata field (backward compatibility)
        else if (event.metadata) {
          const metadata = parseEventMetadata(event.metadata);
          setIsFundraiserEvent(Boolean(metadata.isFundraiserEvent));
          setIsCharityEvent(Boolean(metadata.isCharityEvent));

          const donationConfig = metadata.donationConfig;
          if (donationConfig) {
            setUseZeroFeeProvider(Boolean(donationConfig.useZeroFeeProvider));
            setZeroFeeProvider(donationConfig.zeroFeeProvider || '');
            setGivebutterCampaignId(donationConfig.givebutterCampaignId || '');
          }
        }

        // Load recurrence metadata (NEW - preferred)
        if (event.eventRecurrenceMetadata) {
          try {
            const recurrenceConfig = JSON.parse(event.eventRecurrenceMetadata);
            setIsRecurring(true);
            setRecurrencePattern((recurrenceConfig.pattern as RecurrencePattern) || '');
            setRecurrenceInterval(recurrenceConfig.interval || 1);
            setRecurrenceEndType((recurrenceConfig.endType as RecurrenceEndType) || 'END_DATE');
            setRecurrenceEndDate(toDateOnlyYmd(recurrenceConfig.endDate) || recurrenceConfig.endDate || '');
            setRecurrenceOccurrences(recurrenceConfig.occurrences || 1);
            setRecurrenceWeeklyDays(recurrenceConfig.weeklyDays || []);
            if (recurrenceConfig.monthlyDay === 'LAST') {
              setRecurrenceMonthlyDay('LAST');
              setRecurrenceMonthlyDayType('LAST_DAY');
            } else if (recurrenceConfig.monthlyDay) {
              setRecurrenceMonthlyDay(recurrenceConfig.monthlyDay);
              setRecurrenceMonthlyDayType('DAY_NUMBER');
            }
          } catch (e) {
            console.error('Failed to parse recurrence metadata', e);
          }
        }
        // Fallback: Load from old metadata field (backward compatibility)
        else if (event.metadata) {
          const metadata = parseEventMetadata(event.metadata);
          if (metadata.isRecurring) {
            const recurrenceConfig = metadata.recurrenceConfig;
            if (recurrenceConfig) {
              setIsRecurring(true);
              setRecurrencePattern((recurrenceConfig.pattern as RecurrencePattern) || '');
              setRecurrenceInterval(recurrenceConfig.interval || 1);
              setRecurrenceEndType((recurrenceConfig.endType as RecurrenceEndType) || 'END_DATE');
              setRecurrenceEndDate(toDateOnlyYmd(recurrenceConfig.endDate) || recurrenceConfig.endDate || '');
              setRecurrenceOccurrences(recurrenceConfig.occurrences || 1);
              setRecurrenceWeeklyDays(recurrenceConfig.weeklyDays || []);
              if (recurrenceConfig.monthlyDay === 'LAST') {
                setRecurrenceMonthlyDay('LAST');
                setRecurrenceMonthlyDayType('LAST_DAY');
              } else if (recurrenceConfig.monthlyDay) {
                setRecurrenceMonthlyDay(recurrenceConfig.monthlyDay);
                setRecurrenceMonthlyDayType('DAY_NUMBER');
              }
            }
          }
        }
      };

      // Call the async function to validate and set fromEmail
      void validateAndSetFromEmail();
    }
  }, [event, initialEmailAddresses]);

  // CRITICAL: Automatically set zero-fee provider configuration when fundraiser/charity is enabled
  useEffect(() => {
    if (isFundraiserEvent || isCharityEvent) {
      // Automatically enable zero-fee provider and set to GIVEBUTTER
      setUseZeroFeeProvider(true);
      // Only set to GIVEBUTTER if it's currently empty or not set
      setZeroFeeProvider(prev => prev || 'GIVEBUTTER');
    } else {
      // If fundraiser/charity is disabled, reset zero-fee provider settings
      setUseZeroFeeProvider(false);
      setZeroFeeProvider('');
      setGivebutterCampaignId('');
    }
  }, [isFundraiserEvent, isCharityEvent]);

  // Function to scroll to the first error field
  const scrollToFirstError = (errorObj?: Record<string, string>) => {
    // Use provided errors or fall back to state
    const errorsToUse = errorObj || errors;
    const firstErrorField = Object.keys(errorsToUse)[0];
    if (firstErrorField && fieldRefs.current[firstErrorField]) {
      const field = fieldRefs.current[firstErrorField];
      // Scroll to field but DON'T focus it immediately
      // This allows all fields to show red borders before focusing
      field.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest'
      });
      // Delay focus slightly to ensure all fields have rendered with red borders
      setTimeout(() => {
        if (fieldRefs.current[firstErrorField]) {
          fieldRefs.current[firstErrorField]?.focus();
        }
      }, 100);
    }
  };

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!form.title) errs.title = 'Title is required';
    if (form.title && form.title.length > 250) errs.title = 'Title must not exceed 250 characters';
    if (form.caption && form.caption.length > 450) errs.caption = 'Caption must not exceed 450 characters';
    if (form.description && form.description.length > 900) errs.description = 'Description must not exceed 900 characters';
    if (form.directionsToVenue && form.directionsToVenue.length > 580) errs.directionsToVenue = 'Directions to Venue must not exceed 580 characters';
    if (!form.eventType || !form.eventType.id) errs.eventType = 'Event type is required';

    // Date validations - convert display format to storage format if needed
    let startDateStr = form.startDate;
    let endDateStr = form.endDate;
    let promotionStartDateStr = form.promotionStartDate;

    // Validate date format (MM/DD/YYYY) and convert to YYYY-MM-DD for comparison
    if (startDateStr) {
      if (!isValidDateFormat(formatDateForDisplay(startDateStr))) {
        errs.startDate = 'Start date must be in MM/DD/YYYY format (e.g., 09/14/2025)';
      } else {
        startDateStr = formatDateForStorage(startDateStr);
      }
    }
    if (endDateStr) {
      if (!isValidDateFormat(formatDateForDisplay(endDateStr))) {
        errs.endDate = 'End date must be in MM/DD/YYYY format (e.g., 09/14/2025)';
      } else {
        endDateStr = formatDateForStorage(endDateStr);
      }
    }
    if (promotionStartDateStr) {
      if (!isValidDateFormat(formatDateForDisplay(promotionStartDateStr))) {
        errs.promotionStartDate = 'Promotion start date must be in MM/DD/YYYY format (e.g., 09/14/2025)';
      } else {
        promotionStartDateStr = formatDateForStorage(promotionStartDateStr);
      }
    }

    if (!startDateStr) errs.startDate = 'Start date is required';
    if (!endDateStr) errs.endDate = 'End date is required';
    if (!promotionStartDateStr) errs.promotionStartDate = 'Promotion start date is required';
    if (!form.startTime) errs.startTime = 'Start time is required';
    if (!form.endTime) errs.endTime = 'End time is required';
    if (!form.admissionType) errs.admissionType = 'Admission type is required';
    if (!form.timezone) errs.timezone = 'Timezone is required';

    // Validate fromEmail
    // CRITICAL: Field is ALWAYS required, regardless of list state
    // This validation MUST catch:
    // 1. Untouched fields (initialized as '' in defaultEvent)
    // 2. Fields cleared by user (set to '' when onChange(undefined) is called)
    // 3. Null/undefined values (from database or API)
    // 4. Whitespace-only values

    const fromEmailValue = form.fromEmail;
    // CRITICAL: Normalize value to handle null, undefined, and empty string
    // This ensures consistent validation regardless of how the value was set
    const normalizedFromEmail = fromEmailValue === null || fromEmailValue === undefined ? '' : String(fromEmailValue);

    // CRITICAL: Check if field is empty (catches untouched fields, cleared fields, whitespace-only)
    // An untouched field will have form.fromEmail === '' (from defaultEvent initialization)
    // This check MUST run even if the user never interacted with the field
    const isFromEmailEmpty = normalizedFromEmail === '' || normalizedFromEmail.trim() === '';

    // DEBUG: Log validation state
    console.log('[EventForm validate] fromEmail validation:', {
      fromEmailValue,
      normalizedFromEmail,
      isFromEmailEmpty,
      isEmailListEmpty,
      fromEmailValueType: typeof fromEmailValue,
    });

    // Second check: Is the email list empty?
    if (isEmailListEmpty) {
      // If list is empty, always show error (user cannot select from empty list)
      // This error takes priority - field cannot be used when list is empty
      errs.fromEmail = 'The from email list is empty. Please contact Admin to add the list of from email addresses.';
      console.log('[EventForm validate] fromEmail error: List is empty');
    } else {
      // List is NOT empty - validate field value
      // CRITICAL: This check MUST run even if the user never touched the field
      // An untouched field will have form.fromEmail === '' which will be caught by isFromEmailEmpty
      //
      // Test Scenario: User hasn't touched field, list is NOT empty, field is empty
      // - form.fromEmail = '' (from defaultEvent initialization)
      // - normalizedFromEmail = String('') = ''
      // - isFromEmailEmpty = '' === '' || ''.trim() === '' = true
      // - isEmailListEmpty = false (list is NOT empty)
      // - Enters this else block
      // - if (isFromEmailEmpty) = true → Sets error: 'Please enter from email address'
      // - Validation returns false → Form submission prevented ✅
      if (isFromEmailEmpty) {
        // Field is empty (untouched, cleared, or whitespace-only) - require selection
        errs.fromEmail = 'Please enter from email address';
        console.log('[EventForm validate] fromEmail error: Field is empty');
      } else if (normalizedFromEmail.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedFromEmail.trim())) {
        // Field has value but format is invalid
        errs.fromEmail = 'Please enter a valid email address';
        console.log('[EventForm validate] fromEmail error: Invalid format');
      } else {
        console.log('[EventForm validate] fromEmail validation passed');
      }
    }

    // Validate external ticket/registration URL
    const externalUrlLabel = form.isRegistrationRequired ? 'registration' : 'ticket';
    if (useExternalTicketUrl) {
      if (!externalTicketUrl?.trim()) {
        errs.externalTicketUrl = `External ${externalUrlLabel} URL is required when enabled`;
      } else if (!/^https?:\/\//i.test(externalTicketUrl.trim())) {
        errs.externalTicketUrl = 'Enter a valid URL starting with http:// or https://';
      }
    }

    // Validate Givebutter configuration
    if (useZeroFeeProvider) {
      if (!zeroFeeProvider) {
        errs.zeroFeeProvider = 'Zero-fee provider is required when using zero-fee provider';
      }
      // Note: givebutterCampaignId is optional - backend will fallback to provider config campaign ID
      // However, it's recommended to set it per-event for better tracking
    }

    // Date and time validations
    // Get today's date in local timezone (YYYY-MM-DD format)
    const today = new Date();
    const todayStr = today.getFullYear() + '-' +
      String(today.getMonth() + 1).padStart(2, '0') + '-' +
      String(today.getDate()).padStart(2, '0');

    // For date validation, compare strings directly to avoid timezone issues
    // YYYY-MM-DD format can be compared lexicographically

    // CRITICAL: Only validate "must be today or in the future" when creating a NEW event
    // When editing an existing event (event.id exists), skip this validation to allow past dates
    const isEditing = event?.id !== undefined && event?.id !== null;

    if (!isEditing) {
      // Only apply "future date" validation for new events
      if (startDateStr && startDateStr < todayStr) {
        errs.startDate = 'Start date must be today or in the future';
      }
      if (endDateStr && endDateStr < todayStr) {
        errs.endDate = 'End date must be today or in the future';
      }
      if (promotionStartDateStr && promotionStartDateStr < todayStr) {
        errs.promotionStartDate = 'Promotion start date must be today or in the future';
      }
    }
    if (startDateStr && endDateStr && endDateStr < startDateStr) {
      errs.endDate = 'End date cannot be before start date';
    }
    if (promotionStartDateStr && startDateStr && promotionStartDateStr > startDateStr) {
      errs.promotionStartDate = 'Promotion start date cannot be after event start date';
    }

    // Time validations
    // CRITICAL: Only validate "must be in the future" when creating a NEW event
    // When editing an existing event, skip this validation to allow past times
    const startTimeStr = form.startTime;
    const endTimeStr = form.endTime;
    if (!isEditing && startDateStr && startTimeStr) {
      const now = new Date();
      const startDateTime = new Date(`${startDateStr}T${convertTo24Hour(startTimeStr)}`);
      if (startDateStr === todayStr && startDateTime < now) {
        errs.startTime = 'Start time must be in the future';
      }
    }
    if (startDateStr && startTimeStr && endDateStr && endTimeStr) {
      const startDateTime = new Date(`${startDateStr}T${convertTo24Hour(startTimeStr)}`);
      const endDateTime = new Date(`${endDateStr}T${convertTo24Hour(endTimeStr)}`);
      if (startDateStr === endDateStr && endDateTime <= startDateTime) {
        errs.endTime = 'End time must be after start time';
      }
    }

    // Custom validation: If guests are allowed, maxGuestsPerAttendee must be > 0
    if (form.allowGuests) {
      if (!form.maxGuestsPerAttendee || Number(form.maxGuestsPerAttendee) <= 0) {
        errs.maxGuestsPerAttendee = 'When guests are allowed, max_guests_per_attendee must be greater than 0';
      }
    }

    // Recurrence validation
    if (isRecurring) {
      if (!recurrencePattern) {
        errs.recurrencePattern = 'Recurrence pattern is required';
      }
      if (!recurrenceEndType) {
        errs.recurrenceEndType = 'End condition is required';
      }
      if (recurrenceEndType === 'END_DATE') {
        if (!recurrenceEndDate) {
          errs.recurrenceEndDate = 'End date is required';
        } else {
          // recurrenceEndDate is already in YYYY-MM-DD format from date input
          const startDateObj = new Date(formatDateForStorage(startDateStr) + 'T00:00:00');
          const endDateObj = new Date(recurrenceEndDate + 'T00:00:00');
          if (isNaN(endDateObj.getTime())) {
            errs.recurrenceEndDate = 'Invalid end date format';
          } else {
            const validation = validateRecurrenceEndDate(startDateObj, endDateObj);
            if (!validation.valid) {
              errs.recurrenceEndDate = validation.error || 'Invalid end date';
            }
          }
        }
      } else if (recurrenceEndType === 'OCCURRENCES') {
        if (!recurrenceOccurrences || recurrenceOccurrences < 1 || recurrenceOccurrences > 1000) {
          errs.recurrenceOccurrences = 'Occurrences must be between 1 and 1000';
        }
      }
      if (recurrencePattern === 'WEEKLY' || recurrencePattern === 'BIWEEKLY') {
        if (!recurrenceWeeklyDays || recurrenceWeeklyDays.length === 0) {
          errs.recurrenceWeeklyDays = 'At least one weekday must be selected';
        }
      }
      if (recurrencePattern === 'MONTHLY') {
        if (recurrenceMonthlyDay === null) {
          errs.recurrenceMonthlyDay = 'Day of month must be specified';
        }
      }
    }

    // CRITICAL: Use flushSync to force immediate state update so red borders appear instantly
    const hasErrors = Object.keys(errs).length > 0;

    if (hasErrors) {
      // Force synchronous state updates so fields show red borders immediately
      flushSync(() => {
        setErrors(errs);
        setShowErrors(true);
      });

      // DO NOT scroll to first error - let all fields show red borders without navigation
      // This ensures users can see all validation errors at once
    } else {
      setErrors({});
      setShowErrors(false);
    }

    return !hasErrors;
  }

  // Helper to convert YYYY-MM-DD to MM/DD/YYYY for display
  function formatDateForDisplay(dateStr: string): string {
    if (!dateStr) return '';
    if (dateStr.match(/^\d{2}\/\d{2}\/\d{4}$/)) return dateStr;
    const ymd = toDateOnlyYmd(dateStr);
    if (!ymd) return dateStr;
    const [year, month, day] = ymd.split('-');
    return `${month}/${day}/${year}`;
  }

  // Helper to convert MM/DD/YYYY to YYYY-MM-DD for storage
  function formatDateForStorage(dateStr: string): string {
    if (!dateStr) return '';
    return toDateOnlyYmd(dateStr) || dateStr;
  }

  // Helper to validate MM/DD/YYYY format (exactly 2 digits for month and day)
  function isValidDateFormat(dateStr: string): boolean {
    if (!dateStr) return false;
    const mmddyyyyPattern = /^(\d{2})\/(\d{2})\/(\d{4})$/;
    const match = dateStr.match(mmddyyyyPattern);
    if (!match) return false;

    const [, month, day, year] = match;
    const monthNum = parseInt(month, 10);
    const dayNum = parseInt(day, 10);
    const yearNum = parseInt(year, 10);

    // Basic validation: month 1-12, day 1-31, year reasonable
    if (monthNum < 1 || monthNum > 12) return false;
    if (dayNum < 1 || dayNum > 31) return false;
    if (yearNum < 1900 || yearNum > 2100) return false;

    // Check if date is actually valid (e.g., not Feb 30)
    const date = new Date(yearNum, monthNum - 1, dayNum);
    return date.getFullYear() === yearNum &&
      date.getMonth() === monthNum - 1 &&
      date.getDate() === dayNum;
  }

  // Helper to check if date format is exactly MM/DD/YYYY (with 2 digits for month and day)
  function isMMDDYYYYFormat(dateStr: string): boolean {
    if (!dateStr) return false;
    // Must match exactly MM/DD/YYYY pattern (2 digits, slash, 2 digits, slash, 4 digits)
    const exactPattern = /^\d{2}\/\d{2}\/\d{4}$/;
    return exactPattern.test(dateStr);
  }

  // Validate date field format and set error if needed
  function validateDateField(name: string, value: string) {
    const displayValue = formatDateForDisplay(value) || value;

    // If empty, no error (required validation happens elsewhere)
    if (!displayValue || displayValue.trim() === '') {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
      return true;
    }

    // Check if format is exactly MM/DD/YYYY
    if (!isMMDDYYYYFormat(displayValue)) {
      setErrors(prev => ({
        ...prev,
        [name]: 'Please enter date in the MM/DD/YYYY format'
      }));
      return false;
    }

    // Check if it's a valid date
    if (!isValidDateFormat(displayValue)) {
      setErrors(prev => ({
        ...prev,
        [name]: 'Please enter a valid date in MM/DD/YYYY format'
      }));
      return false;
    }

    // Clear error if valid
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[name];
      return newErrors;
    });
    return true;
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;

    // Clear error for this field when user starts typing
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }

    if (name === 'eventType') {
      // Find the event type object by id
      const selectedType = eventTypes.find(et => String(et.id) === value);
      setForm((f: EventDetailsDTO) => ({ ...f, eventType: selectedType }));
    } else if (name === 'startTime' || name === 'endTime') {
      // Convert 24-hour value from <input type="time"> to 12-hour AM/PM string
      setForm((f: EventDetailsDTO) => ({ ...f, [name]: to12HourFormat(value) }));
    } else if (name === 'startDate' || name === 'endDate' || name === 'promotionStartDate') {
      // Handle date fields - allow typing in MM/DD/YYYY format
      // Store in YYYY-MM-DD format internally, but display as MM/DD/YYYY
      const formattedValue = formatDateForStorage(value);
      setForm((f: EventDetailsDTO) => ({ ...f, [name]: formattedValue }));
    } else {
      setForm((f: EventDetailsDTO) => ({ ...f, [name]: value }));
    }
  }

  // Handler for date input with formatting - allows digits and forward slashes
  function handleDateChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    const input = e.target;
    const cursorPos = input.selectionStart || 0;

    // Allow only digits and forward slashes, preserve user's input structure
    let cleaned = value.replace(/[^\d\/]/g, '');

    // Auto-format: ensure slashes are in the right places as user types
    // But allow user to type slashes manually too
    const digits = cleaned.replace(/\D/g, '');
    const slashes = cleaned.match(/\//g) || [];

    // Build formatted string: MM/DD/YYYY
    // If user has typed slashes, respect their position; otherwise auto-format
    let formatted = '';
    if (cleaned.includes('/')) {
      // User has typed slashes - preserve their structure but ensure proper format
      // Split by slashes and reconstruct
      const parts = cleaned.split('/').filter(p => p.length > 0);
      if (parts.length >= 1) {
        formatted = parts[0].slice(0, 2); // Month (max 2 digits)
      }
      if (parts.length >= 2) {
        formatted += '/' + parts[1].slice(0, 2); // Day (max 2 digits)
      }
      if (parts.length >= 3) {
        formatted += '/' + parts[2].slice(0, 4); // Year (max 4 digits)
      }
    } else {
      // Auto-format based on digit count
      if (digits.length > 0) {
        formatted = digits.slice(0, 2);
      }
      if (digits.length > 2) {
        formatted += '/' + digits.slice(2, 4);
      }
      if (digits.length > 4) {
        formatted += '/' + digits.slice(4, 8);
      }
    }

    // Store the formatted display value
    // If complete and valid, convert to YYYY-MM-DD for storage
    if (formatted.match(/^\d{2}\/\d{2}\/\d{4}$/) && isValidDateFormat(formatted)) {
      const storageValue = formatDateForStorage(formatted);
      setForm((f: EventDetailsDTO) => ({ ...f, [name]: storageValue }));
      // Clear error if format is correct
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    } else {
      // Store the display value as-is (allows partial dates like "12/0/2025")
      setForm((f: EventDetailsDTO) => ({ ...f, [name]: formatted }));

      // Validate format - show error if format is incorrect
      // Only validate if user has finished typing (has slashes and some digits)
      if (formatted.includes('/') && formatted.length >= 6) {
        validateDateField(name, formatted);
      } else {
        // Clear error while user is still typing
        setErrors(prev => {
          const newErrors = { ...prev };
          delete newErrors[name];
          return newErrors;
        });
      }
    }

    // Restore cursor position
    setTimeout(() => {
      // Calculate cursor position - maintain relative position
      let newCursorPos = cursorPos;
      const displayValue = formatDateForDisplay(form[name as keyof EventDetailsDTO] as string) || formatted;

      // Ensure cursor doesn't go past the end
      newCursorPos = Math.min(newCursorPos, displayValue.length);

      // If cursor would land on a slash after typing a digit, move past it
      if (value.length > (formatDateForDisplay(form[name as keyof EventDetailsDTO] as string) || '').length) {
        // User was typing
        if (newCursorPos < displayValue.length && displayValue[newCursorPos] === '/' && /^\d$/.test(value[cursorPos - 1])) {
          newCursorPos = Math.min(newCursorPos + 1, displayValue.length);
        }
      }

      input.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  }

  // Handler for date field blur - validate format when user leaves the field
  function handleDateBlur(e: React.FocusEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    const displayValue = formatDateForDisplay(form[name as keyof EventDetailsDTO] as string) || value;
    validateDateField(name, displayValue);
  }

  // Handler for key down events to handle deletion without shifting
  function handleDateKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const { name, selectionStart, selectionEnd } = input;
    const cursorPos = selectionStart || 0;
    const hasSelection = selectionStart !== selectionEnd;

    // Always allow forward slash to be typed
    if (e.key === '/' && !e.shiftKey) {
      return; // Let it through
    }

    // Handle backspace/delete to delete character at position without shifting others
    if ((e.key === 'Backspace' || e.key === 'Delete') && !hasSelection) {
      e.preventDefault();

      const currentValue = input.value || '';

      // Determine which character to remove
      let deleteIndex = cursorPos;

      if (e.key === 'Backspace' && cursorPos > 0) {
        deleteIndex = cursorPos - 1;
        // If we're trying to delete a slash, skip it and delete the digit before it
        if (currentValue[deleteIndex] === '/') {
          deleteIndex = Math.max(0, deleteIndex - 1);
        }
      } else if (e.key === 'Delete' && cursorPos < currentValue.length) {
        deleteIndex = cursorPos;
        // If current position is a slash, delete the digit after it
        if (currentValue[deleteIndex] === '/') {
          deleteIndex = Math.min(currentValue.length - 1, deleteIndex + 1);
        }
      } else {
        return; // No valid position
      }

      // Don't delete slashes - maintain structure
      if (currentValue[deleteIndex] === '/') {
        // Just move cursor, don't delete the slash
        setTimeout(() => {
          const newPos = e.key === 'Backspace' ? Math.max(0, cursorPos - 1) : cursorPos;
          input.setSelectionRange(newPos, newPos);
        }, 0);
        return;
      }

      // Remove the character at deleteIndex - this will naturally maintain structure
      // because we're removing from a specific position
      const newValue = currentValue.substring(0, deleteIndex) + currentValue.substring(deleteIndex + 1);

      // Store the new value (allows partial dates like "12/0/2025")
      setForm((f: EventDetailsDTO) => ({ ...f, [name]: newValue }));

      // Update input directly for immediate feedback
      input.value = newValue;

      // Restore cursor position
      setTimeout(() => {
        let newCursorPos = e.key === 'Backspace' ? Math.max(0, cursorPos - 1) : cursorPos;
        // Don't land on a slash
        if (newCursorPos < newValue.length && newValue[newCursorPos] === '/') {
          newCursorPos = e.key === 'Backspace' ? Math.max(0, newCursorPos - 1) : Math.min(newValue.length, newCursorPos + 1);
        }
        input.setSelectionRange(newCursorPos, newCursorPos);
      }, 0);

      return;
    }
  }

  // Handler for calendar date picker
  function handleCalendarDateChange(name: string, dateValue: string) {
    // Convert from YYYY-MM-DD (date input format) to MM/DD/YYYY for display
    if (dateValue && dateValue.match(/^\d{4}-\d{2}-\d{2}$/)) {
      const [year, month, day] = dateValue.split('-');
      const formatted = `${month}/${day}/${year}`;
      setForm((f: EventDetailsDTO) => ({ ...f, [name]: dateValue })); // Store in YYYY-MM-DD format
    }
  }

  function handleReset() {
    setForm({ ...defaultEvent });
    setErrors({});
    setShowErrors(false);
    // Reset fundraiser/charity/Givebutter configuration
    setIsFundraiserEvent(false);
    setIsCharityEvent(false);
    setUseZeroFeeProvider(false);
    setZeroFeeProvider('');
    setGivebutterCampaignId('');
    // Reset recurrence configuration
    setIsRecurring(false);
    setRecurrencePattern('');
    setRecurrenceInterval(1);
    setRecurrenceEndType('END_DATE');
    setRecurrenceEndDate('');
    setRecurrenceOccurrences(1);
    setRecurrenceWeeklyDays([]);
    setRecurrenceMonthlyDay(null);
    setRecurrenceMonthlyDayType('DAY_NUMBER');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation(); // Prevent browser default validation and scrolling

    // DEBUG: Log form state before validation
    console.log('[EventForm handleSubmit] Form state before validation:', {
      fromEmail: form.fromEmail,
      fromEmailType: typeof form.fromEmail,
      fromEmailIsEmpty: !form.fromEmail || form.fromEmail === '' || (typeof form.fromEmail === 'string' && form.fromEmail.trim() === ''),
      isEmailListEmpty,
    });

    // CRITICAL: Always validate before submission
    const isValid = validate();
    console.log('[EventForm handleSubmit] Validation result:', isValid, 'Errors:', errors);

    if (!isValid) {
      console.log('[EventForm handleSubmit] Validation failed - preventing submission');
      return; // Validation failed - prevent submission
    }

    console.log('[EventForm handleSubmit] Validation passed - proceeding with submission');

    // Clear any previous errors and hide error display
    setErrors({});
    setShowErrors(false);

    // Build metadata object from fundraiser/charity/Givebutter configuration
    // CRITICAL: When fundraiser/charity is enabled, ALWAYS set:
    // - useZeroFeeProvider: true
    // - zeroFeeProvider: "GIVEBUTTER"
    // - givebutterCampaignId: from form (or keep existing if editing)
    const isFundraiserOrCharity = isFundraiserEvent || isCharityEvent;

    // Build donation metadata (fundraiser/charity) - SEPARATE from recurrence
    const donationMetadataObj = createDonationMetadata({
      isFundraiserEvent,
      isCharityEvent,
      zeroFeeProvider: isFundraiserOrCharity ? 'GIVEBUTTER' : (useZeroFeeProvider ? zeroFeeProvider : undefined),
      givebutterCampaignId: (isFundraiserOrCharity || zeroFeeProvider === 'GIVEBUTTER') ? (givebutterCampaignId || undefined) : undefined,
    });

    // Calculate end date if "OCCURRENCES" is selected
    let calculatedEndDate: string | undefined = undefined;
    if (isRecurring && recurrenceEndType === 'OCCURRENCES' && recurrencePattern && form.startDate) {
      try {
        const startDateObj = new Date(formatDateForStorage(formatDateForDisplay(form.startDate)) + 'T00:00:00');
        const occurrenceDates = generateOccurrenceDates(
          startDateObj,
          recurrencePattern as RecurrencePattern,
          recurrenceInterval,
          undefined, // No end date limit
          recurrenceOccurrences, // Max occurrences
          recurrenceWeeklyDays.length > 0 ? recurrenceWeeklyDays : undefined,
          recurrenceMonthlyDay === null ? undefined : recurrenceMonthlyDay,
          form.timezone
        );

        // Get the last occurrence date
        if (occurrenceDates.length > 0) {
          const lastDate = occurrenceDates[occurrenceDates.length - 1];
          // Format as YYYY-MM-DD
          calculatedEndDate = toLocalYmdFromDate(lastDate);
        }
      } catch (e) {
        console.error('Failed to calculate recurrence end date', e);
      }
    }

    // Use calculated end date if available, otherwise use the user-selected end date
    const finalEndDate = calculatedEndDate || (recurrenceEndType === 'END_DATE' ? recurrenceEndDate : undefined);

    // Build recurrence metadata - SEPARATE from donation (just the config, not wrapped)
    const recurrenceMetadataObj = isRecurring ? {
      pattern: recurrencePattern || undefined,
      interval: recurrenceInterval,
      endType: recurrenceEndType,
      endDate: finalEndDate, // Include calculated end date even for OCCURRENCES
      occurrences: recurrenceOccurrences,
      weeklyDays: recurrenceWeeklyDays.length > 0 ? recurrenceWeeklyDays : undefined,
      monthlyDay: recurrenceMonthlyDay || undefined,
    } : null;

    // Serialize metadata objects
    const donationMetadataJson = Object.keys(donationMetadataObj).length > 0
      ? serializeEventMetadata(donationMetadataObj)
      : null;

    const recurrenceMetadataJson = recurrenceMetadataObj
      ? JSON.stringify(removeNullUndefined(recurrenceMetadataObj))
      : null;

    // Also create old metadata format for backward compatibility
    const metadataObj = createFundraiserMetadata({
      isFundraiserEvent,
      isCharityEvent,
      // Always set to true if fundraiser/charity is enabled
      useZeroFeeProvider: isFundraiserOrCharity ? true : useZeroFeeProvider,
      // Always set to GIVEBUTTER if fundraiser/charity is enabled, otherwise use selected value
      zeroFeeProvider: isFundraiserOrCharity ? 'GIVEBUTTER' : (useZeroFeeProvider ? zeroFeeProvider : undefined),
      // Include campaign ID if using GIVEBUTTER (either auto-set for fundraiser/charity or manually selected)
      givebutterCampaignId: (isFundraiserOrCharity || zeroFeeProvider === 'GIVEBUTTER') ? (givebutterCampaignId || undefined) : undefined,
    });

    const recurrenceMetadataObjOld = createRecurrenceMetadata({
      isRecurring,
      pattern: recurrencePattern || undefined,
      interval: recurrenceInterval,
      endType: recurrenceEndType,
      endDate: finalEndDate, // Use calculated end date even for OCCURRENCES
      occurrences: recurrenceOccurrences,
      weeklyDays: recurrenceWeeklyDays.length > 0 ? recurrenceWeeklyDays : undefined,
      monthlyDay: recurrenceMonthlyDay || undefined,
    });

    // Merge with existing metadata if any
    const existingMetadata = form.metadata ? parseEventMetadata(form.metadata) : {};
    const mergedMetadata = { ...existingMetadata, ...metadataObj, ...recurrenceMetadataObjOld };

    // Ensure dates are in YYYY-MM-DD format before submitting
    // Ensure all booleans are true/false
    const sanitizedForm = {
      ...form,
      // Blank -> backend generates a unique slug from the title.
      slug: slugifyEventTitle(form.slug),
      // NEW: Send as separate fields
      donationMetadata: donationMetadataJson,
      eventRecurrenceMetadata: recurrenceMetadataJson,
      // OLD: Keep metadata for backward compatibility during migration
      metadata: serializeEventMetadata(mergedMetadata),
      // CRITICAL: Explicitly set recurrence DTO fields from form state
      isRecurring: isRecurring,
      recurrencePattern: isRecurring ? (recurrencePattern || undefined) : undefined,
      recurrenceInterval: isRecurring ? recurrenceInterval : undefined,
      recurrenceEndType: isRecurring ? recurrenceEndType : undefined,
      recurrenceEndDate: isRecurring ? finalEndDate : undefined,
      recurrenceOccurrences: isRecurring && recurrenceEndType === 'OCCURRENCES' ? recurrenceOccurrences : undefined,
      recurrenceWeeklyDays: isRecurring && (recurrencePattern === 'WEEKLY' || recurrencePattern === 'BIWEEKLY') && recurrenceWeeklyDays.length > 0 ? recurrenceWeeklyDays : undefined,
      recurrenceMonthlyDay: isRecurring && recurrencePattern === 'MONTHLY' ? (recurrenceMonthlyDay === 'LAST' ? null : recurrenceMonthlyDay) : undefined,
      recurrenceSeriesId: isRecurring ? (form.id || undefined) : undefined,
      parentEventId: undefined, // Parent events have no parent
      startDate: formatDateForStorage(formatDateForDisplay(form.startDate)),
      endDate: formatDateForStorage(formatDateForDisplay(form.endDate)),
      promotionStartDate: formatDateForStorage(formatDateForDisplay(form.promotionStartDate)),
      isActive: !!form.isActive,
      allowGuests: !!form.allowGuests,
      requireGuestApproval: !!form.requireGuestApproval,
      enableGuestPricing: !!form.enableGuestPricing,
      isRegistrationRequired: !!form.isRegistrationRequired,
      isSportsEvent: !!form.isSportsEvent,
      isCompetitionEvent: !!form.isCompetitionEvent,
      isLive: !!form.isLive,
      isFeaturedEvent: !!form.isFeaturedEvent,
      featuredEventPriorityRanking: Number(form.featuredEventPriorityRanking) || 0,
      liveEventPriorityRanking: Number(form.liveEventPriorityRanking) || 0,
      paymentFlowMode: form.paymentFlowMode || 'STRIPE_ONLY',
      manualPaymentEnabled: !!form.manualPaymentEnabled,
      manualPaymentPhoneRequired: !!form.manualPaymentPhoneRequired,
      externalTicketUrl: useExternalTicketUrl ? (externalTicketUrl?.trim() || undefined) : undefined,
    };
    onSubmit(sanitizedForm);
  }

  // Function to get error count for display
  const getErrorCount = () => Object.keys(errors).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Help Tooltip - Events Page Filtering and Display Rules */}
      <div className="p-3 bg-sky-50 border-2 border-sky-200 rounded-xl flex items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-medium text-sky-900">
            Need help creating or editing an event? Hover the tip icon for page rules and filtering notes.
          </span>
          <EventFormHelpTooltip fieldName="Event Form" />
        </div>
      </div>

      <AdminViewSectionCard
        title="Basics"
        subtitle="Title, share link, caption, description, and event type"
        tone={ADMIN_VIEW_TONES.blue}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        }
      >
      <div>
        <label className="block font-medium">Title * <span className="text-sm text-gray-500">({(form.title || '').length}/250)</span></label>
        <input
          ref={(el) => { if (el) fieldRefs.current.title = el; }}
          name="title"
          value={form.title}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.title ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          maxLength={250}
        />
        {errors.title && <div className="text-red-500 text-sm mt-1">{errors.title}</div>}
      </div>
      <div>
        <label className="block font-medium" htmlFor="event-slug">
          Share link <span className="text-sm text-gray-500">(optional)</span>
        </label>
        <div className={`flex items-stretch w-full border rounded overflow-hidden ${errors.slug ? 'border-red-500' : 'border-gray-300'}`}>
          <span className="bg-gray-50 px-2 py-2 text-sm text-gray-500 border-r border-gray-300 whitespace-nowrap">/events/</span>
          <input
            id="event-slug"
            ref={(el) => { if (el) fieldRefs.current.slug = el; }}
            name="slug"
            value={form.slug || ''}
            onChange={handleChange}
            onBlur={() => setForm((f) => ({ ...f, slug: slugifyEventTitle(f.slug) }))}
            placeholder={slugifyEventTitle(form.title) || 'made-from-the-title'}
            className="flex-1 p-2 outline-none"
            maxLength={EVENT_SLUG_MAX_LENGTH}
          />
        </div>
        <p className="text-xs text-gray-500 mt-1">
          The readable web address people get from the Share button, e.g. /events/new-years-eve-2026. Leave it blank and it is
          made from the title when you save. If you change it after sharing, links that use the old wording stop working
          (links with the event number keep working).
        </p>
        {errors.slug && <div className="text-red-500 text-sm mt-1">{errors.slug}</div>}
      </div>
      <div>
        <label className="block font-medium">Caption <span className="text-sm text-gray-500">({(form.caption || '').length}/450)</span></label>
        <input
          ref={(el) => { if (el) fieldRefs.current.caption = el; }}
          name="caption"
          value={form.caption}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.caption ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          maxLength={450}
        />
        {errors.caption && <div className="text-red-500 text-sm mt-1">{errors.caption}</div>}
      </div>
      <div>
        <div className="mb-2 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-sm text-blue-700">
          <strong className="block font-semibold text-blue-800">Tip for rich paragraphs:</strong>
          The display page renders a new paragraph whenever you leave a completely blank line in this
          field (press Enter twice between paragraphs). Feel free to add as many paragraphs as needed—the
          layout expands automatically to fit your content.
        </div>
        <label className="block font-medium">Description <span className="text-sm text-gray-500">({(form.description || '').length}/900)</span></label>
        <textarea
          ref={(el) => { if (el) fieldRefs.current.description = el; }}
          name="description"
          value={form.description ?? ""}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.description ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          maxLength={900}
          rows={4}
        />
        {errors.description && <div className="text-red-500 text-sm mt-1">{errors.description}</div>}
      </div>
      <div>
        <label className="block font-medium">Event Type *</label>
        <select
          ref={(el) => { if (el) fieldRefs.current.eventType = el; }}
          name="eventType"
          value={form.eventType?.id ?? ''}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.eventType ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
        >
          <option value="">Select event type</option>
          {eventTypes.map((et) => (
            <option key={et.id} value={et.id}>{et.name}</option>
          ))}
        </select>
        {errors.eventType && <div className="text-red-500 text-sm mt-1">{errors.eventType}</div>}
      </div>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Schedule"
        subtitle="Dates, times, and timezone"
        tone={ADMIN_VIEW_TONES.amber}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        }
      >
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="block font-medium">Start Date *</label>
          <div className="relative">
            <input
              ref={(el) => { if (el) fieldRefs.current.startDate = el; }}
              type="text"
              name="startDate"
              value={formatDateForDisplay(form.startDate)}
              onChange={handleDateChange}
              onKeyDown={handleDateKeyDown}
              onBlur={handleDateBlur}
              placeholder="MM/DD/YYYY"
              pattern="\d{2}/\d{2}/\d{4}"
              className={`w-full border rounded p-2 pr-10 ${errors.startDate ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded cursor-pointer z-10"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const buttonRect = e.currentTarget.getBoundingClientRect();
                const dateInput = document.createElement('input');
                dateInput.type = 'date';
                dateInput.value = formatDateForStorage(formatDateForDisplay(form.startDate)) || '';
                // Position it near the button using fixed positioning
                dateInput.style.position = 'fixed';
                dateInput.style.left = `${buttonRect.left}px`;
                dateInput.style.top = `${buttonRect.bottom + 4}px`;
                dateInput.style.width = '1px';
                dateInput.style.height = '1px';
                dateInput.style.opacity = '0.01';
                dateInput.style.pointerEvents = 'none';
                dateInput.style.zIndex = '9999';
                document.body.appendChild(dateInput);

                // Use requestAnimationFrame to ensure element is in DOM before showing picker
                requestAnimationFrame(() => {
                  try {
                    dateInput.showPicker?.();
                  } catch (err) {
                    // Fallback: focus the input to trigger picker
                    dateInput.focus();
                    dateInput.click();
                  }
                });

                dateInput.onchange = (ev: any) => {
                  if (ev.target.value) {
                    handleCalendarDateChange('startDate', ev.target.value);
                  }
                  if (dateInput.parentNode) {
                    document.body.removeChild(dateInput);
                  }
                };
                dateInput.onblur = () => {
                  setTimeout(() => {
                    if (dateInput.parentNode) {
                      document.body.removeChild(dateInput);
                    }
                  }, 100);
                };
              }}
            >
              <FaCalendarAlt className="text-gray-400" size={16} />
            </button>
          </div>
          {errors.startDate && <div className="text-red-500 text-sm mt-1">{errors.startDate}</div>}
          <p className="text-xs text-gray-500 mt-1">Format: MM/DD/YYYY (e.g., 09/14/2025) or click calendar icon</p>
        </div>
        <div className="flex-1">
          <label className="block font-medium">End Date *</label>
          <div className="relative">
            <input
              ref={(el) => { if (el) fieldRefs.current.endDate = el; }}
              type="text"
              name="endDate"
              value={formatDateForDisplay(form.endDate)}
              onChange={handleDateChange}
              onKeyDown={handleDateKeyDown}
              onBlur={handleDateBlur}
              placeholder="MM/DD/YYYY"
              pattern="\d{2}/\d{2}/\d{4}"
              className={`w-full border rounded p-2 pr-10 ${errors.endDate ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded cursor-pointer z-10"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const buttonRect = e.currentTarget.getBoundingClientRect();
                const dateInput = document.createElement('input');
                dateInput.type = 'date';
                dateInput.value = formatDateForStorage(formatDateForDisplay(form.endDate)) || '';
                // Position it near the button using fixed positioning
                dateInput.style.position = 'fixed';
                dateInput.style.left = `${buttonRect.left}px`;
                dateInput.style.top = `${buttonRect.bottom + 4}px`;
                dateInput.style.width = '1px';
                dateInput.style.height = '1px';
                dateInput.style.opacity = '0.01';
                dateInput.style.pointerEvents = 'none';
                dateInput.style.zIndex = '9999';
                document.body.appendChild(dateInput);

                // Use requestAnimationFrame to ensure element is in DOM before showing picker
                requestAnimationFrame(() => {
                  try {
                    dateInput.showPicker?.();
                  } catch (err) {
                    // Fallback: focus the input to trigger picker
                    dateInput.focus();
                    dateInput.click();
                  }
                });

                dateInput.onchange = (ev: any) => {
                  if (ev.target.value) {
                    handleCalendarDateChange('endDate', ev.target.value);
                  }
                  if (dateInput.parentNode) {
                    document.body.removeChild(dateInput);
                  }
                };
                dateInput.onblur = () => {
                  setTimeout(() => {
                    if (dateInput.parentNode) {
                      document.body.removeChild(dateInput);
                    }
                  }, 100);
                };
              }}
            >
              <FaCalendarAlt className="text-gray-400" size={16} />
            </button>
          </div>
          {errors.endDate && <div className="text-red-500 text-sm mt-1">{errors.endDate}</div>}
          <p className="text-xs text-gray-500 mt-1">Format: MM/DD/YYYY (e.g., 09/14/2025) or click calendar icon</p>
        </div>
      </div>
      <div>
        <label className="block font-medium">Promotion Start Date *</label>
        <div className="relative">
          <input
            ref={(el) => { if (el) fieldRefs.current.promotionStartDate = el; }}
            type="text"
            name="promotionStartDate"
            value={formatDateForDisplay(form.promotionStartDate)}
            onChange={handleDateChange}
            onKeyDown={handleDateKeyDown}
            onBlur={handleDateBlur}
            placeholder="MM/DD/YYYY"
            pattern="\d{2}/\d{2}/\d{4}"
            className={`w-full border rounded p-2 pr-10 ${errors.promotionStartDate ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          />
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded cursor-pointer z-10"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const buttonRect = e.currentTarget.getBoundingClientRect();
              const dateInput = document.createElement('input');
              dateInput.type = 'date';
              dateInput.value = formatDateForStorage(formatDateForDisplay(form.promotionStartDate)) || '';
              // Position it near the button using fixed positioning
              dateInput.style.position = 'fixed';
              dateInput.style.left = `${buttonRect.left}px`;
              dateInput.style.top = `${buttonRect.bottom + 4}px`;
              dateInput.style.width = '1px';
              dateInput.style.height = '1px';
              dateInput.style.opacity = '0.01';
              dateInput.style.pointerEvents = 'none';
              dateInput.style.zIndex = '9999';
              document.body.appendChild(dateInput);

              // Use requestAnimationFrame to ensure element is in DOM before showing picker
              requestAnimationFrame(() => {
                try {
                  dateInput.showPicker?.();
                } catch (err) {
                  // Fallback: focus the input to trigger picker
                  dateInput.focus();
                  dateInput.click();
                }
              });

              dateInput.onchange = (ev: any) => {
                if (ev.target.value) {
                  handleCalendarDateChange('promotionStartDate', ev.target.value);
                }
                if (dateInput.parentNode) {
                  document.body.removeChild(dateInput);
                }
              };
              dateInput.onblur = () => {
                setTimeout(() => {
                  if (dateInput.parentNode) {
                    document.body.removeChild(dateInput);
                  }
                }, 100);
              };
            }}
          >
            <FaCalendarAlt className="text-gray-400" size={16} />
          </button>
        </div>
        {errors.promotionStartDate && <div className="text-red-500 text-sm mt-1">{errors.promotionStartDate}</div>}
        <p className="text-sm text-gray-500 mt-1">When should promotion for this event begin? Format: MM/DD/YYYY (e.g., 09/14/2025) or click calendar icon</p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 min-w-0">
          <label className="block font-medium text-sm sm:text-base">Start Time *</label>
          <input
            ref={(el) => { if (el) fieldRefs.current.startTime = el; }}
            type="time"
            name="startTime"
            value={to24HourFormat(form.startTime)}
            onChange={handleChange}
            className={`w-full border rounded p-1.5 sm:p-2 text-sm sm:text-base ${errors.startTime ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          />
          {errors.startTime && <div className="text-red-500 text-xs sm:text-sm mt-1">{errors.startTime}</div>}
        </div>
        <div className="flex-1 min-w-0">
          <label className="block font-medium text-sm sm:text-base">End Time *</label>
          <input
            ref={(el) => { if (el) fieldRefs.current.endTime = el; }}
            type="time"
            name="endTime"
            value={to24HourFormat(form.endTime)}
            onChange={handleChange}
            className={`w-full border rounded p-1.5 sm:p-2 text-sm sm:text-base ${errors.endTime ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          />
          {errors.endTime && <div className="text-red-500 text-xs sm:text-sm mt-1">{errors.endTime}</div>}
        </div>
      </div>
      <div>
        <label className="block font-medium">Timezone *</label>
        <select
          ref={(el) => { if (el) fieldRefs.current.timezone = el; }}
          name="timezone"
          value={form.timezone || ''}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.timezone ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
        >
          <option value="">Select timezone</option>
          {timezones.map((tz) => (
            <option key={tz} value={tz}>{tz}</option>
          ))}
        </select>
        {errors.timezone && <div className="text-red-500 text-sm mt-1">{errors.timezone}</div>}
      </div>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Venue"
        subtitle="Location, directions, and capacity"
        tone={ADMIN_VIEW_TONES.teal}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        }
      >
      <div>
        <label className="block font-medium">Location</label>
        <input
          ref={(el) => { if (el) fieldRefs.current.location = el; }}
          name="location"
          value={form.location}
          onChange={handleChange}
          className="w-full border border-gray-300 rounded p-2 focus:border-blue-500 focus:ring-blue-500"
        />
      </div>
      <div>
        <label className="block font-medium">Directions to Venue <span className="text-sm text-gray-500">({(form.directionsToVenue || '').length}/580)</span></label>
        <textarea
          ref={(el) => { if (el) fieldRefs.current.directionsToVenue = el; }}
          name="directionsToVenue"
          value={form.directionsToVenue ?? ""}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.directionsToVenue ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          maxLength={580}
          rows={3}
        />
        {errors.directionsToVenue && <div className="text-red-500 text-sm mt-1">{errors.directionsToVenue}</div>}
      </div>
      <div>
        <label className="block font-medium">Capacity</label>
        <input
          ref={(el) => { if (el) fieldRefs.current.capacity = el; }}
          type="number"
          name="capacity"
          value={form.capacity ?? ''}
          onChange={handleChange}
          className="w-full border border-gray-300 rounded p-2 focus:border-blue-500 focus:ring-blue-500"
        />
      </div>
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Admission & options"
        subtitle="Ticket type, guest rules, sports, competition, and live/featured flags"
        tone={ADMIN_VIEW_TONES.violet}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
          </svg>
        }
      >
      <div>
        <label className="block font-medium">Admission Type *</label>
        <select
          ref={(el) => { if (el) fieldRefs.current.admissionType = el; }}
          name="admissionType"
          value={form.admissionType}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.admissionType ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
        >
          <option value="">Select admission type</option>
          <option value="free">Free</option>
          <option value="ticketed">Ticketed</option>
        </select>
        {errors.admissionType && <div className="text-red-500 text-sm mt-1">{errors.admissionType}</div>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {[
          { name: 'isActive', label: 'Active', checked: form.isActive ?? false },
          { name: 'allowGuests', label: 'Allow Guests', checked: form.allowGuests ?? false },
          { name: 'requireGuestApproval', label: 'Require Guest Approval', checked: form.requireGuestApproval ?? false },
          { name: 'enableGuestPricing', label: 'Enable Guest Pricing', checked: form.enableGuestPricing ?? false },
          { name: 'isRegistrationRequired', label: 'Registration Required', checked: form.isRegistrationRequired ?? false },
          { name: 'isSportsEvent', label: 'Sports Event', checked: form.isSportsEvent ?? false },
          { name: 'isCompetitionEvent', label: 'Competition Event', checked: form.isCompetitionEvent ?? false },
          { name: 'isLive', label: 'Live Event', checked: form.isLive ?? false },
          { name: 'isFeaturedEvent', label: 'Featured Event', checked: form.isFeaturedEvent ?? false },
        ].map(({ name, label, checked }) => (
          <div key={name} className="custom-grid-cell">
            <label className="flex flex-col items-center">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  name={name}
                  checked={checked}
                  onChange={e => setForm(f => ({ ...f, [name]: e.target.checked }))}
                  onClick={(e) => e.stopPropagation()}
                  className="custom-checkbox custom-checkbox--yellow"
                />
                <span className="custom-checkbox-tick">
                  {checked && (
                    <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="mt-2 text-sm font-semibold text-center select-none break-words max-w-[8rem]">{label}</span>
            </label>
          </div>
        ))}
      </div>

      {form.isCompetitionEvent && form.id && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg">
          <p className="text-sm text-rose-800 mb-3">
            Competition mode is enabled. Configure the catalog, settings, and results in the admin competitions section.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href={`/admin/events/${form.id}/competitions/list`}
              className="w-full flex-shrink-0 h-14 rounded-xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
              title="Competitions"
              aria-label="Competitions"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-emerald-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h10M4 18h10" />
                </svg>
              </div>
              <span className="font-semibold text-emerald-700">Competitions</span>
            </Link>
            <Link
              href={`/admin/events/${form.id}/competitions/settings`}
              className="w-full flex-shrink-0 h-14 rounded-xl bg-violet-100 hover:bg-violet-200 flex items-center justify-center gap-3 transition-all duration-300 hover:scale-105"
              title="Competition settings"
              aria-label="Competition settings"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-violet-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <span className="font-semibold text-violet-700">Competition settings</span>
            </Link>
          </div>
        </div>
      )}
      </AdminViewSectionCard>

      {/* Payment Configuration Section */}
      <AdminViewSectionCard
        title="Payment configuration"
        subtitle="Stripe, manual (Zelle / Venmo / Cash App), or hybrid"
        tone={ADMIN_VIEW_TONES.emerald}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        }
      >
        {showPaymentReadinessWarn ? (
          <TenantPaymentReadinessBanner readiness={paymentReadiness} />
        ) : null}
        <p className="text-sm text-gray-600 mb-4">
          Configure how payments are processed for this event. Choose between Stripe-only, Manual-only (Zelle, Venmo, Cash App, etc.), or Hybrid mode.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block font-medium mb-2">Payment Flow Mode *</label>
            <select
              ref={(el) => { if (el) fieldRefs.current.paymentFlowMode = el; }}
              name="paymentFlowMode"
              value={form.paymentFlowMode || 'STRIPE_ONLY'}
              onChange={handleChange}
              className={`w-full border rounded-xl focus:ring-blue-500 px-4 py-3 text-base ${errors.paymentFlowMode ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-400 focus:border-blue-500'}`}
            >
              <option value="STRIPE_ONLY">Stripe Only</option>
              <option value="MANUAL_ONLY">Manual Only (Zelle, Venmo, Cash App, etc.)</option>
              <option value="HYBRID">Hybrid (Both Stripe and Manual)</option>
            </select>
            {errors.paymentFlowMode && <div className="text-red-500 text-sm mt-1">{errors.paymentFlowMode}</div>}
            <p className="text-xs text-gray-500 mt-1">
              <strong>Stripe Only:</strong> All payments processed through Stripe checkout<br />
              <strong>Manual Only:</strong> All payments use fee-free methods (Zelle, Venmo, Cash App, Cash, Check)<br />
              <strong>Hybrid:</strong> Users can choose between Stripe or manual payment methods
            </p>
          </div>

          <div className="flex flex-col justify-start">
            <label className="block font-medium mb-2">Manual Payment Enabled</label>
            <div className="custom-grid-cell">
              <label className="flex flex-col items-center">
                <span className="relative flex items-center justify-center">
                  <input
                    ref={(el) => { if (el) fieldRefs.current.manualPaymentEnabled = el; }}
                    type="checkbox"
                    name="manualPaymentEnabled"
                    checked={form.manualPaymentEnabled ?? false}
                    onChange={e => setForm(f => ({ ...f, manualPaymentEnabled: e.target.checked }))}
                    onClick={(e) => e.stopPropagation()}
                    className="custom-checkbox custom-checkbox--yellow"
                    disabled={form.paymentFlowMode === 'STRIPE_ONLY'}
                  />
                  <span className="custom-checkbox-tick">
                    {(form.manualPaymentEnabled ?? false) && (
                      <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                      </svg>
                    )}
                  </span>
                </span>
                <span className="mt-2 text-sm font-semibold text-center select-none break-words max-w-[8rem]">Enable Manual Payment</span>
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {form.paymentFlowMode === 'STRIPE_ONLY'
                ? 'Enable manual payments by selecting "Manual Only" or "Hybrid" mode above.'
                : 'When enabled, users can pay via Zelle, Venmo, Cash App, Cash, Check, or other manual methods.'}
            </p>
            {event?.id && form.paymentFlowMode !== 'STRIPE_ONLY' && (
              <p className="text-xs mt-2">
                <a href={`/admin/events/${event.id}/manual-payment-methods`} className="text-teal-700 font-semibold underline">
                  Choose accepted methods and payment details (Zelle email, check payee, ...)
                </a>
              </p>
            )}
          </div>

          <div className="flex flex-col justify-start">
            <label className="block font-medium mb-2">Require Phone Number (Manual Checkout)</label>
            <div className="custom-grid-cell">
              <label className="flex flex-col items-center">
                <span className="relative flex items-center justify-center">
                  <input
                    ref={(el) => { if (el) fieldRefs.current.manualPaymentPhoneRequired = el; }}
                    type="checkbox"
                    name="manualPaymentPhoneRequired"
                    checked={form.manualPaymentPhoneRequired ?? false}
                    onChange={e => setForm(f => ({ ...f, manualPaymentPhoneRequired: e.target.checked }))}
                    onClick={(e) => e.stopPropagation()}
                    className="custom-checkbox custom-checkbox--yellow"
                    disabled={form.paymentFlowMode === 'STRIPE_ONLY' || !(form.manualPaymentEnabled ?? false)}
                  />
                  <span className="custom-checkbox-tick">
                    {(form.manualPaymentPhoneRequired ?? false) && (
                      <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                      </svg>
                    )}
                  </span>
                </span>
                <span className="mt-2 text-sm font-semibold text-center select-none break-words max-w-[9rem]">Require Phone Number</span>
              </label>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {form.paymentFlowMode === 'STRIPE_ONLY' || !(form.manualPaymentEnabled ?? false)
                ? 'Enable Manual Payment first to require a phone number at manual checkout.'
                : 'When enabled, buyers must enter a phone number on /events/[id]/manual-checkout before submitting.'}
            </p>
          </div>
        </div>
      </AdminViewSectionCard>

      {/* External ticket purchase URL, or registration URL when Registration Required is on */}
      <AdminViewSectionCard
        title={form.isRegistrationRequired ? 'External registration URL' : 'External ticket purchase URL'}
        subtitle={
          form.isRegistrationRequired
            ? 'Send Register to an external vendor (e.g. Zeffy) in a new tab.'
            : 'Send Buy Tickets to an external vendor (e.g. Zeffy) in a new tab. Set Admission type to "Ticketed".'
        }
        tone={ADMIN_VIEW_TONES.cyan}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        }
      >
        <div className="space-y-4">
          <label className="flex items-center gap-3 cursor-pointer" htmlFor="useExternalTicketUrl">
            <span className="relative flex items-center justify-center flex-shrink-0">
              <input
                type="checkbox"
                id="useExternalTicketUrl"
                checked={useExternalTicketUrl}
                onChange={(e) => setUseExternalTicketUrl(e.target.checked)}
                onClick={(e) => e.stopPropagation()}
                className="custom-checkbox custom-checkbox--yellow"
              />
              <span className="custom-checkbox-tick">
                {useExternalTicketUrl && (
                  <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                  </svg>
                )}
              </span>
            </span>
            <span className="text-xl font-semibold text-gray-900">
              {form.isRegistrationRequired ? 'Use external registration URL' : 'Use external ticket purchase URL'}
            </span>
          </label>
          {useExternalTicketUrl && (
            <div>
              <label htmlFor="externalTicketUrl" className="block font-medium mb-1 text-gray-700">
                {form.isRegistrationRequired ? 'External registration URL *' : 'External ticket URL *'}
              </label>
              <input
                ref={(el) => { if (el) fieldRefs.current.externalTicketUrl = el; }}
                type="url"
                id="externalTicketUrl"
                value={externalTicketUrl}
                onChange={(e) => {
                  setExternalTicketUrl(e.target.value);
                  if (errors.externalTicketUrl) {
                    setErrors(prev => {
                      const next = { ...prev };
                      delete next.externalTicketUrl;
                      return next;
                    });
                  }
                }}
                placeholder={form.isRegistrationRequired ? 'https://www.zeffy.com/en-US/registration/…' : 'https://www.zeffy.com/en-US/ticketing/…'}
                className={`w-full border rounded-xl focus:ring-blue-500 px-4 py-3 text-base ${errors.externalTicketUrl ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-400 focus:border-blue-500'}`}
              />
              {errors.externalTicketUrl && (
                <div className="text-red-500 text-sm mt-1">{errors.externalTicketUrl}</div>
              )}
              <p className="text-xs text-gray-500 mt-1">
                {form.isRegistrationRequired
                  ? 'Full URL to the vendor registration page. Register opens this link in a new browser tab.'
                  : 'Full URL to the vendor ticketing page. Buy Tickets opens this link in a new browser tab.'}
              </p>
            </div>
          )}
        </div>
      </AdminViewSectionCard>

      {/* Fundraiser & Charity Configuration Section */}
      <AdminViewSectionCard
        title="Fundraiser & charity"
        subtitle="Zero-fee providers and Givebutter campaign settings"
        tone={ADMIN_VIEW_TONES.fuchsia}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-6">
          <div className="custom-grid-cell">
            <label className="flex flex-col items-center" htmlFor="isFundraiserEvent">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  id="isFundraiserEvent"
                  checked={isFundraiserEvent}
                  onChange={(e) => {
                    const newValue = e.target.checked;
                    setIsFundraiserEvent(newValue);
                    // If fundraiser is checked, uncheck charity (radio button behavior)
                    if (newValue) {
                      setIsCharityEvent(false);
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="custom-checkbox custom-checkbox--yellow"
                />
                <span className="custom-checkbox-tick">
                  {isFundraiserEvent && (
                    <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="mt-2 text-sm font-semibold text-center select-none break-words max-w-[8rem]">Is Fundraiser Event</span>
            </label>
          </div>

          <div className="custom-grid-cell">
            <label className="flex flex-col items-center" htmlFor="isCharityEvent">
              <span className="relative flex items-center justify-center">
                <input
                  type="checkbox"
                  id="isCharityEvent"
                  checked={isCharityEvent}
                  onChange={(e) => {
                    const newValue = e.target.checked;
                    setIsCharityEvent(newValue);
                    // If charity is checked, uncheck fundraiser (radio button behavior)
                    if (newValue) {
                      setIsFundraiserEvent(false);
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="custom-checkbox custom-checkbox--yellow"
                />
                <span className="custom-checkbox-tick">
                  {isCharityEvent && (
                    <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                    </svg>
                  )}
                </span>
              </span>
              <span className="mt-2 text-sm font-semibold text-center select-none break-words max-w-[8rem]">Is Charity Event</span>
            </label>
          </div>
        </div>

        {/* Zero-Fee Provider Configuration */}
        <div className="mt-6 p-4 bg-white/70 rounded-lg border border-gray-200 backdrop-blur-sm">
          <h4 className="text-md font-semibold mb-4 text-gray-800">Zero-Fee Payment Provider</h4>

          <div className="flex justify-start mb-4">
            <div className="custom-grid-cell" style={{ minWidth: '120px' }}>
              <label className="flex flex-col items-center" htmlFor="useZeroFeeProvider">
                <span className="relative flex items-center justify-center">
                  <input
                    type="checkbox"
                    id="useZeroFeeProvider"
                    checked={useZeroFeeProvider}
                    disabled={isFundraiserEvent || isCharityEvent} // Disable if fundraiser/charity is enabled (auto-enabled)
                    onChange={(e) => {
                      // Only allow changes if fundraiser/charity is not enabled
                      if (!isFundraiserEvent && !isCharityEvent) {
                        setUseZeroFeeProvider(e.target.checked);
                        if (!e.target.checked) {
                          setZeroFeeProvider('');
                          setGivebutterCampaignId('');
                        }
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="custom-checkbox custom-checkbox--yellow"
                    title={isFundraiserEvent || isCharityEvent ? "Automatically enabled for fundraiser/charity events" : ""}
                  />
                  <span className="custom-checkbox-tick">
                    {useZeroFeeProvider && (
                      <svg className="w-6 h-6 text-gray-800" fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l5 5L19 7" />
                      </svg>
                    )}
                  </span>
                </span>
                <span className="mt-2 text-sm font-semibold text-center select-none break-words max-w-[8rem]">Use Zero-Fee Provider</span>
              </label>
            </div>
          </div>

          {useZeroFeeProvider && (
            <div className="ml-6 space-y-4">
              <div>
                <label htmlFor="zeroFeeProvider" className="block text-sm font-medium text-gray-700 mb-1">
                  Zero-Fee Provider *
                  {(isFundraiserEvent || isCharityEvent) && (
                    <span className="ml-2 text-xs text-gray-500">(Auto-set to GIVEBUTTER for fundraiser/charity events)</span>
                  )}
                </label>
                <select
                  id="zeroFeeProvider"
                  value={zeroFeeProvider}
                  disabled={isFundraiserEvent || isCharityEvent} // Disable if fundraiser/charity is enabled (auto-set to GIVEBUTTER)
                  onChange={(e) => {
                    // Only allow changes if fundraiser/charity is not enabled
                    if (!isFundraiserEvent && !isCharityEvent) {
                      setZeroFeeProvider(e.target.value);
                      if (e.target.value !== 'GIVEBUTTER') {
                        setGivebutterCampaignId('');
                      }
                    }
                    // Clear error when user selects a provider
                    if (errors.zeroFeeProvider) {
                      setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.zeroFeeProvider;
                        return newErrors;
                      });
                    }
                  }}
                  className={`w-full border rounded p-2 focus:ring-blue-500 ${errors.zeroFeeProvider
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-gray-300 focus:border-blue-500'
                    } ${(isFundraiserEvent || isCharityEvent) ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                  required={useZeroFeeProvider}
                  title={isFundraiserEvent || isCharityEvent ? "Automatically set to GIVEBUTTER for fundraiser/charity events" : ""}
                >
                  <option value="">Select provider</option>
                  <option value="GIVEBUTTER">Givebutter</option>
                  {/* Add other zero-fee providers here as needed */}
                </select>
                {errors.zeroFeeProvider && (
                  <div className="text-red-500 text-sm mt-1">{errors.zeroFeeProvider}</div>
                )}
              </div>

              {zeroFeeProvider === 'GIVEBUTTER' && (
                <div>
                  <label htmlFor="givebutterCampaignId" className="block text-sm font-medium text-gray-700 mb-1">
                    Givebutter Campaign ID <span className="text-gray-500 text-xs">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    id="givebutterCampaignId"
                    value={givebutterCampaignId}
                    onChange={(e) => {
                      setGivebutterCampaignId(e.target.value);
                      // Clear error when user starts typing
                      if (errors.givebutterCampaignId) {
                        setErrors(prev => {
                          const newErrors = { ...prev };
                          delete newErrors.givebutterCampaignId;
                          return newErrors;
                        });
                      }
                    }}
                    placeholder="Enter Givebutter campaign ID"
                    className={`w-full border rounded p-2 focus:ring-blue-500 ${errors.givebutterCampaignId
                      ? 'border-red-500 focus:border-red-500'
                      : 'border-gray-300 focus:border-blue-500'
                      }`}
                    required={false} // Optional - backend falls back to provider config campaign ID
                  />
                  {errors.givebutterCampaignId && (
                    <div className="text-red-500 text-sm mt-1">{errors.givebutterCampaignId}</div>
                  )}
                  <div className="text-xs text-gray-600 mt-2 p-3 bg-blue-50 border border-blue-200 rounded">
                    <p className="font-semibold text-blue-900 mb-2">GiveButter Campaign ID (Optional):</p>
                    <div className="space-y-2 text-blue-800">
                      <p><strong>For DEV/PROD:</strong> This field is <strong>optional</strong>. If left empty, the backend will use the default campaign ID from your GiveButter provider configuration.</p>
                      <p><strong>Recommended:</strong> Set a specific campaign ID per event for better tracking and reporting.</p>
                      <div className="mt-3 p-2 bg-blue-100 rounded">
                        <p className="font-semibold mb-1">How to get your GiveButter Campaign ID:</p>
                        <ol className="list-decimal list-inside space-y-1">
                          <li>Create a campaign in your <a href="https://givebutter.com" target="_blank" rel="noopener noreferrer" className="underline font-semibold">GiveButter dashboard</a></li>
                          <li>Open the campaign you want to use for this event</li>
                          <li>Go to <strong>Settings</strong> → <strong>Advanced</strong> → Find <strong>Campaign ID</strong></li>
                          <li>Or check the campaign URL: <code className="bg-white px-1 rounded">https://givebutter.com/[campaign-slug]</code></li>
                          <li>Copy the Campaign ID (format: <code className="bg-white px-1 rounded">campaign_123abc</code>)</li>
                          <li>Paste it in the field above</li>
                        </ol>
                      </div>
                      <p className="mt-2 text-blue-700 text-xs">
                        <strong>Fallback Behavior:</strong> If this field is empty, the system will use the campaign ID configured in your GiveButter payment provider settings (stored in <code className="bg-blue-100 px-1 rounded">payment_provider_config.metadata.campaignId</code>).
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </AdminViewSectionCard>

      {/* Priority Fields */}
      <AdminViewSectionCard
        title="Priority & guests"
        subtitle="Featured/live ranking and max guests per attendee"
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
        }
      >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block font-medium">Featured Event Priority Ranking</label>
          <input
            ref={(el) => { if (el) fieldRefs.current.featuredEventPriorityRanking = el; }}
            type="number"
            name="featuredEventPriorityRanking"
            value={form.featuredEventPriorityRanking ?? ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded p-2 focus:border-blue-500 focus:ring-blue-500"
            min={0}
            placeholder="0"
          />
          <p className="text-sm text-gray-500 mt-1">Higher numbers = higher priority</p>
        </div>
        <div>
          <label className="block font-medium">Live Event Priority Ranking</label>
          <input
            ref={(el) => { if (el) fieldRefs.current.liveEventPriorityRanking = el; }}
            type="number"
            name="liveEventPriorityRanking"
            value={form.liveEventPriorityRanking ?? ''}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded p-2 focus:border-blue-500 focus:ring-blue-500"
            min={0}
            placeholder="0"
          />
          <p className="text-sm text-gray-500 mt-1">Higher numbers = higher priority</p>
        </div>
      </div>
      <div>
        <label className="block font-medium">Max Guests Per Attendee</label>
        <input
          ref={(el) => { if (el) fieldRefs.current.maxGuestsPerAttendee = el; }}
          type="number"
          name="maxGuestsPerAttendee"
          value={form.maxGuestsPerAttendee ?? ''}
          onChange={handleChange}
          className={`w-full border rounded p-2 ${errors.maxGuestsPerAttendee ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
          min={0}
        />
        {errors.maxGuestsPerAttendee && <div className="text-red-500 text-sm mt-1">{errors.maxGuestsPerAttendee}</div>}
      </div>
      </AdminViewSectionCard>

      {/* Recurring Event Configuration Section */}
      <AdminViewSectionCard
        title="Recurrence"
        subtitle="Repeating schedule and occurrence preview"
        tone={ADMIN_VIEW_TONES.orange}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        }
      >
      <RecurrenceConfigSection
        isRecurring={isRecurring}
        onRecurringChange={setIsRecurring}
        pattern={recurrencePattern}
        onPatternChange={setRecurrencePattern}
        interval={recurrenceInterval}
        onIntervalChange={setRecurrenceInterval}
        endType={recurrenceEndType}
        onEndTypeChange={setRecurrenceEndType}
        endDate={recurrenceEndDate}
        onEndDateChange={setRecurrenceEndDate}
        occurrences={recurrenceOccurrences}
        onOccurrencesChange={setRecurrenceOccurrences}
        weeklyDays={recurrenceWeeklyDays}
        onWeeklyDaysChange={setRecurrenceWeeklyDays}
        monthlyDay={recurrenceMonthlyDay}
        onMonthlyDayChange={setRecurrenceMonthlyDay}
        monthlyDayType={recurrenceMonthlyDayType}
        onMonthlyDayTypeChange={setRecurrenceMonthlyDayType}
        errors={errors}
        startDate={formatDateForStorage(form.startDate)}
        startTime={form.startTime}
        timezone={form.timezone}
      />

      {/* Recurrence Preview */}
      {isRecurring && recurrencePattern && (
        <RecurrencePreview
          startDate={formatDateForStorage(form.startDate)}
          startTime={form.startTime}
          timezone={form.timezone}
          pattern={recurrencePattern}
          interval={recurrenceInterval}
          endType={recurrenceEndType}
          endDate={recurrenceEndDate ? formatDateForStorage(recurrenceEndDate) : undefined}
          occurrences={recurrenceEndType === 'OCCURRENCES' ? recurrenceOccurrences : undefined}
          weeklyDays={recurrenceWeeklyDays.length > 0 ? recurrenceWeeklyDays : undefined}
          monthlyDay={recurrenceMonthlyDay || undefined}
        />
      )}
      </AdminViewSectionCard>

      {/* Email Header Image Upload + From Email */}
      <AdminViewSectionCard
        title="Email settings"
        subtitle="Confirmation email header image and verified From address"
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        }
      >
      {form.id && (
        <div>
          <p className="text-sm text-gray-600 mb-4">
            Upload an image for the header in ticket confirmation emails. It appears at the top of the email template.
          </p>
          <EmailHeaderImageUpload
            eventId={form.id}
            currentImageUrl={form.emailHeaderImageUrl}
            onImageUploaded={(imageUrl) => {
              setForm(prev => ({ ...prev, emailHeaderImageUrl: imageUrl }));
            }}
            onError={(error) => {
              console.error('Email header image upload error:', error);
              setErrors(prev => ({ ...prev, emailHeaderImage: error }));
            }}
            disabled={loading}
            className="w-full"
          />
          {errors.emailHeaderImage && (
            <div className="text-red-500 text-sm mt-2">{errors.emailHeaderImage}</div>
          )}
          {form.emailHeaderImageUrl && (
            <p className="text-xs text-gray-500 mt-2">
              Current email header image URL: <span className="font-mono text-xs break-all">{form.emailHeaderImageUrl}</span>
            </p>
          )}
        </div>
      )}

      <div>
        {/* AWS SES Verification Note */}
        <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-sm text-amber-900">
            <strong>From Email:</strong> Must be registered and verified with AWS SES. Clear the field to see the full list, or type to filter (type-ahead).
          </p>
        </div>
        <FromEmailSelect
          value={form.fromEmail}
          initialEmailAddresses={initialEmailAddresses}
          onChange={(email) => {
            // DEBUG: Log onChange event
            console.log('[EventForm FromEmailSelect onChange]', {
              email,
              emailType: typeof email,
              emailIsUndefined: email === undefined,
              emailIsNull: email === null,
              emailIsEmpty: email === '' || (typeof email === 'string' && email.trim() === ''),
              currentFormFromEmail: form.fromEmail,
            });

            // CRITICAL: Set to empty string if email is undefined/null to ensure validation catches it
            const emailValue = email || '';
            console.log('[EventForm FromEmailSelect onChange] Setting form.fromEmail to:', emailValue);
            setForm(prev => {
              const newForm = { ...prev, fromEmail: emailValue };
              console.log('[EventForm FromEmailSelect onChange] New form state:', { fromEmail: newForm.fromEmail });
              return newForm;
            });

            // Only clear error when user actually selects a valid email (not when clearing)
            if (email && email.trim() !== '' && errors.fromEmail) {
              setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors.fromEmail;
                return newErrors;
              });
            }
          }}
          onEmptyListChange={(isEmpty) => {
            setIsEmailListEmpty(isEmpty);
            // Clear error if list becomes non-empty
            if (!isEmpty && errors.fromEmail && errors.fromEmail.includes('empty')) {
              setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors.fromEmail;
                return newErrors;
              });
            }
          }}
          error={!!errors.fromEmail}
          required
        />
        {errors.fromEmail && (
          <div className="mt-2 p-3 bg-red-50 border border-red-300 rounded-lg" role="alert">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-medium text-red-700">{errors.fromEmail}</p>
            </div>
          </div>
        )}
      </div>
      </AdminViewSectionCard>

      {/* Error Summary Display - Above the save button */}
      {showErrors && getErrorCount() > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                Please fix the following {getErrorCount()} error{getErrorCount() !== 1 ? 's' : ''}:
              </h3>
              <div className="mt-2 text-sm text-red-700">
                <ul className="list-disc pl-5 space-y-1">
                  {Object.entries(errors).map(([fieldName, errorMessage]) => (
                    <li key={fieldName}>
                      <span className="font-medium capitalize">{fieldName.replace(/([A-Z])/g, ' $1').trim()}:</span> {errorMessage}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-row gap-2 sm:gap-3 mt-4">
        <button
          type="submit"
          className="flex-1 sm:flex-1 flex-shrink-0 h-14 rounded-xl bg-green-100 hover:bg-green-200 flex items-center justify-center gap-0 sm:gap-3 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={loading}
          title={loading ? 'Saving...' : 'Save Event'}
          aria-label={loading ? 'Saving...' : 'Save Event'}
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="font-semibold text-green-700 hidden sm:inline">{loading ? 'Saving...' : 'Save Event'}</span>
        </button>
        <button
          type="button"
          className="flex-1 sm:flex-1 flex-shrink-0 h-14 rounded-xl bg-orange-100 hover:bg-orange-200 flex items-center justify-center gap-0 sm:gap-3 transition-all duration-300 hover:scale-105"
          onClick={handleReset}
          title="Reset Form"
          aria-label="Reset Form"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-orange-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </div>
          <span className="font-semibold text-orange-700 hidden sm:inline">Reset</span>
        </button>
        <button
          type="button"
          className="flex-1 sm:flex-1 flex-shrink-0 h-14 rounded-xl bg-red-100 hover:bg-red-200 flex items-center justify-center gap-0 sm:gap-3 transition-all duration-300 hover:scale-105"
          onClick={() => {
            if (onCancel) {
              onCancel();
            } else {
              router.push('/admin/manage-events');
            }
          }}
          title="Cancel"
          aria-label="Cancel"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <span className="font-semibold text-red-700 hidden sm:inline">Cancel</span>
        </button>
      </div>
    </form>
  );
}