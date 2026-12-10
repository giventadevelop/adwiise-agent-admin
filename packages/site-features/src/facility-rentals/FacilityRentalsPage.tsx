import { unstable_noStore } from 'next/cache';
import FacilityRentalsForm from './FacilityRentalsForm';
import { publicSpaces } from './rules';
import type { FacilityRentalsAdapter } from './server';
import type {
  FacilityRentalsOptions,
  SfFacilityLoadAvailability,
  SfFacilityRatePlan,
  SfFacilitySpace,
} from './types';

export interface FacilityRentalsPageProps {
  /** The site's tenant, from its environment (getTenantId()), never from the browser. */
  tenantId: string;
  adapter: FacilityRentalsAdapter;
  /** Optional 'use server' action for the month availability calendar. */
  loadAvailability?: SfFacilityLoadAvailability;
  options?: FacilityRentalsOptions;
}

function isNextControlError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return false;
  const digest = String((error as { digest?: unknown }).digest);
  return digest.startsWith('NEXT_REDIRECT') || digest.startsWith('NEXT_HTTP_ERROR_FALLBACK') || digest === 'NEXT_NOT_FOUND';
}

/**
 * Public Facility Rentals page: the tenant's public spaces and a booking request form.
 * Server component; the form posts through the site's 'use server' action (adapter.submitBookingRequest).
 */
export default async function FacilityRentalsPage({
  tenantId,
  adapter,
  loadAvailability,
  options = {},
}: FacilityRentalsPageProps) {
  unstable_noStore();
  let spaces: SfFacilitySpace[] = [];
  let rates: SfFacilityRatePlan[] = [];
  let loadFailed = false;
  try {
    [spaces, rates] = await Promise.all([adapter.listPublicSpaces(tenantId), adapter.listActiveRatePlans(tenantId)]);
  } catch (error) {
    if (isNextControlError(error)) throw error;
    console.error('[site-features/facility-rentals] could not load spaces', error);
    loadFailed = true;
  }

  return (
    <FacilityRentalsForm
      spaces={publicSpaces(spaces)}
      rates={rates.filter((r) => r.isActive !== false)}
      loadFailed={loadFailed}
      submit={adapter.submitBookingRequest}
      loadAvailability={loadAvailability}
      options={options}
    />
  );
}
