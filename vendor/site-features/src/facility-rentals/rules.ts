/**
 * Facility rental rules shared by every satellite: which spaces and rates are public, what a valid
 * request is, and how a request becomes the backend's REQUESTED booking. Pure functions.
 */
import { SIMPLE_EMAIL } from '../core/backend';
import type {
  FacilityRentalsOptions,
  SfFacilityBookingCreate,
  SfFacilityBookingField,
  SfFacilityBookingRequest,
  SfFacilityRatePlan,
  SfFacilitySpace,
} from './types';

export const FACILITY_NAME_MAX = 120;
export const FACILITY_PURPOSE_MAX = 2000;

export const FACILITY_RENTALS_TEXT = {
  space: 'Please choose a space.',
  ratePlan: 'Please choose a rate.',
  name: 'Please enter your name (at least 2 characters).',
  email: 'Please enter a valid email address.',
  start: 'Please choose a start date and time.',
  end: 'Please choose an end date and time.',
  endBeforeStart: 'The end must be after the start.',
  startInPast: 'The start must be in the future.',
  unavailable: 'This space is no longer available. Please choose another one.',
  failed: "We couldn't send your request just now. Please try again in a few minutes.",
  success: 'Request #{id} sent. We will email you after we review it.',
} as const;

/** Only active, public spaces of the tenant, by sort order then name. */
export function publicSpaces(spaces: SfFacilitySpace[]): SfFacilitySpace[] {
  return spaces
    .filter((s) => s.id != null && s.isActive !== false && s.isPublic !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
}

/** Active rate plans of one space, cheapest first. */
export function ratePlansForSpace(rates: SfFacilityRatePlan[], spaceId: number | null | undefined): SfFacilityRatePlan[] {
  if (spaceId == null) return [];
  return rates
    .filter((r) => r.id != null && r.isActive !== false && Number(r.facilitySpaceId) === Number(spaceId))
    .sort((a, b) => Number(a.amount) - Number(b.amount));
}

/** Image URLs from facility_spaces.imageUrlsJson (a JSON array, or one URL). */
export function spaceImages(space: Pick<SfFacilitySpace, 'imageUrlsJson'>): string[] {
  const raw = space.imageUrlsJson?.trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .map((item) => (typeof item === 'string' ? item : item && typeof item === 'object' ? String((item as { url?: unknown }).url || '') : ''))
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/'));
  } catch {
    return /^https?:\/\//i.test(raw) ? [raw] : [];
  }
}

const RATE_TYPE_LABELS: Record<string, string> = {
  HOURLY: 'per hour',
  HALF_DAY: 'half day',
  FULL_DAY: 'full day',
  CUSTOM: 'flat rate',
};

export function formatMoney(amount: number, currency = 'USD'): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
}

/** "Main hall: $75.00 per hour (deposit $100.00, 2 hours minimum)". */
export function ratePlanLabel(rate: SfFacilityRatePlan, fallbackCurrency = 'USD'): string {
  const currency = rate.currency || fallbackCurrency;
  const name = rate.label?.trim();
  const price = `${formatMoney(rate.amount, currency)} ${RATE_TYPE_LABELS[String(rate.rateType)] ?? String(rate.rateType || '').toLowerCase()}`.trim();
  const extras = [
    Number(rate.depositAmount) > 0 ? `deposit ${formatMoney(rate.depositAmount, currency)}` : '',
    rate.minHours ? `${rate.minHours} hour${rate.minHours === 1 ? '' : 's'} minimum` : '',
  ].filter(Boolean);
  return `${name ? `${name}: ` : ''}${price}${extras.length ? ` (${extras.join(', ')})` : ''}`;
}

/** Hours between two ISO times (0 when invalid). */
export function bookingHours(startAt: string, endAt: string): number {
  const ms = new Date(endAt).getTime() - new Date(startAt).getTime();
  return Number.isFinite(ms) && ms > 0 ? ms / 3_600_000 : 0;
}

