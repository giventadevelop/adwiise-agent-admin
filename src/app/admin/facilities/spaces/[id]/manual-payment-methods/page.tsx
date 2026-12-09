import type { FacilityManualPaymentMethodDTO } from '@/types/facility';
import { facilityManualPaymentApiError } from '@/lib/facilityManualPaymentApiError';
import {
  fetchFacilityManualPaymentMethodsServer,
  fetchFacilitySpaceByIdServer,
} from '../../../ApiServerActions';
import FacilityManualPaymentMethodsClient from './FacilityManualPaymentMethodsClient';

export const dynamic = 'force-dynamic';

export default async function FacilityManualPaymentMethodsPage({
  params,
  searchParams,
}: {
  params: { id: string } | Promise<{ id: string }>;
  searchParams: Promise<{ tenant?: string }> | { tenant?: string };
}) {
  const { id } = await params;
  const resolvedSearch =
    typeof (searchParams as Promise<{ tenant?: string }>).then === 'function'
      ? await (searchParams as Promise<{ tenant?: string }>)
      : (searchParams as { tenant?: string });
  const tenantId = resolvedSearch.tenant?.trim() || undefined;
  const spaceId = Number(id);
  const space =
    Number.isFinite(spaceId) && spaceId > 0
      ? await fetchFacilitySpaceByIdServer(spaceId, tenantId).catch(() => null)
      : null;

  let initialMethods: FacilityManualPaymentMethodDTO[] = [];
  let loadError: string | null = null;
  if (space) {
    try {
      initialMethods = await fetchFacilityManualPaymentMethodsServer(spaceId, space.tenantId);
    } catch (err) {
      loadError = facilityManualPaymentApiError(
        err instanceof Error ? err.message : 'Failed to load manual payment methods.'
      );
    }
  }

  return (
    <FacilityManualPaymentMethodsClient
      spaceId={spaceId}
      space={space}
      initialMethods={initialMethods}
      loadError={loadError}
    />
  );
}