/** The quote saved on the request: hourly rates times the hours (at least minHours), other rates flat. */
export function quoteAmount(rate: SfFacilityRatePlan | null | undefined, startAt: string, endAt: string): number {
  if (!rate) return 0;
  const amount = Number(rate.amount) || 0;
  if (String(rate.rateType) !== 'HOURLY') return Math.round(amount * 100) / 100;
  const hours = Math.max(bookingHours(startAt, endAt), Number(rate.minHours) || 0);
  return Math.round(amount * hours * 100) / 100;
}

/** Field errors for a request; empty when it can be sent. Run in the form and again on the server. */
export function validateFacilityBookingRequest(
  input: SfFacilityBookingRequest,
  context: { ratePlanCount?: number; options?: FacilityRentalsOptions; now?: Date } = {},
): Partial<Record<SfFacilityBookingField, string>> {
  const errors: Partial<Record<SfFacilityBookingField, string>> = {};
  if (!input.facilitySpaceId) errors.facilitySpaceId = FACILITY_RENTALS_TEXT.space;
  if (context.options?.requireRatePlan && (context.ratePlanCount ?? 0) > 0 && !input.ratePlanId) {
    errors.ratePlanId = FACILITY_RENTALS_TEXT.ratePlan;
  }
  if ((input.requesterName || '').trim().length < 2) errors.requesterName = FACILITY_RENTALS_TEXT.name;
  if (!SIMPLE_EMAIL.test((input.requesterEmail || '').trim())) errors.requesterEmail = FACILITY_RENTALS_TEXT.email;
  const start = new Date(input.startAt || '').getTime();
  const end = new Date(input.endAt || '').getTime();
  if (!Number.isFinite(start)) errors.startAt = FACILITY_RENTALS_TEXT.start;
  else if (start < (context.now ?? new Date()).getTime()) errors.startAt = FACILITY_RENTALS_TEXT.startInPast;
  if (!Number.isFinite(end)) errors.endAt = FACILITY_RENTALS_TEXT.end;
  else if (Number.isFinite(start) && end <= start) errors.endAt = FACILITY_RENTALS_TEXT.endBeforeStart;
  return errors;
}

const clip = (value: string | null | undefined, max: number) => {
  const t = (value || '').trim();
  return t ? t.slice(0, max) : null;
};

/** The REQUESTED booking for the backend. Amounts and currency come from the server's rate plan. */
export function buildFacilityBooking(
  tenantId: string,
  input: SfFacilityBookingRequest,
  rate: SfFacilityRatePlan | null,
  options: FacilityRentalsOptions = {},
): SfFacilityBookingCreate {
  return {
    tenantId,
    facilitySpaceId: Number(input.facilitySpaceId),
    ratePlanId: rate?.id ?? null,
    requesterName: (input.requesterName || '').trim().slice(0, FACILITY_NAME_MAX),
    requesterEmail: (input.requesterEmail || '').trim(),
    requesterPhone: options.showPhoneField === false ? null : clip(input.requesterPhone, 40),
    organizationName: options.showOrganizationField === false ? null : clip(input.organizationName, FACILITY_NAME_MAX),
    purpose: clip(input.purpose, FACILITY_PURPOSE_MAX),
    startAt: new Date(input.startAt).toISOString(),
    endAt: new Date(input.endAt).toISOString(),
    status: 'REQUESTED',
    quotedAmount: quoteAmount(rate, input.startAt, input.endAt),
    depositAmount: rate ? Number(rate.depositAmount) || 0 : 0,
    currency: rate?.currency || options.currency || 'USD',
  };
}

export function successText(options: FacilityRentalsOptions | undefined, bookingId: number | null): string {
  const template = options?.successMessage || FACILITY_RENTALS_TEXT.success;
  return template.replace('{id}', bookingId != null ? String(bookingId) : '').replace('#.', '.').replace(/\s{2,}/g, ' ');
}
